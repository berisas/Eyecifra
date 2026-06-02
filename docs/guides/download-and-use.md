# Download and Use

Use this copy for the website download or getting-started section for the first public release.

## Requirements

- Node.js 20 or newer
- npm
- Playwright Chromium

## Install from npm

After the package is published:

```bash
npm install -g codetovid
npx playwright install chromium
codetovid doctor
```

Analyze a project:

```bash
codetovid analyze ./path/to/project --markdown
```

Record a demo video:

```bash
codetovid record ./path/to/project --yes --video --markdown
```

If the app is already running, provide the URL. CodeToVideo will skip dependency installation and startup in default or `record` mode:

```bash
codetovid record ./path/to/project --base-url http://localhost:3000 --video --markdown
```

Preview the run first:

```bash
codetovid ./path/to/project --dry-run
```

## Install from source

From a local checkout or downloaded source archive:

```bash
cd codetovid
npm install
npx playwright install chromium
npm run build
npm link
codetovid doctor
```

## Common Commands

```bash
codetovid analyze ./path/to/project --markdown
codetovid record ./path/to/project --video --markdown
codetovid init ./path/to/project
codetovid doctor
```

By default, CodeToVideo will not run an inferred dependency install command. Pass `--yes` when you want it to install dependencies for the target project, or pass `--no-install` if dependencies are already installed.

## Output

CodeToVideo writes generated files outside the analyzed project by default:

```text
<project-parent>/codetovidOutputs/<project-name-hash>/latest/
```

The main outputs are `FEATURES.md`, `SITE_SUMMARY.md`, `RUN_REPORT.json`, screenshots, and `final-demo.webm` when video recording is enabled.

CodeToVideo keeps one timestamped run plus `latest` by default. Use `--keep-runs 0` to keep all timestamped runs.
