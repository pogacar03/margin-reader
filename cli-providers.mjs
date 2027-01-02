import {spawn} from 'node:child_process';
import {accessSync, constants, statSync} from 'node:fs';
import {mkdtemp, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {delimiter, isAbsolute, join} from 'node:path';
import {validModel} from './public/ai.js';

const names = {codex:'Codex', claude:'Claude Code', hermes:'Hermes Agent'};
const windows = process.platform === 'win32';

// Windows npm shims are shell scripts. Run the installed CLI directly instead.
function locate(provider) {
  if (!Object.hasOwn(names, provider)) return;
  const candidates = windows ? [provider+'.exe'] : [provider];
  if (windows && provider === 'codex') {
    // Prefer the native binary so cancellation cannot leave the JS wrapper's child running.
    const triple = process.arch === 'arm64' ? 'aarch64' : 'x86_64';
    candidates.push(
      `node_modules/@openai/codex/node_modules/@openai/codex-win32-${process.arch}/vendor/${triple}-pc-windows-msvc/bin/codex.exe`,
      'node_modules/@openai/codex/bin/codex.js'
    );
  }
  if (windows && provider === 'claude') candidates.push(
    'node_modules/@anthropic-ai/claude-code/bin/claude.exe',
    'node_modules/@anthropic-ai/claude-code/cli.js'
  );
  for (const entry of (process.env.PATH || '').split(delimiter)) {
    const dir = entry.replace(/^"|"$/g, '');
    if (!isAbsolute(dir)) continue;
    for (const candidate of candidates) {
      const path = join(dir, candidate);
      try {
        const script = candidate.endsWith('.js');
        if (!statSync(path).isFile()) continue;
        accessSync(path, script ? constants.R_OK : constants.X_OK);
        return script ? [process.execPath, path] : [path];
      } catch { /* Not installed in this PATH entry. */ }
    }
  }
}

export function cliAvailable(provider) {
  return Boolean(locate(provider));
}

async function cliArgs({provider, model, image, schema}, cwd) {
  const selection = model ? ['--model', model] : [];
  if (provider === 'claude') return [
    '--print', '--output-format', 'json', '--safe-mode', '--no-session-persistence',
    '--permission-mode', 'dontAsk', '--tools', '', '--disallowedTools', 'mcp__*', '--strict-mcp-config', ...selection
  ];
  if (provider === 'hermes') {
    const upstream = process.env.MARGIN_HERMES_PROVIDER?.trim();
    if (upstream && !/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,63}$/.test(upstream)) throw Error('请检查 MARGIN_HERMES_PROVIDER。');
    return [
      'chat', '--safe-mode', '--toolsets', '', '--format', 'stream-json', '--query-file', '-',
      ...selection, ...(upstream ? ['--provider', upstream] : [])
    ];
  }
  const args = [
    '-a', 'never', 'exec', '--ignore-user-config', '--sandbox', 'read-only',
    '--skip-git-repo-check', '--ephemeral', '--json', '-c', 'web_search="disabled"',
    ...['shell_tool','apps','hooks','multi_agent','image_generation','memories','browser_use','plugins'].flatMap(f=>['--disable',f]),
    ...selection
  ];
  if (schema) {
    const path = join(cwd, 'schema.json');
    await writeFile(path, JSON.stringify(schema), {mode:0o600});
    args.push('--output-schema', path);
  }
  if (image) {
    const path = join(cwd, 'page.png');
    await writeFile(path, image, {mode:0o600});
    args.push('--image', path);
  }
  return [...args, '-'];
}

// Only the final answer reaches the reader. Never forward CLI diagnostics or tool events.
function answer(provider, stdout) {
  let text;
  for (const line of stdout.split('\n')) {
    let entry;
    try { entry = JSON.parse(line); } catch { continue; }
    if (provider === 'codex' && entry?.type === 'item.completed' && entry.item?.type === 'agent_message') text = entry.item.text;
    if (entry?.type !== 'result') continue;
    if (provider === 'claude' && !entry.is_error && entry.subtype === 'success') text = entry.result;
    if (provider === 'hermes' && entry.exit_code === 0 && !entry.error) text = entry.text;
  }
  if (typeof text !== 'string' || !text.trim()) throw Error(names[provider]+' 未返回有效回答，请检查 CLI 版本和登录状态。');
  return text.trim();
}

export async function runCli(options, launch = spawn) {
  const {provider, prompt, model, signal, image} = options;
  if (!Object.hasOwn(names, provider)) throw Error('不支持此 CLI。');
  if (!validModel(model ?? '')) throw Error('请检查模型名称。');
  if (provider === 'hermes' && !model) throw Error('Hermes Agent 安全模式需要指定模型。');
  if (image && (provider !== 'codex' || !Buffer.isBuffer(image))) throw Error('仅 Codex CLI 支持附加已验证的页图。');
  if (typeof prompt !== 'string' || !prompt.trim()) throw Error('提问内容不能为空。');
  const name = names[provider];
  const command = locate(provider);
  if (!command) throw Error('找不到 '+name+'，请安装并将 '+provider+' 加入 PATH 后重启阅读器。');
  const cwd = await mkdtemp(join(tmpdir(), 'margin-cli-'));
  try {
    const [file, ...prefix] = command;
    const args = [...prefix, ...await cliArgs(options, cwd)];
    const timeout = AbortSignal.timeout(120_000);
    const stop = signal ? AbortSignal.any([signal, timeout]) : timeout;
    if (stop.aborted) throw Error('已取消请求。');
    // A custom Chat Completions endpoint belongs to the API adapter only.
    const env = {...process.env};
    for (const key of ['OPENAI_BASE_URL','OPENAI_COMPAT_API_KEY','OPENAI_MODEL','ANTHROPIC_MODEL']) delete env[key];
    if (provider === 'hermes') env.PYTHONUTF8='1';
    else {
      delete env.OPENAI_API_KEY;
      delete env.ANTHROPIC_API_KEY;
    }
    const stdout = await new Promise((resolve, reject) => {
      const child = launch(file, args, {
        cwd, shell:false, windowsHide:true, stdio:['pipe','pipe','ignore'],
        env
      });
      const abort = () => {
        child.kill('SIGKILL');
        reject(Error(timeout.aborted ? name+' 请求超时。' : '已取消请求。'));
      };
      stop.addEventListener('abort', abort, {once:true});
      const chunks = [];
      let bytes = 0;
      child.stdout.on('data', chunk => {
        bytes += chunk.length;
        if (bytes > 4_000_000) {
          child.kill('SIGKILL');
          reject(Error(name+' 返回内容过大。'));
        } else chunks.push(chunk);
      });
      child.on('error', () => reject(Error('无法启动 '+name+'，请检查安装和权限。')));
      child.on('close', code => {
        stop.removeEventListener('abort', abort);
        if (code !== 0) reject(Error(name+' 调用失败，请检查 CLI 版本、登录状态和模型名称。'));
        else resolve(Buffer.concat(chunks).toString('utf8'));
      });
      child.stdin.on('error', () => {}); // A CLI may fail before consuming stdin.
      child.stdin.end(prompt);
    });
    return answer(provider, stdout);
  } finally {
    await rm(cwd, {recursive:true, force:true, maxRetries:3});
  }
}
