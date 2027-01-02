# Margin 阅读界面设计规范

## 当前版本 v0.13 · 纸张与阅读空间

先看清书，再决定要不要展开笔记。打开书架时，封面和进度提供续读线索。回到原文时，柔和的灰绿色桌面衬托书页。只有选区、主要动作和当前状态需要强调。

| 用途 | 默认柔纸 | 夜读 |
| --- | --- | --- |
| 桌面 | `#e2e6e0` | `#1c211f` |
| 笔记与书架 | `#f5f6f1` | `#272e2a` |
| 主文字 | `#242e29` | `#e4e9e3` |
| 辅助文字 | `#5a655f` | `#a8b5ac` |
| 主要操作 | `#356652` | `#a7cdb7` |

- 右上角 **Aa** 切换纸面和布局。柔纸默认亮度 96%，原纸 100%，夜读 92%。三套亮度可以独立调整。原纸在 100% 下保留 PDF 的原色，夜读会改变图片和图表的色彩。
- 桌面首次使用双页，740px 及以下首次使用单页适宽并收起助手。分别记住两种宽度的页面布局。切换前后保留当前页和笔记草稿。跨页图可以随时切回双页查看。
- 光学效果只留在操作区和窗框，笔记用连续底色，正文 16px、行高 1.8。空白历史提供选文提示。提问时只保留一处原文预览。点击笔记正文直接编辑。
- 书架按书量收放，封面来自本机 PDF 的第一页。更多菜单放在进度行，备份放在底部。最近阅读的一本用书签标出。书架和阅读器百分比都按当前定位页计算。
- 在 Windows Edge 抽查三种主题下的阅读工具、外观、笔记、图解、书架、搜索和 AI 设置。按浏览器计算样式合成背景色，所采样可用文字的最低对比度约为 4.80∶1。此项检查不涵盖任意 PDF 内部的排版与颜色。

### 参考的开源设计指南

- [Anthropic frontend-design](https://github.com/anthropics/skills/blob/main/skills/frontend-design/SKILL.md) 提供视觉方向和排版的参考。Margin 使用原创书本标志、空状态插画和克制的主题色。
- [Impeccable 的产品界面指南](https://github.com/pbakaus/impeccable/blob/main/.agents/skills/impeccable/reference/operate.md) 用于梳理阅读、选择、笔记和返回原文的操作层级。
- [UI UX Pro Max](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill/blob/main/.claude/skills/ui-ux-pro-max/SKILL.md) 用于复查对比度、交互状态、窄屏和键盘可用性。

仅查阅公开文档。未执行第三方技能脚本，也未增加前端依赖。下方保留既往设计记录，颜色和字号以本节为准。

## 历史版本 v0.6

用户方向：Apple 感、安静精致、双页原文为主角、右边类似 Codex 的低打扰会话。避免大色块、AI 模板卡片、厚重玻璃面板；保持真实阅读、高亮、搜索、动画和笔记链路。此为 Web 实现参考，**并非原生 macOS Liquid Glass API**。

## 调研依据（2026-12-31）
| 来源 | 用于 Margin 的判断 | GitHub Stars |
| --- | --- | ---: |
| [Apple HIG Materials](https://developer.apple.com/design/human-interface-guidelines/materials) | 玻璃只区分浮动功能和内容；正文不模糊。 | — |
| [Apple HIG Toolbars](https://developer.apple.com/design/human-interface-guidelines/toolbars) | 依据阅读目的分组、缩窄不相撞、保留可访问名称。 | — |
| [Books on Mac](https://support.apple.com/en-lamr/guide/books/ibks5f526382/mac) | 书页和实际阅读位置是主体，书架使用封面和续读。 | — |
| [0xKoru/apple-hig-codex-skills — implement-apple-web-ui](https://github.com/0xKoru/apple-hig-codex-skills/blob/main/skills/implement-apple-web-ui/SKILL.md) | Web 语义控件、平台系统字体、主题变量、响应式及减弱透明。MIT，作为参考阅读，不执行安装脚本。 | 5 |
| [LeoStehlik/no-slop-ui](https://github.com/LeoStehlik/no-slop-ui/blob/master/SKILL.md) | 删除重复信息、优先真实流程、相同数据状态截图对照，避免卡片堆叠。MIT，作为参考阅读。 | 527 |
| [Anthropic frontend-design](https://github.com/anthropics/skills/blob/main/skills/frontend-design/SKILL.md) | 从产品任务确定视觉方向，再实测与批评，而非模板套色。 | — |

星数是调研时仓库显示值；不以星数证明安全或质量。未安装上述第三方技能、运行远程脚本或新增依赖，未复制 Apple 图标/字体资源。官方 HIG 优先于第三方总结。

## 视觉规则
- 一个稳定的阅读桌面：低饱和冷中性背景、原 PDF 内容不重排，书脊微阴影、封面配对和实际翻页照旧；工具条浮在书页外，不占 PDF 可选区。
- 字体使用 OS 自带系统栈，不捆绑 Apple 专有字型；标题 14/16 px、正文 14 px/1.8 行高、辅助 11–12 px。Apple 蓝为单一操作/选中反馈，黄色只标注原文。
- Glass 仅用于 3 组浮动阅读控件与临时选择菜单；真实材质是 CSS 的透明、细边和局部 backdrop filter。聊天与最终笔记使用连续不透明面；不用全屏彩色光晕。
- 会话标题、源页引用、单一分段控件、连续可读回答；底部 composer 将解释、图解、搜索、笔记、附图用统一线性图标表达。窄屏收起文字但保留可访问名称。
- 动画看作小型图形播放器：状态图直接显示有向边，避免重复文字清单；进度、前后步、播放、复位、速度；参数平铺为紧凑数值输入。保留数学逻辑、动画状态持久化。
- 书架展示真实本地 PDF 封面缩略图与阅读进度，不造封面、不上传书籍。新增文档导入一次生成；历史书懒生成。保留导入、导出、还原、重命名、删除确认。
- 夜间、减弱动效、减弱透明和高对比度各有样式；键盘焦点、语义角色与工具名不因视觉变更丢失。禁止用不可点击的装饰替代原控件。

## 视觉验收
在真实浏览器以相同原创 PDF 和 DEMO 数据检查 1440×900 / 1280×800 / 820×900 / 390×844；重点看三组工具不碰撞、书页不误裁、侧栏可调整、源引用和最终笔记可定位、真实动画数值正确。额外检查夜间、键盘焦点、减少动作设置、纯阅读模式、书架真实封面。截图须取自工作页面，不用 AI 设计稿冒充。

本版本通过 20 项 Node 单测、两个旧/新增浏览器工作流，以及 test/browser/ui_quality.py。通过的视觉测试包含上述窗口尺寸、无工具条碰撞、键盘焦点、减少动作、真实封面和关闭侧栏。仍须在真实 Mac/Safari 验证系统材质、字号和原生包；未验证实时 Codex。不要因为换皮声称新增底层 AI 功能。

## v0.10 — 封面书架（Windows Edge 实测）

- 书架默认采用封面优先的自适应网格，点击封面/书目从上次进度打开；书名、页数和细阅读进度在封面下方。最近阅读书有克制的标记，鼠标悬停/键盘聚焦显示单本更多菜单。导入醒目，备份和本地保存提示留在工具行。
- 不把管理操作并排占满每一本书，不以通用大卡片装饰封面；窄视口保持双列，封面比例真实，长书名最多两行并留出稳定高度。空书架提供居中导入引导。
- 在 Edge 验证有真实封面的样书、网格形式、封面尺寸、继续阅读按钮语义、管理菜单、手机宽度无溢出，以及独立的完整书架导入/备份/删除流程。测试截图另存于 outputs。Mac Books.app 的精确排版、滚动和系统动效仍未验证，参考的是其封面式浏览交互，不复制品牌资产。

截图：[最终笔记与动画](v0.6-animated-note.jpg) · [对话历史](v0.6-history.jpg) · [纯阅读](v0.6-focus.jpg) · [资料库](v0.6-library.jpg) · [夜间](v0.6-night.jpg) · [移动宽度](v0.6-mobile.jpg)。


## v0.7 修正：组件是信息，不是容器

用户认为 v0.6 的条条框框仍太死板、没有 widgets。不要仅换圆角或加玻璃，更不要为了 widget 把侧栏做成 dashboard。

- 阅读界面像文档编辑器：顶部背景与工作区统一，取消重复分隔和背景，右侧只有一个内容面、无外框的原文引用和文字标签；底部输入框以线性图标和键盘访问为主。
- 按内容选择媒介：线程池积压是可点选的数据轨迹（明确区分历史模拟步骤与未来模拟轨迹），容量/积压用大数字；树呈键数组和树枝，TCP 用消息序列，缓存用值/一致性状态。播放/暂停/前后步/还原用可访问图标；参数滑块同步精确输入。不用装饰性仪表、假的数据卡和无效按钮。
- 进度标记真实来自本书存储的高亮锚点，并按跨页聚合，点击打开原文及关联会话；同跨页多个标注优先当前标注、否则首个，其余仍可在历史找回。不添加额外复盘打卡。
- 所有 widget 沿用确定性模型或有界状态数据，已有笔记和本地书库不迁移、不丢失。查看截图与 widgets.py 的实际交互报告。仍是 CSS 近似而非 Apple 系统 API。


## v0.8 — 流动工作区，而非重玻璃（用户提供参考）

参考 [MorphGlass / David Oti 演示](https://x.com/iamdavidoti/status/2138235111103770871)：真实视频展示多个窗口被拖动至邻近，轮廓提示贴合，松手形成可调整工作区。提取交互原则，不复制其图片、声音、商标、壁纸或源码。

- 原文和笔记仍默认并排，笔记浮动仅为用户主动选择。拖动标题或点击按钮分离，右边缘吸附预览仅在拖动接近边缘时出现。点击按钮也能直接贴合，保持鼠标和键盘可用。
- 单击对话笔记或最终笔记的正文，直接在原处修改。拖选文字可复制。键盘聚焦正文后按 Enter、空格或 F2 进入编辑，保存和取消只在编辑时出现。
- 同一笔记 DOM 和会话数据在布局切换时移动，不重新生成回答、不清除编辑草稿。书页重新渲染以适应实际区域；动态关闭时不播放过渡。布局本地持久化，窄屏回退堆叠/并排。
- 只有独立窗体周边有轻量材质边缘与悬浮阴影；不要添加看似系统窗口但无作用的交通灯按钮、巨大装饰渐变或多层卡片。
- 不使用 macOS 私有接口，不申请 Accessibility 权限，不控制其他应用，不宣称真正原生 Liquid Glass。


## v0.9 — 明确玻璃本身与磁吸均保留

用户明确纠正 v0.8：要参考 MorphGlass 的光学玻璃材质，同时仍保留磁吸。实现透明圆角斜面、按边缘法线生成 RG 位移图、Chromium SVG 折射、细高光与环境色、靠近边缘的指针反光。边框内保持连续笔记，不以透明度损害正文可读性。仅透明窗框和功能控件使用玻璃，纸面仍是原 PDF。不支持 URL backdrop-filter 的浏览器使用 CSS 玻璃；减弱透明偏好关闭光学过滤。原创 CSS 环境背景，无外部图像或素材。

## v0.10 — Visual refinement, source-aware and document-first (2027-01-02)

User supplied three references: UI animation libraries, vendor layout specifications, and [Unslop Dashboard](https://github.com/yasirnoori/unslop-dashboard). Use the methods rather than applying a dashboard template to an ebook. Relevant primary references:

| Source | Principle borrowed | Stars at research |
| --- | --- | ---: |
| [Apple HIG Layout](https://developer.apple.com/design/human-interface-guidelines/layout) | Clear content hierarchy and predictable alignment. | — |
| [Fluent 2 Layout](https://fluent2.microsoft.design/layout) | Multiples of four for spacing and grouping without enclosing cards. | — |
| [Unslop Dashboard](https://github.com/yasirnoori/unslop-dashboard) | Audit content before restyling, use restrained semantic color, consistent icon stroke, real data. MIT; no source copied. | 835 |
| [Motion Primitives](https://motion-primitives.com/) and [Animate UI](https://animate-ui.com/) | Short press and entrance transitions; guide motion only where it communicates an action. | — |

No installation, remote code execution, new third-party dependencies or assets. Separate `public/refinement.css` layers a reversible visual refinement onto v0.9's material and dock implementations. Main surface is silver-blue with a small warm reflection (not a saturated wallpaper); keep the procedural glass filter and edge refraction. The sample PDF is still opaque. One accent for controls and data, amber for annotation source. Keep actual rendering and storage state unchanged.

- Consistent 4px spacing scale, improved text contrast and tab selection, visually aligned controls, real cover buttons, larger book thumbnails and an actual current-book color.
- Move saved-note editing and full-thread navigation above variable-length figures, so those core actions are not hidden below a tall graph. Titles, notes, data, source links and existing menu actions remain.
- Controls have localized spring-like press feedback and a restrained dialog entrance. The composer shows action labels only when its available width allows, and grows with real text in supporting browsers; it is compact when empty. No decorative loops. Reduced motion/transparency and increased contrast stay supported.
- Compare the same original synthetic PDF and the same selected note with the v0.9 screenshots; test real rendering, label geometry, accessible cover navigation, notes and motion preference, not a mockup. No private books are used.

## v0.11 — Composable paired glass tools (2027-01-02)

User correction: v0.10 was visually separated into a document on the left and a separate app on the right. Both must look like widgets in a coordinated, magnetically joinable tool system. The left must have its own glass edge too. This supersedes the earlier restriction that only the detached inspector had a material edge.

- One desktop grid: two aligned widgets share the same rim thickness, corner radius, optical shader and highlight; the 5 px gap and actual center resize handle make a functional narrow seam. The reading widget contains its own toolbar, opaque document and progress rail. The note widget contains its own existing header, note/answer and composer. Both surfaces are part of the same workspace, not separate operating system apps.
- Left widget anchors the workspace and expands when the note widget detaches or closes. Right widget moves freely within the app, previews its full-height dock slot, and snaps back with the existing transition. The central handle really resizes the modules via mouse or keyboard. No data or conversation is recreated by joining or separating.
- Both rims use the existing procedural optical maps (using actual CSS bevel size); opaque inner surfaces prevent text ghosting during overlap. The same shape/material continues on mobile in a vertical stack, with a thinner rim and no floating interaction. Night, reduced motion/transparency, two-page layout, and focus mode remain.
- Validation checks real aligned bounds, identical radius, both optical edge changes on a known patterned backdrop, actual seam resizing, detach/preview/rejoin, note persistence and dark contrast. No external code or assets, no additional dependencies.


## Design reference — Cloche: modular utility surfaces (2027-01-02, proposed direction)

Reference: [Cloche's public product screenshots](https://x.com/ai_puer/status/2139232158413918605), [project and interaction description](https://github.com/Khizarshah01/cloche). The Pane view groups different-purpose modules inside one coherent optical surface; Deck presents the same data as layered cards with a compact icon dock. This is a native macOS example, not a claim that Margin can use the same system material.

Transferable visual grammar for the next Margin design pass:
- Treat the reading and AI/notes widgets as parts of a shared desktop composition. Keep their outer radii, rim material, spacing and alignment consistent. Nested tools use quieter, translucent surfaces without repeated outlines. Keep the book and longer notes opaque and legible.
- Design by information and action, not a generic card template. Give selected text, note, explanation, diagram and progress their own suitable representation. Use a compact graph or large meaningful number only when it helps comprehension, never fabricated metrics.
- Use a small contextual icon dock with clear tooltips and keyboard labels instead of a full second app header. Consider expanding a selected diagram or note within its widget, folding other tools back rather than covering the reading source. Preserve navigation and the user's context.
- Reuse the same tools and data across compact, expanded, docked and floating states. Use short, interruptible transitions with the existing magnetic dock and reduced-motion fallback. The deck metaphor is an optional secondary-view pattern, not a replacement for facing-page reading.
- Keep the material optically coherent and responsive to the surrounding surface; avoid copying the saturated reference wallpaper, excessive color, or decorative card stacking.

Acceptance: compare the same sample PDF and real anchored note at fixed viewports; verify resize, detach/rejoin, annotation edit/reopen, dark mode, reduced motion/transparency and legibility. Do not ship a UI change merely for a screenshot. No external code, images, icons, native permissions or dependencies adopted in this design-research step.


## Reader-only preference and return (v0.10)

- Focused reading is a user-selected layout, not a timed session. `Ctrl+Shift+Space` toggles the inspector without intercepting typing or editable-note shortcuts; button tooltip and accessible name advertise the active action.
- Restore the selected layout on reopen. The reading position remains independently saved per book.
- PageUp/PageDown navigate spreads when focus is outside editable fields. Arrow navigation remains available. Controls and normal typing preserve their native behavior.
- Automated verification covers refresh persistence, keyboard toggle, input focus safety, PageUp/PageDown, and toolbar focus at 1440/1280/820/390 px.

## 启发式阅读

保持双页空间。原文选择工具提供一次性提问，输入框的灯泡可使用读者写下的问题。仅在最近一轮需要读者回答时显示提示和解答两个轻量操作。允许随时结束引导。服务入口常驻右上角，选择界面区分演示、检测到程序、发现配置和真实测试结果。
