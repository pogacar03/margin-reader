# Margin

**A technical reading desk with AI in the margin.** Read the original PDF as a real two-page spread. Highlight a difficult passage, explore an interactive explanation, save the note in your own words, and return to the exact passage later.

![Margin with a soft paper spread and guided reading](docs/v0.13-reading.jpg)

Margin is a local-first prototype for engineers who learn from books. It keeps the reading surface separate from the explanation: a conversation and its editable final note are anchored to the text that prompted them.

## What works today

- **Read:** local PDF bookshelf, source-faithful facing pages with a cover-alignment option, page turn, zoom, table of contents, full-text search and local OCR. PageUp/PageDown navigate spreads, and Ctrl+Shift+Space toggles a reader-only layout that persists across reloads.
- **Understand:** select and highlight text, ask questions in an independent conversation, search public reference indexes, and explore interactive figures with real parameters.
- **Remember:** save an editable final note, animation state and references; reopen a highlight to see them. Search or jump directly to a saved passage.
- **Arrange:** dock or detach the inspector, move it freely, and snap it back. The two glass widgets share the same optical material and a narrow resize seam; the note widget detaches and magnetically rejoins the reading widget. Both frames use procedural edge refraction on supported Chromium versions and CSS glass elsewhere. Light/dark and reduced-motion/transparency modes are supported. The refined reading surface has consistent spacing, visible contextual actions, and a compact composer that grows with text.
- **Own your data:** PDF bytes, reading position, annotation geometry, notes and OCR results live in the browser's local database. Import once; export backups or Markdown notes. No app account or cloud library.

| Local bookshelf with sample PDFs | Night reading and interactive notes |
| --- | --- |
| ![Local book covers](docs/v0.13-shelf.jpg) | ![Dark reading](docs/v0.13-night.jpg) |

Open **Aa** to choose the original paper, soft paper or a dark page. Each remembers its own brightness. Select single pages or facing pages without losing your position. The first visit on a narrow screen opens one page at a time with the assistant tucked away. Use the panel button to bring it back. For accurate image colors, choose original paper at 100%.

## Try it

Prerequisites: Node.js 22+ and npm. Clone the repository and run:

```sh
npm ci --ignore-scripts
npm run demo
```

Open **http://127.0.0.1:4177**. The built-in six-page sample PDF shows exactly how the paired pages and cross-page diagrams work. Demo explanations are explicitly labeled; the four interactive models (thread pool, B+ tree, TCP, cache consistency) compute their own steps locally.

## Guided reading and AI providers

Select a passage and choose **启发式提问**, or type a question and click the lightbulb. Try an answer, ask for a hint, or reveal the explanation at any point. The exchange stays with its highlight. Click the text of a reply or a final note to edit it.

Run the full local bridge with the following command.

```sh
npm start
```

Open **AI 设置** in the top right to select Codex CLI, Claude Code CLI, Hermes Agent CLI, OpenAI or a compatible Chat Completions API, or Anthropic Messages. A new browser starts with local examples. Choose a service explicitly to enable inference. The optional connection test sends a short text prompt without any book content and may incur charges. The demo-only server rejects live requests.

See [Windows setup and provider configuration / Windows 接入与启发式阅读说明](docs/AI_SETUP.md). CLI and cloud account access vary by machine. The automated suite uses simulated subprocess replies and a local HTTP fixture.

## Privacy and implementation

- PDF.js renders locally; IndexedDB stores books and annotations. Keep the same localhost origin (including port). Back up before clearing browser site data.
- AI actions can include an excerpt, bounded adjacent PDF text, up to eight previous exchanges, and relevant search results. Opt-in attachments include a page image. Switching providers in an existing conversation can share that history with the new provider. Search explicitly requests a keyword for Wikipedia and Stack Overflow public indexes, not unrestricted web search.
- Model-generated visualizations are validated, bounded declarative state diagrams. They do not execute model-provided JavaScript. Built-in deterministic demonstrations are intentionally simplified, not production-system simulations.
- The HTTP bridge is localhost-only with request-token and origin checks. CLI adapters run in temporary directories with provider-specific tool restrictions. The bridge has not been independently security-audited. Do not expose it to the Internet or upload sensitive work documents. Third-party tools and providers have separate terms.
- OCR requires a local Tesseract installation and appropriate language data; English OCR has been verified. No EPUB, native packaging, or automated ISBN acquisition yet.

## Develop

```sh
npm test
```

Browser regression scripts under `test/browser/` use Python Playwright, Chromium, ReportLab, Pillow and Tesseract for OCR. Run a local demo server at port 4179 and set `CHROMIUM` to your Chromium executable if needed. Key flows test selection, note restoration, backups, live public-index search, animation parameters, resize, magnetic docking, and glass fallback. For architectural decisions and roadmap see [design system](docs/DESIGN_SYSTEM.md) and [product design](docs/PRODUCT_DESIGN.md).

## License / 许可协议

Margin is **source-available**, under [PolyForm Noncommercial 1.0.0](LICENSE).
非商业使用、修改与传播按协议许可；商业使用需另行取得书面授权，可协商固定费用或营收分成。没有预设比例或自动商用许可。
See [commercial licensing](COMMERCIAL-LICENSE.md) and [NOTICE](NOTICE).
This is not an OSI-approved open-source license. Third-party dependencies such as PDF.js retain their original licenses.

## 中文简介

Margin 是面向技术书籍的本地优先 AI 阅读器。左侧保留双页原文，右侧独立对话、动态交互图解和可编辑笔记；选中文字并高亮后，可以随时返回同一笔记。书架、阅读位置、高亮和笔记在本机持久化，支持备份。右侧笔记窗可分离、拖动和磁吸贴合，玻璃光学效果不会改变 PDF 原文。
