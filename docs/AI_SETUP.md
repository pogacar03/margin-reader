# Margin 的启发式阅读与 AI 接入

## 先用一段原文试试

1. 在双页视图里选中一段文字，点 **启发式提问**。也可以在输入框里写一个问题，点灯泡图标。
2. 每次只想一个小问题。比如读线程池时，先算 8 个线程每秒能完成多少个请求。把自己的想法写进输入框，按 Enter。
3. 卡住时点 **给点提示**。想直接听讲解就点 **直接看答案**，后续消息会恢复普通问答。点普通解释或图解也会切回直接讲解。
4. 下次点同一处高亮可以找回对话。单击回答正文可修改，点 **存为最终笔记** 可以用自己的话整理结论。

本地演示用预设示例展示交互，只覆盖少数概念，不能判断任意书籍里的答案。要根据你的书和回答做追问，请选择真实服务。

## Windows 启动与切换

在包含 `package.json` 和 `server.mjs` 的 Margin 项目目录中打开 PowerShell。首次使用需安装 Node.js 22 或更新版本并运行 `npm.cmd ci --ignore-scripts`。以后只需运行下面的命令。

```powershell
npm.cmd start
```

打开 [本地阅读器](http://127.0.0.1:4177/)，点击右上角 **AI · 本地演示**。选服务，可填写模型名。**测试连接** 会发送一条固定短语，不附书籍或笔记，可能产生少量费用。点 **使用此服务** 后再提问。服务和模型选择会保存在当前浏览器。

“已检测到”表示找到了可执行程序，“已配置”表示发现了 API 配置。只有成功收到模型回复才显示“连接成功”。用 `npm.cmd run demo` 启动时，服务端禁用真实 AI 请求。切换启动方式先在旧终端按 Ctrl+C，再用相同端口启动并刷新。

## 选择接入方式

| 服务 | 需要准备的内容 | 页图 |
| --- | --- | --- |
| Codex CLI | 确认 `codex --version` 可用，在终端完成 `codex login`。模型可以留空 | 支持 |
| Claude Code CLI | 确认 `claude --version` 可用，启动 `claude` 完成登录。模型可以留空 | 仅文字 |
| Hermes Agent CLI | 确认 `hermes chat --help` 支持下文的参数，配置上游凭据，在界面填写模型名 | 仅文字 |
| OpenAI API | 设置 `OPENAI_API_KEY`，可选 `OPENAI_MODEL` | 取决于模型 |
| 兼容 Chat Completions 的 API | 设置 `OPENAI_BASE_URL` 和 `OPENAI_MODEL`，密钥使用 `OPENAI_COMPAT_API_KEY` | 取决于服务 |
| Anthropic API | 设置 `ANTHROPIC_API_KEY`，可选 `ANTHROPIC_MODEL` | 取决于模型 |

### CLI

Margin 通过标准输入传递本次提问和有限的历史。CLI 需要在启动阅读器的 Windows 环境中可用。如果仅在 WSL 内安装了 CLI，可在同一 WSL 环境里运行整个服务。安装或更改 PATH 后重开终端并重启阅读器。

- Codex 使用 `exec`、只读沙箱和临时会话，关闭交互审批并限制工具。图解额外使用 JSON schema。
- Claude Code 使用 `--print`、`--safe-mode`、空工具列表和 `--no-session-persistence`。Codex 和 Claude Code 路径使用 CLI 自己的登录，不从阅读器注入 API 密钥。
- Hermes 使用 `chat --safe-mode --toolsets "" --format stream-json --query-file -`。安全模式可能忽略用户配置文件，需通过运行环境配置上游凭据。可指定 `MARGIN_HERMES_PROVIDER` 作为上游名称，例如 `openrouter`，同时设置对应上游的环境变量，并在界面明确填写可用模型。不同版本的参数和输出可能有差异。

### API

在项目根目录创建 `.env.local`，与 `server.mjs` 同级。只填写要使用的配置，将占位文字替换为自己的值。保存后重启服务。系统中已有的同名环境变量优先。此文件已加入 Git 忽略规则。密钥无需填写到网页，也不要发到聊天窗口。

使用官方 API 时可以同时配置这两组。

```dotenv
OPENAI_API_KEY=你的OpenAI密钥
OPENAI_MODEL=gpt-4.1-mini
ANTHROPIC_API_KEY=你的Anthropic密钥
ANTHROPIC_MODEL=claude-sonnet-4-6
```

模型名称可以在设置里覆盖，请以账户可用模型为准。Anthropic 路径使用 Messages API。

如果计划把 OpenAI 入口切换到兼容服务，可参考下面的本地示例。先启动你自己的推理服务并加载模型。

```dotenv
OPENAI_BASE_URL=http://127.0.0.1:11434/v1
OPENAI_MODEL=本地服务中实际加载的模型名
```

阅读器会追加 `/chat/completions`。远程兼容地址需使用 HTTPS，并单独设置 `OPENAI_COMPAT_API_KEY`。本机回环地址允许 HTTP 和无密钥访问。自定义域名不会继承官方 OpenAI 密钥。移除自定义地址并重启即可切回官方接口。

## 数据范围和失败处理

- 书库和笔记保存在浏览器本地。使用真实服务时，问题会携带选段或当前页、附近页文字（合计最多 32,000 个字符）、同一对话此前最多 8 轮问答及相关搜索摘要。切换服务后继续追问也会带上这段历史。若要隔离上下文，请新建对话。
- 勾选附图才会发送关联页的 PNG，发送一次后自动关闭。公开搜索会另行发送你确认的关键词，真实 AI 模式下还可能让所选服务结合检索结果讲解。
- 本机 CLI 也可能调用云端模型。第三方服务的费用和数据保留规则取决于自己的配置。测试连接仅验证一次文本文答，图像和图解格式要单独验证。
- 失败时会保留问题和错误提示。检查登录、模型名、网络与额度，也可以切换服务，再点 **重试**。每条已完成的回答保留其来源。服务不会自动改用其他供应商。
