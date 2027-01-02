# Margin 项目交接（2026-12-31，UTC+08:00）

## 一、目标与当前方向
做一个专注技术电子书的桌面阅读器，而不是普通 PDF + AI 聊天面板、也不是重做全功能笔记软件。用户阅读技术书时会遇到抽象概念，需要快速就地理解、可调参数的交互图解，且不希望频繁切应用或反复查看聊天历史。产品中原文永远是主角，AI 应当是低打扰的辅助工具。读得快但记不住的痛点要通过原位理解、保存、重新出现和轻量回顾解决。不把阅读数量或看过回答等同于掌握。

## 二、需求演进（已向用户确认的项目相关沟通整理）
- 2026-12-17/21：希望电脑阅读电子书时有快捷 AI 侧栏，复用本地 Codex，左边原文、右边可视化；提问不挤走阅读位置，交互内容与历史可单独管理，类似 B+ 树、TCP 握手、线程池等动态演示。原先讨论 NeoRead、ReadingIsFun、Marginalia、Zotero Codex 等重叠项目。
- 2026-12-31 01:51：确定这个项目，不再频繁切换项目想法。v0.1 已交付可运行双栏 PDF demo 与本地 Codex CLI bridge，真实 AI 未验证。
- 01:59：用户明确拒绝 v0.1 的 AI 味和后台式审美，希望苹果风格、有精致质感，必须双页并支持翻页动效。第一页右边，2–3、4–5 成对，对应原书的跨页图；右面是针对当前内容的讲解/动画，继续提问有独立窗口。v0.2 实现双页、封面配对开关、3D 翻页、文字选区、独立讲解和追问、按页恢复；截图在 `docs/v0.2-screenshot.jpg`。用户仍不满意视觉。
- 02:12：用户强调“像无侵入式的一些插件一样”“科技感”“简洁，不要大色块”，反对过重的框、通用卡片、廉价毛玻璃/液态玻璃。从 GitHub 找优秀设计 skill 与真实产品参考，先调研再设计。高亮与 AI 联动：鼠标选中文字后，选择高亮或高亮并搜索/解释/生成架构图；高亮后自动把选段加入右边对话上下文。下次翻到原处，高亮和关联的搜索注释恢复。AI 生成的笔记必须可编辑并保存，原样保存也可。完整存储闭环，解决搜完没看、看了没懂、懂了又忘三个不同的问题。
- 02:13：新增书架要求：首次导入后保存在本地书库，不用每次拖入 PDF；打开书直接续读，并恢复书籍相关高亮、注释和回顾记录。
- 02:12–02:14：用户希望由 GPT-6.3 Astra 执行复杂开发，先提中等强度、最后提出 Persistent；在 Dot 尝试 Persistent 和 High 都报模型调用方式不支持；账户模型目录本身列有 6.3 Astra。请在实际 Codex Work 环境检查可选模型，不推测账户能力。迁移到独立 Codex 任务属于下一步。
- 02:19：用户要求将已有项目和项目沟通交接到其 GitHub，保留下一步可继续开发。此文件是仅涉及项目的需求整理，不含其他私人聊天、账号信息等。

## 三、v0.3 最高优先级开发要求（未实现，不要假报完成）
1. **书架**：导入 PDF 一次即可长期保存/重开，按内容 SHA-256 去重，书名修改，列表或简洁封面（不要堆栅格卡片），上一阅读位置；本地文件或 IndexedDB/SQLite 保存正文。数据落地应支持明确的导出备份与删除确认；不需要账户/云同步。不将用户书籍和笔记写入 Git。
2. **永久高亮**：阅读器保留书本跨页布局。选取文字后轻量浮层/右键菜单：高亮；高亮并解释；高亮并图解；必要时独立搜索。高亮操作不需模型调用；保存文档指纹 + 物理页号 + PDF 坐标矩形/quad + 选区文本。重新打开或翻回、缩放/窗口改变后准确绘制。跨页选区分别锚定多页。高亮可点击，能打开原位笔记，禁止把全部标注压平到单一页。避免覆盖正文选区及滚动。
3. **AI 讲解/注释**：选段进入右侧上下文，高亮并解释/图解由用户主动触发。建立 Annotation → Answer/Note 多条关系，按选区而非只按页绑定。回答包含来源、状态和创建时间，明确未读/已查看、失败可重试，继续翻页不影响后台任务，返回原书仍可看解答。可点击来源跳转。搜索若实际支持，保存真实链接与标题、来源/时间；不能将模型猜测标记为搜索结果。图解安全沙箱，不让生成代码访问主界面、磁盘或私有网络；优先结构化图/模拟器，原型任意 HTML 需进一步隔离。
4. **笔记**：AI 原稿与用户编辑版本区分；原样保存/编辑再保存都可以，保存后重开仍在。明确保存状态，可取消编辑；避免无意覆盖人工改动。追加追问不挤走书、不要大段自动扩张。支持简单 Markdown/文本导出并保留引用页码。
5. **轻量回顾**：待查看、待复习和用户已理解分别标记（不推断真正理解）；无需打断阅读或强制测试。书架按书显示待回顾数量；打开时可看到上次注释及待回顾列表；点选直接跳回原文。用户选择“稍后复习”可在本地设定回顾时间，可选低负担主动回忆/自我判断。暂不自动发送通知。后续可验证留存是否改善，不把阅读页数/问答数量当作成就。
6. **视觉验收**：真正工具型产品的紧凑层级，书页占主体；右侧像小型可折叠插件，细分隔线、仅内容必要容器，避免大标题、圆角堆叠、彩色按钮堆、徽章、装饰图标、渐变/夸张透明、花哨色块。控件只在交互时出现，安静、精准、可读。保留翻页物理感和轻微动作反馈（减少动态时禁用）。统一排版、图标线宽、间距和键盘焦点。不止截图，用户流程可交互。

### MVP 验收测试（必做）
- 拖入两本非敏感测试 PDF，重新打开应用后仍在书架；相同 PDF 去重；分别续读准确，删除需确认。
- 以六页原创建模 PDF 验证 1 右、2–3 对页、4–5 配对及替代 1–2；跨页图线对齐。
- 用真实鼠标选取左右页文本，高亮后翻到其他页再回到原页，刷新、重启、缩放后仍在准确位置；右键菜单和触发范围合理。
- 高亮不自动假造 AI 结果。高亮并图解创建绑定的答案，编辑文本保存，翻页/重启后打开原标注并看到编辑内容。失败不丢标注。未读/查看/回顾状态真实可更改。验证多个高亮同页不会串结果、快速翻页或跨书不会串出。
- 清除/删除仅针对明确条目，原 PDF 不修改；所有输入/文件内容作为不可信数据；不会不经用户主动触发发送给模型。
- 到其他窗口尺寸（1440 桌面和 1280 MacBook，窄屏无溢出），键盘和鼠标均可。截图、实际 demo 与测试结果分别提交；真实 AI 仅在实际用户环境验证，Demo 明确标识。

## 四、技术基线
- v0.2：Node >=22、PDF.js 5.7.284，原生 ES modules/CSS，无框架；localhost-only HTTP 服务 `server.mjs`，随机 token、Origin 和 Host 校验。现有 `public/app.js` 和 `public/spreads.js` 负责阅读、选择、动画、按页记录；`public/style.css` 需重新设计。`public/sample.pdf` 是原创测试教材，无用户数据。使用 SHA-256 fingerprint 识别文件。
- 现存 localStorage 仅有卡片和阅读位置，不能替代书库，应迁移为持久化本地数据库（浏览器 MVP IndexedDB 或本地 SQLite/文件），明确版本迁移和导出。现有模型请求通过 Codex CLI `codex -a never exec --ignore-user-config --sandbox read-only --skip-git-repo-check --ephemeral --json --output-schema ...`，逐次构建有界上下文，无任何真实账户测试。`--ignore-user-config` 仍使用本机 auth；不要绕过权限或读取会话目录。
- 前两版 `npm test`：v0.2 7 项通过（输入校验、事件解析、失败处理、localhost API、PDF 资源、两个双页规则测试）。Chromium 浏览器实际通过默认 2–3 双页、原文选段正确页码、两页点击、互动参数、独立追问、往返翻页、恢复与封面配对。v0.2 未实现书架、永久高亮、绑定注释、编辑笔记、回顾、OCR、真实网页查询和 Mac 真机验证；不要凭设计稿宣称完成。真实 UI 截图是明确 DEMO，不是实时模型生成。
- 运行：`npm ci --ignore-scripts`；`npm run demo`；浏览器 `http://127.0.0.1:4177`。尽可能复用已有 PDF 引擎和测试，不在本次重复制作新阅读器框架。

## 五、前端调研素材（官方源码/文档，未安装第三方 skill）
| 参考 | 取用原则 |
| --- | --- |
| [Apple Books](https://support.apple.com/zh-cn/guide/books/abd656cd9034/mac) | 原书为主，贴近页面的必要工具；双页书脊、翻页顺滑 |
| [Readest](https://readest.com/pdf-reader) | 封面/单双页配对、宽跨页的正确布局 |
| [Raycast](https://www.raycast.com/) | 操作轻量、紧凑、按需出现和键盘优先，不侵占主内容 |
| [Zotero PDF reader](https://www.zotero.org/support/pdf_reader) | 选区高亮工具/锁定模式、点击引用回原文、笔记关联 |
| [Readwise Reader 高亮与笔记](https://docs.readwise.io/reader/docs/faqs/highlights-tags-notes) | 低摩擦高亮、导出与回顾，自动高亮可关 |
| [Anthropic frontend-design](https://github.com/anthropics/skills/tree/main/skills/frontend-design) | 依据产品场景而非模板；主动反思层级、结构和实际截图，避免无意义标识、圆角卡片堆积 |
| [avoid-ai-design](https://github.com/funboy322/avoid-ai-design) | 观察过度毛玻璃、大色块、重复卡片、默认色系和泛化空状态；可审查其扫描器，但不要以扫描分数替代真实体验 |

不照搬参考产品资源、商标或源代码。只提炼可验证原则。特别注意 v0.2 冷淡蓝灰渐变与大面板仍被用户拒绝；不要把“科技感”误解成暗色霓虹、过度玻璃或多一层边框。

## 六、竞争参考（功能尚需重新核实）
[NeoRead](https://github.com/cynicalight/NeoRead)、[ReadingIsFun](https://github.com/baturyilmaz/readingisfun)、[Marginalia](https://github.com/eddmann/Marginalia)、[Zotero Codex](https://github.com/RTLiang/zotero-codex) 已覆盖基本 AI 阅读器/侧栏，不能宣称完全原创。对用户核心痛点的解决程度和真实体验是优先标准；先做工作流验证，再做市场差异化研究。

## 七、v0.3 实现进展（2026-12-31）

新增 IndexedDB 本地书库（PDF 二进制、SHA-256、各书阅读位置、按书索引的注释）；原型旧页面笔记迁移（无精确标注矩形，不虚构位置）、永久高亮矩形、单独绑定原稿和编辑版本、失败重试、待回顾/已理解标记、Markdown 和本地 JSON 备份、可收起的窄侧栏。视觉改为暖灰白纸、细线和低饱和墨绿工作色，取消渐变背景、圆角重面板和大标题；双页和翻页动效保留。实时模型输出改为受限结构化图解节点，固定自带的 DEMO 模拟器仍可调参数，不执行模型生成的 HTML/JavaScript。

从 [Codync](https://github.com/leepokai/Codync) 借鉴的工程实践：统一 UI 设计变量，分离书库/坐标锚点模块与阅读控制，变更须以入口测试与真实截图验证。没有安装或复制其外部脚本和复杂多平台架构。

已验证：Node 单测、真实 Chromium 原文圈选 → 高亮和内置图解 → 笔记编辑保存 → 翻页/刷新/缩放恢复 → 第二书独立进度、同 PDF 去重、窄窗适配、全新浏览器上下文备份恢复和确认删除。详见 README 和 test/browser。真实 Codex 登录与实际模型回复尚未验证；任意概念动态模拟器、真实联网搜索、OCR、原生 Mac 打包、完整跨页多行手工圈选与浏览器持久存储被系统清理的风险仍需处理。备份不包含执行 HTML。尚未上线发布。

下一步按用户真实使用优化：将自带模拟器扩展成安全参数化图解协议（允许列表渲染器）；继续验证跨页多行标注、故障重试与多书快速切换；再实际接入用户本机已登录 Codex。避免把 DEMO 验收等同于真实 AI 成功。

## 八、v0.4 用户反馈与实现（2026-12-31 02:57，北京时间）

反馈：“右侧应该做成类似于 ChatGPT，就是 CodeX 的那个侧边对话栏的形式……新建侧边对话……点击那个高亮的话，就相当于打开一个网页……显示出来你当时的笔记。” 因此从按页笔记表单转为独立会话工作区。

- 新建侧边对话、历史列表和本书搜索；历史中当前跨页和其他页分组；待回顾过滤。
- 每条高亮与原来的 Annotation ID 对应独立多轮 transcript；无高亮的独立会话仍以创建时书页作为引用。原 v0.3 数据由同一 schema 读取，无破坏性迁移。
- 选区暂存引用、点击高亮恢复会话、展开来源及定位按钮；阅读位置与打开的会话独立，翻页不清除聊天，刷新恢复此前选中的会话。
- 用户消息泡泡、AI 原稿/人工修改、固定 composer、紧凑省空间工具条、会话菜单、可拖动调宽与关闭面板。保持 PDF 左右页。参考 Codex 官方产品的独立会话导航，不复制品牌与界面资源。
- Node 12 项通过；Chromium 实测新建两条独立会话、多轮追问、直接鼠标点击高亮恢复原笔记、翻页不丢聊天、搜索与回顾、调整宽度、刷新、两本书、备份和删除。截图在 docs/v0.4-*.jpg。真实模型/搜索仍未测试，内置图解是 DEMO。

## 九、v0.5 实现（2026-12-31，北京时间）

用户 03:07 明确：高亮关联的最终笔记就是思路恢复，不另做断点、计时器或额外表单。03:11 明确开始实现五项阅读功能，ISBN 搜书先不实现。完整需求见 PRODUCT_DESIGN.md。

交付：受限的状态图协议和 4 种本地可计算动画（注意模板边界）、独立最终笔记优先恢复且旧会话保留、实际公开索引检索与结果链接、相邻 PDF 页上下文及主动附页图入口、本地全文和笔记统一搜索、目录页码、夜间模式、Tesseract 本地 OCR。IndexedDB v2 增加页缓存，保留旧书与注释。备份包含扫描页 OCR 坐标。

20 项单元测试通过；实际 Chromium 多轮、书架、持久化回归通过；新增端到端测试通过真实搜索 9 个索引结果、可回退动画和 B+ 树分裂、笔记恢复、目录、跳转、搜索、夜间模式及扫描页 OCR、高亮恢复、备份恢复。使用的是原创测试 PDF。云端真实 Codex CLI 登录状态可读，但运行遇到只读文件系统初始化失败；未验证 live AI 问答和附图。现有检索来源仅 Wikipedia/Stack Overflow 公共索引，需后续扩充可信来源。通用 AI 图解 schema 已实现，不保证任意概念的正确动态生成。OCR 本机英文已验证，其他语言需安装对应语言包。ISBN 功能仍是设计项，无实现。

## 十、v0.6 视觉与交互改善（2026-12-31）
用户再次强调 v0.5 太丑，要求去 GitHub 查前端 skill，做 Apple 感 UI。先查阅 0xKoru Apple HIG Web UI、No Slop UI、Anthropic frontend-design 与 Apple 官方 HIG/Books；将适用于本产品的原则写入 DESIGN_SYSTEM.md，不盲装远程技能。统一 CSS tokens，阅读工具组浮动材质、细线图标、语义蓝、清晰白纸、原页配对、轻量 Codex 风格 side chat、分段式笔记/聊天、底部 composer、真实 PDF 封面及进度、紧凑动画控制。实际截图发现图解重复关系文字与参数过高，已删除冗余、参数平铺，窄屏工具条碰撞修复。20 单测和三个浏览器脚本全部通过；实际截图四种宽度及日夜状态、功能回归。真实 Mac 原生 API/实机及 Codex 尚未验证。保持现有书与笔记数据，不实现 ISBN。


## v0.7 — 用户要求去除死板条条框框、交互 widget（2026-12-31）

参考用户对 v0.6 的直接反馈，保留双页主体和 Codex 风格独立会话。原先框套框的图解改为四种专门语义小组件：线程池积压柱图和容量、B+ 键与分支、TCP 时序、缓存新旧值状态；真实参数滑块、数值输入、播放器图标、读书进度高亮标记。移除多余分区框、输入按钮文字与背景；原解释、编辑、来源、全文搜索、OCR、备份及恢复不变。见 DESIGN_SYSTEM.md。内置模拟不代表真实 Codex；通用概念仍用有界通用图解，ISBN 仍待授权实现。


## v0.8 — MorphGlass 参考

用户于 12 月 31 日中午提供 https://x.com/iamdavidoti/status/2138235111103770871，已实际查看帖子及视频逐帧。其演示的主要价值为形态随拖动、邻近吸附、窗口组合变化。Margin 实现内部独立浮动/贴合笔记窗，保留现有全部双页及交互小组件，默认保持书页+右侧笔记；不操作系统其他窗口。见 DESIGN_SYSTEM。代码与几何测试位于 public/dock-layout.js、public/app.js 和 test/browser/dock_flow.py。无新依赖；真实 Codex 和 Mac 系统材质仍未验证。


## v0.9 — optical glass and magnetic inspector

重做玻璃材质并保留 v0.8 磁吸自由窗。新增 public/glass.js 与其几何单测，采用程序生成位移纹理、边缘光及降级 CSS，阅读内容保持独立清晰表面。用户同时授权将仓库改为公开、非商业源码许可；采用 PolyForm Noncommercial 1.0.0，商业许可须另行协商，可以选择营收分成，不预设比例。第三方依赖保持原许可证。未实现 ISBN，实时 Codex 与 Mac/Safari 原生渲染仍待实机验证。

## v0.10 — design refinement and interaction clarity

User asked to beautify the existing Margin project after sharing UI motion libraries, vendor design guidance, and Unslop Dashboard. Keep the optical glass and magnetic inspector; no new framework or dashboard. See DESIGN_SYSTEM.md. The separate refinement stylesheet establishes a unified space/color/typography rhythm; original PDF is unchanged. Real book cover buttons, primary note editing before the chart, responsive composer labels, compact auto-growing input and modest action feedback are functional refinements, not new AI capabilities. Same local storage keys and existing document/thread state. No license changes, no ISBN/EPUB implementation, no user data in Git. Demo/browser tests are separate from unverified live Codex and actual Mac/Safari.

Cloud validation: 24 Node tests and seven real Chromium browser regression groups passed (refinement, magnetic docking, widgets, responsive UI, optical edge pixel change/fallback, reader/storage/backup, public index search and OCR). Refinement verified actual covers open the book, saved-note edit action above visualization, labels fitting the composer, persisted chart state and reduced motion. Screenshots: [reader](v0.10-reader.jpg), [dark](v0.10-dark.jpg), [floating](v0.10-floating.jpg), [bookshelf](v0.10-library.jpg), [mobile](v0.10-mobile.jpg). Native Safari and live Codex remain unverified.

## v0.11 — paired glass widgets per user correction

User clarified that the left and right should be composable tool widgets, not a borderless PDF alongside a standalone app. Added `composition.css`, a genuine optical shell on the reading widget, shared framing, narrow interactive resize seam, coordinated dock preview and opaque interior backgrounds. The existing inspector remains detachable, while the reading widget is a stable anchor that expands on detach. Same PDF engine, bookmarks, storage and annotation logic; no commercial-license changes. See DESIGN_SYSTEM.md for precise requirements. Native Mac/Safari and authenticated live Codex are still unverified.

Passed 24 Node tests and eight Chromium browser groups: paired composition, refinement, responsive UI, dock flow, both optical edges, widgets, reader/backup, and index search/OCR. The pixel test measured 4,686 changed edge pixels independently for each widget on the patterned fixture. Actual screenshots: [paired](v0.11-composed.jpg), [detached](v0.11-detached.jpg), [snap preview](v0.11-snap.jpg), [dark](v0.11-dark.jpg), [stacked mobile](v0.11-mobile.jpg).


## v0.10 — 连续阅读与 Windows 验证（2026-12-31）

- 修复 Node 静态资源目录保护在 Windows 上将反斜杠路径误判为越界的问题，使用平台原生 relative/isAbsolute/sep 判断，并保留相邻目录和父级路径越界防护测试。首页和 PDF.js 资源通过 demo HTTP 回归。
- 阅读器新增可持久化纯阅读布局，Ctrl+Shift+Space 切换讲解侧栏；PageUp/PageDown 可在阅读区切换跨页。文本输入、可编辑笔记和一般按钮焦点不被快捷键抢占。书籍页码仍保存在每本书的原位置。
- README、设计规范、UI 及主阅读浏览器流程同步更新。25 项 Node 测试、UI 响应式、主浏览器读书全流程、widget 和玻璃浏览器回归均通过。
- OCR 测试夹具移除 Linux 专用 DejaVu 字体硬路径，改为平台字体和 Pillow 内置字体后备。Windows 环境没有安装 Tesseract，因此真实 OCR 扫描件运行仍无法验证。本次不宣称一口气读完整书已实证。

## v0.11 — Apple Books 风格封面书架反馈（2026-12-31）

- 用户明确指出上版书架不像 Apple Books，要看到“一本本书排列”。从横向管理列表改成自适应真实封面网格，书名/页数/实际进度置于封面下，整本条目可点击续读。继续保留清晰导入入口和备份，重命名/确认删除从每本书的“···”菜单进入；最近阅读标记更轻，键盘聚焦时菜单显现。
- Edge 实测桌面和手机截图、真实 PDF 封面、网格和纵向封面比例；UI 回归含继续阅读语义、隐藏管理选项、窄屏无溢出。完整两本书工作流经重命名菜单改版后仍覆盖导入、去重、进度恢复、备份与确认删除。真实 Apple Books.app 和 Mac/Safari 外观未验证。

## v0.12 — 启发式阅读与 AI 服务选择

- 单击对话或最终笔记的正文就地编辑。拖选可复制，键盘支持 Enter、空格、F2。Windows 的 PDF 选区使用与测量画布一致的字体，减少误选相邻页。
- 从原文选择工具或灯泡发起提问，依次支持尝试、提示、解答。教学步骤跟随已存问答，独立对话互不影响。演示模式是预设练习。
- 新增 CLI、API 适配器、连接测试和相关界面。服务启动方式与密钥配置见 AI_SETUP.md。默认本地演示，真实模型需显式选择。可选图片需供应商和模型支持。
- Windows Node 测试 36 项通过。Edge 验证了教学、原文高亮、刷新、模型切换、模拟本地 API 限流与重试、常规阅读、图解、书架和浮窗。该轮自动化验证仅使用模拟接口。Hermes 未安装，图像推理待验证。

### Windows 实际调用验证

- 已使用 CC Switch 当前配置对应的 Claude Code CLI，经阅读器的 /api/ask 完成两次真实文字请求。以虚构的果园分拣场景测试启发式首问和带历史的错误回答。两次均返回 HTTP 200，分别约 6.5 秒和 5.5 秒。第二轮指出了「每台」与合计能力的差别，有时会连续追问两个问题。尚未验证其他真实供应商或页图。

## v0.13 · 阅读外观与封面书架

- 依据用户的视觉反馈调整阅读桌面、笔记、书架、搜索和 AI 设置。设计参考、色值与测量范围见 [设计规范](DESIGN_SYSTEM.md)。书架按藏书数量调整宽度，保留真实封面、导入、备份和单本菜单。README 书架图使用隔离浏览器中导入的九本原创测试 PDF 和内置样书，不会给用户添加书籍。
- 在右上角 **Aa** 调整原纸、柔纸、夜读的亮度。纸面滤镜只改变屏幕呈现，夜读会改变图表和照片颜色。主题、每种纸面的亮度以及宽屏和窄屏布局都保存在浏览器本地。旧版夜间与纯阅读偏好仍可使用。
- 手机宽度初次进入默认单页适宽，助手收起。桌面默认保留真实双页。两种模式之间切换时以当前实际页重新配对。进度条、百分比和书架共用当前页。点按任一侧书页可改变当前位置。保留按跨页合并的高亮标记。
- Windows Edge 已通过 `appearance.py`、`ui_quality.py`、`reader_flow.py`、`teaching.py`、`dock_flow.py`、`widgets.py`、`glass_quality.py`、`ai_bridge.py`。包含 320px 双列书架、1,200 页测试书在窄屏下的长页码、刷新与跨布局定位、编辑与备份恢复。36 项 Node 测试通过。AI 测试使用演示或本机模拟服务。此轮没有验证原生手机、macOS、Safari 或真实账户调用。
