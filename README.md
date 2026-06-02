# CodeToVideo

CodeToVideo is a local-first CLI that analyzes a web app, optionally starts it, explores it with Playwright, records a browser walkthrough, and exports reports that explain what the app does.

The first public release is intentionally scoped to local use. CodeToVideo does not upload source code, does not provide hosted execution, and writes generated artifacts outside the analyzed project by default.

## Install

```bash
npm install -g codetovid
npx playwright install chromium
codetovid doctor
```

From a source checkout:

```bash
npm install
npx playwright install chromium
npm run build
npm link
codetovid doctor
```

## Quick Start

Analyze a project and write Markdown plus JSON reports:

```bash
codetovid analyze ./path/to/project --markdown
```

Record an app walkthrough:

```bash
codetovid record ./path/to/project --yes --video --markdown
```

Use an app that is already running:

```bash
codetovid record ./path/to/project --base-url http://localhost:3000 --video --markdown
```

Preview what CodeToVideo will do without installing, starting, or recording anything:

```bash
codetovid ./path/to/project --dry-run
```

Create a starter config:

```bash
codetovid init ./path/to/project
```

## CLI Modes

```bash
codetovid <project-path> [options]
codetovid analyze <project-path> [options]
codetovid run <project-path> [options]
codetovid record <project-path> [options]
codetovid init <project-path> [options]
codetovid doctor [options]
```

- `analyze`: static analysis and reports only.
- `run`: install/start the app and write reports, but skip browser exploration.
- `record`: install/start, explore pages, take screenshots, and record video when enabled.
- `init`: create `codetovid.config.json`.
- `doctor`: check Node, npm, Playwright Chromium, and optional ffmpeg.
- default: full analyze/run/record pipeline.

CodeToVideo skips inferred dependency installation unless `--yes` is passed. Explicit `--install-command` values are allowed, and `--no-install` always skips installation.

## Outputs

Generated files are stored outside the target project unless `--output-root` or `outputRoot` is set:

```text
<project-parent>/codetovidOutputs/<project-name-hash>/<timestamp>/
  FEATURES.md
  SITE_SUMMARY.md
  VIDEO_PLAN.json
  RUN_REPORT.json
  screenshots/
  videos/
    raw/
    final-demo.webm

<project-parent>/codetovidOutputs/<project-name-hash>/latest/
```

`RUN_REPORT.json` is the structured report. `FEATURES.md` is the human-readable report. `SITE_SUMMARY.md` and `VIDEO_PLAN.json` are written when browser exploration succeeds. `final-demo.webm` is written when video recording is enabled and Playwright produces video.

By default, CodeToVideo keeps one timestamped run plus `latest`. Set `--keep-runs 0` to keep all timestamped runs.

## Supported Detection

The first release detects Vite React, Next.js, Create React App, React, Express, static HTML, and unknown projects with partial static analysis. Detection includes confidence and evidence in the report.

## Safety

CodeToVideo rejects broad system paths such as drive roots, home directories, OS folders, and unsafe path escapes. It runs commands from the target project directory, redacts likely secrets before writing logs or reports, skips destructive browser actions, warns on non-local URLs, and cleans up child processes on completion, timeout, or failure.

Hosted execution is not part of this release. Running uploaded code for other users requires isolated disposable containers or VMs with strict resource limits.

## Documentation

- [Docs index](docs/README.md)
- [CLI reference](docs/reference/cli.md)
- [Configuration reference](docs/reference/configuration.md)
- [Output reference](docs/reference/outputs.md)
- [Download and usage copy](docs/guides/download-and-use.md)

## Development

```bash
npm run build
npm run lint
npm test
npm run dev -- analyze ./tests/fixtures/static-html-basic
```

For contribution expectations, read [CONTRIBUTING.md](CONTRIBUTING.md).
