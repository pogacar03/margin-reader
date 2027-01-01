# Margin

**A technical reading desk with AI in the margin.** Read the original PDF as a real two-page spread. Highlight a difficult passage, explore an interactive explanation, save the note in your own words, and return to the exact passage later.

![Margin — two-page reading and interactive notes](docs/v0.11-composed.jpg)

Margin is a local-first prototype for engineers who learn from books. It keeps the reading surface separate from the explanation: a conversation and its editable final note are anchored to the text that prompted them.

## What works today

- **Read:** local PDF bookshelf, source-faithful facing pages with a cover-alignment option, page turn, zoom, table of contents, full-text search and local OCR.
- **Understand:** select and highlight text, ask questions in an independent conversation, search public reference indexes, and explore interactive figures with real parameters.
- **Remember:** save an editable final note, animation state and references; reopen a highlight to see them. Search or jump directly to a saved passage.
- **Arrange:** dock or detach the inspector, move it freely, and snap it back. The two glass widgets share the same optical material and a narrow resize seam; the note widget detaches and magnetically rejoins the reading widget. Both frames use procedural edge refraction on supported Chromium versions and CSS glass elsewhere. Light/dark and reduced-motion/transparency modes are supported. The refined reading surface has consistent spacing, visible contextual actions, and a compact composer that grows with text.
- **Own your data:** PDF bytes, reading position, annotation geometry, notes and OCR results live in the browser's local database. Import once; export backups or Markdown notes. No app account or cloud library.

| Floating inspector | Dark mode |
| --- | --- |
| ![Floating notes](docs/v0.11-detached.jpg) | ![Dark reading](docs/v0.11-dark.jpg) |

[Magnetic docking preview](docs/v0.11-snap.jpg) · [Bookshelf and reading progress](docs/v0.10-library.jpg) · [Stacked mobile widgets](docs/v0.11-mobile.jpg)

## Try it

Prerequisites: Node.js 22+ and npm. Clone the repository and run:

```sh
npm ci --ignore-scripts
npm run demo
```

Open **http://127.0.0.1:4177**. The built-in six-page sample PDF shows exactly how the paired pages and cross-page diagrams work. Demo explanations are explicitly labeled; the four interactive models (thread pool, B+ tree, TCP, cache consistency) compute their own steps locally.

To try live AI, install and authenticate the official [Codex CLI](https://developers.openai.com/codex/cli/), stop the demo, and run:

```sh
npm start
```

The app calls the local Codex CLI and uses your existing account/usage. It does not make the model offline. Live inference and native macOS/Safari rendering remain **unverified** in the development environment; demo success is not evidence that live inference works on your account.

## Privacy and implementation

- PDF.js renders locally; IndexedDB stores books and annotations. Keep the same localhost origin (including port). Back up before clearing browser site data.
- Explicit explain/search actions send only the selected context and bounded adjacent PDF text; only opt-in page attachments include the relevant page image. Search explicitly requests a keyword for Wikipedia and Stack Overflow public indexes, not unrestricted web search.
- Model-generated visualizations are validated, bounded declarative state diagrams. They do not execute model-provided JavaScript. Built-in deterministic demonstrations are intentionally simplified, not production-system simulations.
- The HTTP bridge is localhost-only with request-token and origin checks. The model is invoked in ephemeral read-only mode, but this prototype has not been independently security-audited. Do not expose it to the Internet or upload sensitive work documents. Third-party tools and providers have separate terms.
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
