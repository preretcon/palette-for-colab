# Palette for Colab

Customize Google Colab with 56 built-in themes, adjustable syntax colors and a theme editor. Pin a palette to a notebook or let Colab follow your device’s light and dark modes.

![The same Python code in Parchment and Iris, using Balanced syntax colors](docs/themes.svg)

## Install in Chrome or Edge

1. Clone this repository or use **Code → Download ZIP** and extract it to a permanent folder.
2. Open `chrome://extensions` in Chrome or `edge://extensions` in Edge. Enable **Developer mode**.
3. Select **Load unpacked** and choose the [extension](extension/) folder that contains `manifest.json`.
4. Refresh [Google Colab](https://colab.research.google.com/), open **Palette for Colab** and choose a theme.

The extension is ready to load directly from a checkout. If you have the smaller release ZIP, extract it and select the extracted directory itself.

**Updating an unpacked installation**

Save your notebook first. Copy the contents of the new extension folder over the files in the folder your browser already loads. Click **Reload** on Palette, then refresh Colab. Keeping the same installation lets Palette migrate existing favorites, imports and theme settings. Version 3.0.2 resets older notebook pins without explicit consent; you can opt in and pin your notebooks again.

## What you can change

| Control | What it does |
| --- | --- |
| Themes | Search and star themes, preview them on hover and optionally pin one to the current notebook after consenting to local notebook identifiers. |
| Editor | Choose Subtle, Balanced or Vivid syntax, a locally installed font and cell spacing. |
| Follow system | Set separate light and dark themes. Pinned notebooks keep their own colors. |
| Studio | Edit eight colors, check contrast and import or export Monaco theme JSON. |
| Outputs | Style supported tables, logs and progress widgets. Copy Python settings for future Matplotlib plots. |

Read the [usage guide](docs/usage.md) for shortcuts, custom themes and troubleshooting. Palette uses browser-local storage and has no analytics or remote fonts. See [privacy and site access](PRIVACY.md).

## Compatibility

This is an independent Manifest V3 extension for desktop Chromium browsers, with a minimum Chrome version of 111. Colab can change its editor classes or embedded output layout. Some syntax colors and third-party widgets may differ from the examples. The popup reports the backgrounds it could sample. Existing images and charts retain their colors.

## Development

Use Node.js 24 and Python 3.12. From the repository root, run

```sh
npm ci --ignore-scripts
npm run check
```

This rebuilds the extension, runs the test suite and places a runtime ZIP, checksum and interactive offline preview in `dist/`. Open `dist/Palette-Preview.html` in a browser to try the controls without a Colab account.

See [Contributing](CONTRIBUTING.md) for the source layout and release steps, [browser checks](docs/testing.md) for manual verification and the [changelog](CHANGELOG.md) for version history.

## Credits and license

Palette builds on [DannyCol/Colab-Themes](https://github.com/DannyCol/Colab-Themes). It includes the 53 original themes alongside Iris, Parchment and Deep Tide. The original copyright notice is preserved in the [MIT license](LICENSE). This project is independent of Google.
