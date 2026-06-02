# Contributing

CodeToVideo is split by responsibility so junior developers can find the right code quickly:

- `src/analyzers`: static project inspection.
- `src/browser`: Playwright scanning, exploration, screenshot, and recording logic.
- `src/core`: CLI-independent orchestration, config, shared types, and errors.
- `src/output`: artifact paths and report writers.
- `src/runners`: dependency installation, app startup, port waiting, and process cleanup.
- `src/safety`: path guards, redaction, and sandbox notes.
- `src/utils`: small filesystem, logger, shell, and time helpers.
- `tests/unit`: narrow regression tests.
- `tests/integration`: end-to-end-ish report tests over fixtures.
- `tests/fixtures`: sample projects used by tests and manual verification.
- `docs/reference`: public command/config/output docs.
- `docs/development`: internal architecture and verification docs.
- `docs/release`: release planning and checklist files.

## Development

```bash
npm ci
npx playwright install chromium
npm run build
npm test
npm run lint
```

During development:

```bash
npm run dev -- analyze ./tests/fixtures/static-html-basic
npm run dev -- ./tests/fixtures/vite-basic --video --markdown --no-install
```

## Expectations

- Keep analyzers, runners, browser automation, and output writers separate.
- Preserve local-first behavior. Do not upload source code.
- Add tests for user-facing behavior or document a clear manual test path.
- Redact secrets from logs and reports.
- Keep generated outputs, videos, `dist/`, and `node_modules/` out of source control.

Before opening release-impacting changes, run the checks in `docs/development/testing.md`.
