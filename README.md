# Margin · 双页技术阅读器 v0.2

**Goal:** keep the original technical book on the left, and page-scoped answers and interactive explanations on the right. Not a finished native app or a general note-taking platform.

## Run on macOS / Linux / Windows

Prerequisites: Node.js 22+ (recent stable version), npm; for real answers, install the official Codex CLI and sign in using `codex login` if necessary. Verify `codex --version` in the same terminal. Only a local user may authorize their own account. The CLI uses the user's available Codex subscription/limits; model inference is not offline. No API key is stored by this project.

```sh
npm ci --ignore-scripts
npm run demo
```

Open http://127.0.0.1:4177 in a browser. Demo mode explicitly uses a fixed sample explanation and a working thread-pool simulation, **not a live AI response**. Open a local PDF, select text or ask about the current page. Change pages to see separate cards. The sample is an original six-page technical booklet, including a diagram that crosses PDF pages 2 and 3.

Stop the demo (`Ctrl+C`), then for actual AI:

```sh
npm start
```

Open the same URL. Click a line or select a passage and choose 解释 or 图解 in the floating control; follow-up questions have a separate input and tab. AI receives only the highlighted text or extracted current page, plus up to 8 retained question/answer pairs from that page. Each request is a new ephemeral Codex CLI invocation; removing a card removes it from subsequent request context. No entire PDF upload, account collection, or external service beyond the Codex request. PDF.js renders locally. The browser stores page position and cards locally, keyed by SHA-256 of the PDF; the PDF itself is not persisted, reopen it to resume. Clear browser site data to remove all local records.

## Important constraints
- First prototype, not an audited product. The localhost server binds only to 127.0.0.1, checks Host/Origin and a random per-run request token; do not expose it to the network. No application login required.
- Codex CLI is started using argument arrays, read-only sandbox, no interactive approvals, temporary working directory, ephemeral session, and ignored user config (authentication still uses your own Codex installation). Never supply sensitive documents. The instruction not to use tools is not a guarantee of full filesystem isolation; production should use an explicit tool-disabled API or dedicated sandbox. This does not read existing Codex sessions. Live Codex responses must still be verified locally; mock/demo tests do not prove subscription compatibility.
- AI output is untrusted. Explanations are displayed as text, interactive HTML in an opaque-origin iframe with scripts allowed, no parent access, no external subresources via CSP, no forms/popups. This is defense-in-depth, **not** a guarantee against all network/navigation routes or resource exhaustion. Use only non-sensitive text; production should allow-list structured simulations or enforce isolation in a dedicated renderer. Do not embed credentials.
- PDF selection depends on embedded text; scanned pages need future OCR. Current demo supports PDF only, not EPUB, translation, sync, annotations or native desktop packaging.
- Dependencies: PDF.js (Apache 2.0); original app prototype, no borrowed competing app code. Pin dependencies using lockfile. Review licenses before public release.

## Structure and tests
- `server.mjs` local HTTP bridge + Codex JSONL/output schema parsing
- `public/app.js` PDF rendering, text selection, per-page cards and display isolation
- `test/server.test.mjs` `npm test`: validation, event parser, sample/asset API, mock end-to-end request and cross-origin rejection.

Next milestone: test on your MacBook against your logged-in Codex, using a personal non-sensitive PDF. Then see whether an existing reader (NeoRead, Quiet, or Zotero Codex) can host the narrowly scoped experience instead of duplicating a full reader. Prioritize independent interaction cards and reliable visualizations over adding generic AI chat features.

## Version 0.2 — reading-first visual design

- Facing pages: cover is on the right; then 2–3, 4–5, etc. The layout toolbar's book icon toggles alternate pairing (1–2, 3–4) for PDFs that begin with a left page. Blank facing pages are intentional. PDF page numbers rather than inferred printed page labels are used. Mixed-size landscape spreads should be improved in a future version; the current implementation does not crop original pages.
- Spine-based 3D page-turn transition, real page canvases on each side, old page kept in view during the turn; reduced-motion preference disables the transition. Arrow keys and progress control navigate. Zoom and reading position retained. CSS is Apple-inspired translucent material, not Apple's native Liquid Glass API.
- Clicking a PDF line or dragging across text opens Explain / Visualize; the correct physical source page is shown. The currently highlighted excerpt is the model context. Plain click on diagrams without embedded text selects the page; direct image-region questions/OCR are not implemented yet.
- Separate explanation display and follow-up tab; multiple explanations can be revisited individually instead of flooding the reading surface. Questions are stored per physical page. Original source appears in each response.
- The example's animated request pipeline and controls are local deterministic demo content, not a live Codex response. The installed Codex CLI bridge is implemented; no live account verification was performed in the cloud.

Design references: [Apple Books](https://support.apple.com/zh-cn/guide/books/abd656cd9034/mac), [Apple Liquid Glass design overview](https://www.apple.com/newsroom/2025/06/apple-introduces-a-delightful-and-elegant-new-software-design/), [Readest PDF reader](https://readest.com/pdf-reader). No artwork or fonts from those applications are bundled.

Verification: seven Node tests passed, including facing-page mapping for both cover conventions. Real Chromium smoke tests confirmed default spread 2–3, complete cross-page figure, actual single-click selection on left/right with correct page and excerpt sent to the local API, visual/answer controls, simulation 8 workers → 12 workers (backlog 20 → 0), independent follow-up tab, animated next/previous transitions, return to previous explanation, cover-only alignment, alternate pairing. Screenshots are actual demo-mode browser captures. This version does not claim real Mac-native glass, live Codex authentication or a production-grade PDF editor.

## v0.3 — 本地书架与页边笔记

在 v0.2 双页阅读器上重做了界面与数据闭环。顶部「书架」导入 PDF，一次导入后通过 IndexedDB 持久化文档、进度与标注；SHA-256 去重。每本书独立恢复页码。点击右上角可隐藏笔记侧栏。

鼠标圈选原文（或在已有选区右键），选择「高亮」「高亮并解释」「高亮并图解」。单击原文高亮可重新打开关联笔记；同一页的多个高亮独立。AI 原稿自动保留，编辑版本单独保存。可自行写笔记、标记稍后回顾或已理解，并导出 Markdown。书架可导出/恢复 JSON 备份（恢复时已有同 ID 笔记优先）。请固定本地访问端口；浏览器清理站点数据前进行备份。

运行模式：
- `npm ci --ignore-scripts`；`npm run demo`，打开 http://127.0.0.1:4177 。内置确定性线程池模拟器，不表示真实 AI 响应。
- `npm start` 使用本机 Codex CLI，实际登录和模型可用性需在使用者电脑验证。实时图解采用受限结构化节点和详情，不执行模型生成的 HTML/JS。真正的任意概念动态模拟器、联网搜索、OCR、跨设备同步暂未实现。

测试：`npm test`。可选 Chromium 端到端测试：在个人测试环境安装 Python Playwright、ReportLab，并安装 Playwright Chromium 或设置 `CHROMIUM` 指向可执行文件；启动 `PORT=4179 npm run demo` 后，在项目根目录执行 `python test/browser/reader_flow.py`。测试会使用原创 PDF 及新生成的第二本测试 PDF，不读个人资料。

截图：[阅读器](docs/v0.3-reader.jpg) · [书架](docs/v0.3-bookshelf.jpg)（均为实际浏览器 DEMO，非设计渲染）。

## v0.4 — Codex 风格的侧边对话

用户要求右侧不再像笔记表单，而像独立的 ChatGPT/Codex 会话工作区。现在：
- 左上历史按钮打开本书全部会话，可搜索标题、原文和已保存笔记，按当前跨页/其他页区分，并筛选待回顾。
- 右上新建按钮开启独立会话。每个高亮直接关联一个完整的多轮会话；同页不同高亮/独立提问相互隔离。
- 点击原文高亮，直接进入当时的对话，恢复旧问答、图解、人工编辑与回顾状态。当前会话不因翻页而关闭；引用条可展开，并用定位箭头跳回来源。
- 连续聊天消息和固定底部输入框；重命名、回顾、导出、删除等收进会话操作菜单。可收起侧栏，也可拖动分隔线调整宽度。
- 复用 v0.3 的本地存储结构，无额外账号或在线服务。真实模型调用仍待实机验证。

真实 Chromium 截图：[对话](docs/v0.4-thread.jpg) · [历史](docs/v0.4-history.jpg) · [初始页面](docs/v0.4-home.jpg) · [1280 宽度](docs/v0.4-1280.jpg)。设计参考 [Codex App 官方介绍](https://openai.com/index/introducing-the-codex-app/)，借鉴会话导航与独立工作区，不复制原始产品资源。12 项 Node 测试及更新后的 Chromium 端到端脚本通过，包括多轮会话、原文高亮点击、双页翻阅时保持当前会话、来源定位入口、独立会话搜索、缩放、刷新和本地备份恢复。

## v0.5 — 理解闭环与阅读基础能力

本轮按设计文档实现五项核心功能，**ISBN/书名获取书籍功能明确延期**。

- 动态可交互图解：本地确定性模型包含线程池、B+ 树单根叶插入/分裂、TCP 三次握手、缓存写入/失效失败重试；真实模型接口接受有界结构化状态图（非执行代码）。SVG 节点与箭头随时间轴状态变化。可播放/暂停、逐步前后、调速、重置和修改参数；参数与进度存储在原回答/最终笔记。B+ 树模板不模拟任意高度的树，缓存模板不覆盖并发竞态；未知概念的真实模型时间轴仍待实测。
- 最终笔记：每条回答可以编辑后「存为最终笔记」，也可自行写。原聊天保留；点击原高亮优先打开最终笔记及其动画和参考来源。追加 AI 回答不会自动覆盖笔记。
- 搜索/上下文：每次提问附加选区和最多 5 个真实相邻 PDF 页文本（总输入限 32,000 字符）；可明确选择「附页图」，将原文所在页图发送给本机 Codex。点击「搜索」/「高亮并搜索」确认关键词后，实际查询 Wikipedia 与 Stack Overflow 公共索引，保留返回链接、摘要和日期（不是任意互联网搜索或全文抓取）。在真实模式尝试让 Codex 综合这些索引结果；搜索失败或模型不可用时保留明确状态。DEMO 的 AI 文本仍是预置示例。
- 全书搜索：本机逐页提取并缓存 PDF 文本，也查高亮、原问答、修改版本、最终笔记；显示来源与 PDF 物理页码并可跳回，扫描页须先 OCR。搜索不向外发送整本书。
- 阅读：目录、页码跳转、全文搜索、夜间阅读、扫描 PDF 本地 Tesseract OCR（需安装相应语言包）。OCR 文字坐标按页保存，刷新/缩放后可重新选择、标注、搜索，备份包含 OCR 坐标和文本。当前云环境仅安装英文识别；中英混排需自行安装 chi_sim 等对应语言包。

测试：`npm test`（20 项，含数学/状态转换、索引、OCR 数据解析、旧读书功能）；`test/browser/reader_flow.py` 回归和 `test/browser/v5_features.py`（Playwright、ReportLab、Pillow、Chromium、Tesseract 英文包、可访问公开搜索来源）。在测试环境已实测 9 条真实公开搜索索引结果；Tesseract 识别自制扫描页、选择并高亮、刷新重开和备份恢复。云端 Codex CLI 显示已登录，但非交互 smoke test 因本机只读文件系统无法初始化 app-server，因此真实 AI 生成、附图传输及通用状态图质量未端到端验证，不能将 DEMO 当作真实模型结果。在实际 Mac 环境运行 npm start 并完成验证。

截图：[动态线程池和最终笔记](docs/v0.5-animated-note.jpg) · [B+ 树分裂](docs/v0.5-bplus.jpg) · [全书搜索](docs/v0.5-search.jpg) · [真实公开搜索结果](docs/v0.5-live-search.jpg)。

## v0.6 — Mac 视觉重构

按 [Margin 设计规范及调研来源](docs/DESIGN_SYSTEM.md) 重做阅读工具、书页工作台、右侧会话、最终笔记与图解播放控件和资料库。三组克制的 CSS 玻璃工具条、单一系统蓝操作色、线性图标、原书字体完整保留、实体聊天背景，真实本地封面及进度，夜间与弱动效支持。没有引入第三方依赖，不是原生 Liquid Glass API。v0.5 功能保留；ISBN 仍未实现，实时 Codex 仍未验证。

20 项 Node 测试与 reader_flow、v5_features、ui_quality 三个真实 Chromium 脚本通过。UI 检查的 1440、1280、820、390 宽度无工具重叠或横向溢出。实际截图见 [新版最终笔记](docs/v0.6-animated-note.jpg)、[纯阅读](docs/v0.6-focus.jpg)、[书架](docs/v0.6-library.jpg)、[夜间](docs/v0.6-night.jpg)。运行后建议在 MacBook 真机确认。


## v0.7 — 原位交互 widgets 与去卡片化

将解释区从模板式方框改为连续笔记内容：贴近原文的轻量引用、文字标签、图标播放控件、无边框图表、滑块参数与精确数值输入。不是为每种内容套相同的状态图：线程池使用真实模拟积压图（可点击柱体跳秒、浅色代表未来模拟结果）、B+ 树使用有序键/父子分支、TCP 使用消息时序图、缓存使用双值一致性视图。阅读进度下方的点对应实际高亮所在跨页，点击打开关联笔记。四种 widget 保存时仍沿用现有模型数据和参数/步数，不改变存储 schema。任意模型生成的未知概念仍使用有界通用 SVG 图解，而不是任意执行 HTML；内置模板与 DEMO 不等于 AI 已实时生成。ISBN 功能继续延期。

运行截图：[线程池](docs/v0.7-queue-note.jpg) · [B+ 树](docs/v0.7-bplus-tree.jpg) · [TCP](docs/v0.7-tcp-handshake.jpg) · [缓存一致性](docs/v0.7-cache-consistency.jpg)。验证入口为 npm test、reader_flow.py、v5_features.py、ui_quality.py、widgets.py。尚未实测原生 Mac/Safari 或真实 Codex。


## v0.8 — 磁吸工作区

参考 [David Oti / MorphGlass 的真实窗口排列演示](https://x.com/iamdavidoti/status/2138235111103770871)。借鉴的是窗体可分离、拖动、贴合的交互，不复制系统窗口管理代码、素材或壁纸。桌面宽度≥980px 时，点击笔记窗标题旁的分离图标，或直接拖动标题，即可成为独立浮窗；拖到应用右边缘出现贴合提示，松手恢复无覆盖的双栏布局，或点按钮直接贴合。窗口位置及布局本机保存，窄宽度自动回到原布局，减弱动态时关闭过渡。重新布局保留当前笔记编辑、提问草稿及图解状态。默认仍为右侧并排，不遮挡书页。它是应用内部布局，不控制系统其他窗口，无额外依赖或权限。

真实截图：[并排贴合](docs/v0.8-docked.jpg) · [自由浮窗](docs/v0.8-floating.jpg) · [吸附提示](docs/v0.8-magnetic-preview.jpg)。测试入口新增 test/dock-layout.test.mjs 和 test/browser/dock_flow.py；未验证 macOS 原生 API 或实时 Codex，ISBN 仍未实现。

验证结果：22 项 Node 测试通过；dock_flow 分别以普通动画及减弱动态跑通，另有 UI 适配、阅读器、四种 widgets、OCR 和真实公共搜索回归通过。
