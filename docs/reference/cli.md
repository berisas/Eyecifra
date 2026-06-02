# CLI Reference

## Commands

```bash
codetovid <project-path> [options]
codetovid analyze <project-path> [options]
codetovid run <project-path> [options]
codetovid record <project-path> [options]
codetovid init <project-path> [options]
codetovid doctor [options]
```

- `analyze`: static analysis only. Writes reports and skips install, start, browser exploration, screenshots, and video.
- `run`: installs and starts the app when needed, then writes reports. Skips browser exploration and video.
- `record`: installs and starts the app when needed, explores with Playwright, takes screenshots, and records video when enabled.
- default: full analyze/run/record pipeline.
- `init`: writes a starter `codetovid.config.json`.
- `doctor`: checks Node, npm, Playwright Chromium, and optional ffmpeg.

## Install And Startup

```text
--yes                         Allow inferred dependency installation
--no-install                  Skip dependency installation
--start-command <command>     Manually provide start command
--install-command <command>   Manually provide install command
--port <number>               Expected local app port
--base-url <url>              Existing HTTP/HTTPS URL to explore
--timeout <seconds>           Global runtime timeout
```

If `--base-url` is provided in default or `record` mode, CodeToVideo uses the existing URL instead of installing dependencies or starting the app. In `run` mode, startup semantics remain explicit because the command is meant to exercise the local app run path.

## Browser And Reports

```text
--video / --no-video          Enable or disable Playwright video recording
--markdown / --no-markdown    Enable or disable FEATURES.md generation
--max-pages <number>          Maximum pages to visit
--max-actions <number>        Maximum browser actions
--headless / --headed         Browser mode
--browser-actions             Enable safe button clicking
--no-browser-actions          Disable button clicking
--form-filling                Enable safe demo form filling
--no-form-filling             Disable form filling
```

## Video Presentation

```text
--video-style <preset>        Built-in visual style preset
--auto-messages               Show generated overlay messages in videos
--no-auto-messages            Hide generated overlay messages
--message-position <value>    top, center, or bottom
--transition-effect <value>   none or fade
--transition-delay <ms>       Delay for transition messages
--section-delay <ms>          Delay after section/view messages
--interaction-delay <ms>      Delay after browser interactions
--click-highlight             Enable cursor/click pulse
--no-click-highlight          Disable cursor/click pulse
--click-zoom                  Zoom toward clicked controls
--no-click-zoom               Disable click zoom
--click-zoom-scale <number>   Zoom scale for clicked controls
--click-zoom-duration <ms>    Duration for clicked-control zoom
```

Supported video styles are `clean-product-demo`, `fast-launch-video`, `social-short`, `calm-walkthrough`, and `high-energy-demo`.

## Scripting And Output

```text
--dry-run                     Print planned commands and outputs without running
--json                        Print machine-readable JSON to stdout
--quiet                       Suppress normal log output
--config <path>               Config file path
--output-root <path>          Custom central output folder
--keep-runs <number>          Timestamped runs to keep per project; 0 keeps all
--debug                       Verbose logs
```

`--json` also enables quiet mode so stdout stays machine-readable.
