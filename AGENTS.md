# Margin — contributor instructions

Read `docs/HANDOFF.md` before changing the product. The most recent approved requirements are the v0.3 requirements there. Preserve the v0.2 reader, two-page parity and document position. The current code is a **prototype**, not a finished native reader.

- Design research before implementation: study actual working applications, not marketing mockups or generic generated dashboards. Use project-specific design tokens and the visual acceptance criteria in HANDOFF. Do not install random GitHub skills, run remote scripts or change global config without an independent source/security review and authorization.
- Prioritize the integrated flow, not decorative UI: bookshelf → open/bookmark → select/highlight → optional explanation/search → editable anchored note → review → return to original source. Use privacy-preserving local storage. Do not send the whole book or host a private PDF in GitHub.
- Maintain true even-left/odd-right facing-page mode and alternate cover alignment. Preserve the visible spread and ensure cross-page diagrams align; support keyboard navigation and reduced motion.
- Before integrating the user's logged-in Codex, verify current official CLI/App Server docs and actual permissions. Do not inspect private auth tokens, session files, or company materials. Keep explicit demo/real mode labels; never fabricate tool calls, search sources or successful AI responses.
- Work in small reversible changes; test the actual entry point (`npm test`, `npm run demo` and a real browser flow). Use original/public non-sensitive PDF fixtures. Document what was verified and what was not. Inspect real screenshots and demonstrate the before/after interaction.
- Do not commit local libraries, PDF imports, credentials, user-generated notes, node_modules, logs, caches, or personal information. The repository is private initially. Do not publish or add a license without the owner's direction.
