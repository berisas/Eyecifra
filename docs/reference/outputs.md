# Output Reference

CodeToVideo writes generated artifacts outside the analyzed project by default:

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

Set `--output-root` or `outputRoot` to use a different central folder.

## Artifacts

- `RUN_REPORT.json`: structured report with schema version, environment metadata, project analysis, runtime logs, browser actions, screenshots, videos, and output paths.
- `FEATURES.md`: human-readable report with table of contents, metadata, features, routes, components, forms, screenshots, videos, warnings, and reproduction information.
- `SITE_SUMMARY.md`: visible page text, headings, sections, links, buttons, fields, and editing cues. Written only after browser exploration.
- `VIDEO_PLAN.json`: generated plan used by the recorder for intro/outro text, prioritized pages, section callouts, and click target captions. Written only when a video plan exists.
- `screenshots/`: Playwright screenshots captured during exploration.
- `videos/raw/`: Playwright raw video files.
- `videos/final-demo.webm`: final demo path when video output is produced.
- `latest/`: refreshed copy of the latest run.

## Retention

By default, `keepRuns` is `1`, so CodeToVideo keeps the latest timestamped run plus the `latest` folder for each analyzed project. Use `--keep-runs 0` or `"keepRuns": 0` to keep all timestamped runs.

Generated outputs, videos, screenshots, and reports are ignored by source control through `.gitignore`.
