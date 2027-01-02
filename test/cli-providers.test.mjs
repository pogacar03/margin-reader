import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {existsSync, readFileSync} from 'node:fs';
import {mkdir, mkdtemp, rm, writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {cliAvailable, runCli} from '../cli-providers.mjs';

const prompt = '请解释这段话。\n"two" $PATH & | >';
const model = 'custom/model:v2';

// No real CLI or service is contacted. Exercise the actual child-process pipes.
test('CLI adapters use only dedicated executables and bounded, single-turn requests', async t => {
  const path = process.env.PATH;
  const upstream = process.env.MARGIN_HERMES_PROVIDER;
  const dir = await mkdtemp(join(tmpdir(), 'margin-cli-test-'));
  t.after(async () => {
    process.env.PATH = path;
    if (upstream === undefined) delete process.env.MARGIN_HERMES_PROVIDER;
    else process.env.MARGIN_HERMES_PROVIDER = upstream;
    await rm(dir, {recursive:true, force:true});
  });
  process.env.PATH = dir;
  process.env.MARGIN_HERMES_PROVIDER = 'openrouter';
  assert.equal(cliAvailable('codex'), false);
  assert.equal(cliAvailable('../claude'), false);
  await assert.rejects(runCli({provider:'hermes',prompt,model}), /找不到 Hermes/);
  await assert.rejects(runCli({provider:'hermes',prompt}), /指定模型/);
  await assert.rejects(runCli({provider:'constructor',prompt}), /不支持/);
  await assert.rejects(runCli({provider:'claude',prompt,model:'--tools'}), /模型名称/);
  await assert.rejects(runCli({provider:'claude',prompt,image:Buffer.alloc(10)}), /仅 Codex/);

  for (const provider of ['codex','claude','hermes']) {
    const filename = process.platform === 'win32' ? {
      codex:'node_modules/@openai/codex/bin/codex.js',
      claude:'node_modules/@anthropic-ai/claude-code/bin/claude.exe',
      hermes:'hermes.exe'
    }[provider] : provider;
    const executable = join(dir, filename);
    await mkdir(join(executable, '..'), {recursive:true});
    await writeFile(executable, '', {mode:0o700});
    assert.equal(cliAvailable(provider), true);
    const options = {provider, prompt, model};
    if (provider === 'codex') Object.assign(options, {image:Buffer.from('fixture'),schema:{type:'object'}});
    const result = {
      codex:{type:'item.completed',item:{type:'agent_message',text:'我明白了'}},
      claude:{type:'result',subtype:'success',result:'我明白了'},
      hermes:{type:'result',exit_code:0,text:'我明白了'}
    }[provider];
    let cwd;
    const text = await runCli(options, (file, args, opts) => {
      cwd = opts.cwd;
      assert.equal(opts.shell, false);
      assert.equal(opts.env.OPENAI_BASE_URL,undefined);
      assert.equal(opts.env.OPENAI_COMPAT_API_KEY,undefined);
      if(provider!=='hermes'){
        assert.equal(opts.env.OPENAI_API_KEY,undefined);
        assert.equal(opts.env.ANTHROPIC_API_KEY,undefined);
      }
      assert.equal(opts.windowsHide, true);
      assert.equal(file === process.execPath ? args[0] : file, executable);
      assert.equal(args.join(' ').includes(prompt), false);
      const flag = name => args[args.indexOf(name)+1];
      assert.equal(flag('--model'), model);
      if (provider === 'codex') {
        assert.equal(flag('--sandbox'), 'read-only');
        assert.equal(flag('-a'), 'never');
        assert.ok(args.includes('--ephemeral') && args.includes('--ignore-user-config'));
        assert.equal(flag('--disable'), 'shell_tool');
        assert.deepEqual(readFileSync(flag('--image')), options.image);
        assert.deepEqual(JSON.parse(readFileSync(flag('--output-schema'))), options.schema);
      } else {
        assert.ok(args.includes('--safe-mode'));
        assert.equal(flag(provider === 'claude' ? '--tools' : '--toolsets'), '');
        if (provider === 'hermes') {
          assert.equal(flag('--query-file'), '-');
          assert.equal(flag('--provider'), 'openrouter');
          assert.equal(flag('--format'), 'stream-json');
        }
      }
      return spawn(process.execPath, ['-e', `
        if (require('node:fs').readFileSync(0, 'utf8') !== ${JSON.stringify(prompt)}) process.exit(1);
        console.log('{"type":"status","text":"unrelated"}');
        const response = Buffer.from(${JSON.stringify(JSON.stringify(result))});
        const split = response.indexOf('我') + 1;
        process.stdout.write(response.subarray(0, split));
        setTimeout(() => process.stdout.write(response.subarray(split)), 10);
      `], opts);
    });
    assert.equal(text, '我明白了');
    assert.equal(existsSync(cwd), false);
  }

  const request = {provider:'claude',prompt};
  const stub = code => (_, args, opts) => spawn(process.execPath, ['-e',code], opts);
  await assert.rejects(runCli(request, stub('console.error("private");process.exit(1)')), /^Error: Claude Code 调用失败[^a-z]+$/);
  await assert.rejects(runCli(request, stub('console.log(\'{"type":"result","subtype":"error","is_error":true,"result":"private"}\')')), /未返回有效回答/);
  await assert.rejects(runCli(request, stub('process.stdout.write("x".repeat(4_000_001))')), /过大/);
  const cancel = new AbortController();
  const task = runCli({...request, signal:cancel.signal}, (...args) => {
    const child = stub('setInterval(() => {}, 1000)')(...args);
    setTimeout(() => cancel.abort(), 10);
    return child;
  });
  await assert.rejects(task, /取消/);
});
