# Configuration Reference

Create a starter config with:

```bash
codetovid init ./path/to/project
```

CodeToVideo looks for `codetovid.config.json` in the target project unless `--config` points somewhere else.

## Example

```json
{
  "installCommand": "npm install",
  "startCommand": "npm run dev",
  "baseUrl": "http://localhost:5173",
  "port": 5173,
  "maxPages": 20,
  "maxActions": 80,
  "headless": true,
  "recordVideo": true,
  "videoStyle": "clean-product-demo",
  "autoMessages": true,
  "messagePosition": "bottom",
  "transitionEffect": "fade",
  "transitionDelayMs": 900,
  "sectionDelayMs": 500,
  "interactionDelayMs": 100,
  "clickHighlight": true,
  "clickZoom": true,
  "clickZoomScale": 1.08,
  "clickZoomDurationMs": 650,
  "browserActions": true,
  "formFilling": true,
  "keepRuns": 1,
  "env": {
    "NODE_ENV": "development"
  },
  "demoCredentials": {
    "email": "demo@example.com",
    "username": "demo",
    "password": "password123"
  },
  "outputRoot": "C:\\path\\to\\codetovidOutputs",
  "excludePaths": ["node_modules", ".git", "dist", "build", ".next"]
}
```

## Behavior Options

- `installCommand`: exact install command to run. If omitted, CodeToVideo infers from the package manager and requires `--yes` before running common install commands.
- `startCommand`: exact command used to start the app.
- `baseUrl`: existing HTTP/HTTPS URL to explore.
- `port`: expected local app port.
- `maxPages`: maximum page URLs to visit.
- `maxActions`: maximum browser actions to perform.
- `headless`: browser mode.
- `recordVideo`: enable Playwright video capture.
- `browserActions`: enable safe button clicking.
- `formFilling`: enable safe demo form filling.
- `env`: environment variables passed to install/start commands.
- `demoCredentials`: safe demo values for forms. Secrets are redacted in reports.
- `excludePaths`: paths ignored by static analyzers.
- `outputRoot`: central artifact folder.
- `keepRuns`: timestamped runs to keep per project. `0` keeps all runs.

## Video Options

- `videoStyle`: `clean-product-demo`, `fast-launch-video`, `social-short`, `calm-walkthrough`, or `high-energy-demo`.
- `autoMessages`: show generated intro, route, section, action, and outro overlays.
- `messagePosition`: `top`, `center`, or `bottom`.
- `transitionEffect`: `fade` or `none`.
- `transitionDelayMs`: delay for generated transition messages.
- `sectionDelayMs`: delay after section/view messages.
- `interactionDelayMs`: delay after browser interactions.
- `clickHighlight`: show a pulse on clicked or filled controls.
- `clickZoom`: zoom toward clicked or filled controls.
- `clickZoomScale`: zoom scale.
- `clickZoomDurationMs`: zoom duration.

CLI flags override config values.
