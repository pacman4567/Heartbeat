# Contributing to Heartbeat

You can report a problem in Persian or English. For a visual issue, include the view, structure, language, zoom level and time on the ECG. A screenshot at the same time and angle helps us compare the two versions. Leave personal and medical information out of examples.

## Local checks

Use Node.js 24 as specified in `.nvmrc`. Start in the repository root.

```sh
npm ci
npx playwright install chromium
npm run verify
```

On Linux, use `npx playwright install --with-deps chromium` when you need browser system libraries. To reuse an existing Chromium executable, set `CHROMIUM_PATH` to its absolute path.

| Command | Result |
| --- | --- |
| `npm run build` | One self-contained page at `dist/index.html` and `outputs/Heartbeat.html` |
| `npm run model` | Export and reopen `outputs/Heartbeat.glb`, then check the joined vessel walls |
| `npm run bundle` | Prepare the HTML, GLB, credits and checksums under `release/` |
| `npm run geometry` | Check triangle indices, vessel intersections, closed edges and sampled poses |
| `npm test` | After building, check documentation links, timing, browser interactions and accessibility |
| `npm run preview` | After building, save a browser screenshot in `test-results/preview.png` |
| `npm run format` | Format project JavaScript and configuration with Prettier |
| `npm run verify` | Check formatting, build the bundle and run all geometry and browser tests |

Tests write JSON to `test-results/`. Review those files before updating any historical reports in `docs/`. Keep generated builds, raw CT files and browser downloads out of commits.

## Where to make a change

- **Viewer and controls** live in [src/app.js](src/app.js), [src/index.html](src/index.html) and [materials/heartbeat.css](materials/heartbeat.css).
- **Rendering** starts in [src/model.js](src/model.js). [src/shells.js](src/shells.js) handles the joined surfaces and picking.
- **Cycle timing and traces** live in [src/calculate.js](src/calculate.js). Include the affected time interval with a change.
- **Terminology** lives in [translations/anatomy.json](translations/anatomy.json) and [translations/ui.js](translations/ui.js). Check Persian and English, including text direction and long labels.
- **Mesh preparation** has a [separate guide](docs/GEOMETRY.md). Cite the source when correcting anatomy and distinguish observed landmarks from teaching reconstructions.

## GitHub Actions

[Heartbeat checks](.github/workflows/checks.yml) runs on pushes to `main`, pull requests and manual runs. A successful build produces **Heartbeat-offline**. When available, **Heartbeat-reports** contains the JSON results.

### Optional GitHub Pages demo

To publish the viewer, a maintainer must first select **GitHub Actions** as the source in **Settings → Pages**. Open **Actions → Heartbeat checks → Run workflow**, select `main` and enable **Publish the verified viewer to GitHub Pages from main**. The deployment job runs only after verification succeeds. A normal push or pull request cannot enable it.

Only `dist/` goes to Pages. The downloadable model stays in the offline artifact. See [GitHub’s custom Pages workflow guide](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages).

## Credits

Preserve the [data and software notices](docs/CREDITS.md). Pac-Man has not selected an open-source license for the application code.
