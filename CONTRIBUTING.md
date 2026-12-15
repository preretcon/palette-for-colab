# Contributing to Palette

## Set up

Use Node.js 24, npm and Python 3.12 with the `python` command on your PATH. Run `npm ci --ignore-scripts` for the pinned development dependencies. The extension runs without npm or Python.

| Command | Result |
| --- | --- |
| `npm run build` | Regenerate the browser bundles, theme comparison and offline demo. |
| `npm test` | Rebuild and run the Node test suite. |
| `npm run test:plots` | Render one Matplotlib plot per theme and run the synthetic notebook locally. |
| `npm run package` | Rebuild and create a runtime ZIP and SHA-256 checksum in `dist/`. |
| `npm run check` | Run the standard build, test and package checks. |

The optional plot test needs `python -m pip install matplotlib pandas ipython` in your development environment. Install ipywidgets to include its widget path. The default checks do not require these packages.

## Where to make changes

- **source/themes.js** contains the original theme data. **source/catalog.cjs** compiles it, and **source/samples.cjs** produces the README color example.
- **source/content.js** and **source/styles.js** control the notebook renderer. Shared color, output and preference logic lives in **extension/palette.js**, **extension/outputs.js** and **extension/preferences.js**.
- **extension/** also holds the manifest, popup, frame scripts, icons and background worker. Keep this directory directly loadable by the browser. Review the allowlist in **package.py** when adding a runtime file.
- **demo/** provides the in-memory notebook example. **tests/** contains automated checks and a synthetic Colab notebook.

Commit regenerated **extension/catalog.js**, **extension/notebook.js**, **extension/notebook.css** and **docs/themes.svg** with their sources. The workflow checks for drift. Keep dependency folders, local logs, personal notebooks and archives out of commits.

## Pull requests and bug reports

Describe what changed and how you checked it. For rendering changes, use the [browser checklist](docs/testing.md). Include the browser version, Colab light or dark mode, chosen theme and a small reproduction. Remove private notebook links, personal identifiers and sensitive output from examples.

## Preparing a release

1. Update the version in the manifest and package.json. Run `npm install --package-lock-only --ignore-scripts` to refresh the lockfile. Update the changelog.
2. Run `npm run check`. Review the generated diff and exercise the extension in a browser. Include any limitations in the release notes.
3. Run **Test and package** manually in GitHub Actions or push a matching version tag such as `v3.0.0`. The workflow also runs checks for branch pushes and pull requests. Its repository permission is read-only.
4. For a manual run or version tag, download the workflow artifact and unpack the outer archive. Verify the inner extension ZIP against its checksum. Attach the inner ZIP, checksum and optional HTML preview to a release when ready. The workflow leaves publication to a maintainer.
