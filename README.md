<div align="center">

<img src="docs/assets/logo.png" alt="Palette for Colab logo" width="104">

# Palette for Colab

A more personal, readable workspace for Google Colab.

56 built-in themes · Live previews · Custom syntax colors · Theme Studio

**[Install from the Chrome Web Store](https://chromewebstore.google.com/detail/palette-for-colab/dcgjpebppgbakokodehjcdogpbhmobmk)**

[Features](#features) · [Screenshots](#screenshots) · [Installation](#installation) · [Privacy](#privacy) · [Development](#development)

</div>

[![Explore 56 built-in themes in Palette for Colab, with Monokai applied to a live notebook](docs/assets/03-theme-collection.png)](docs/assets/03-theme-collection.png)

Palette brings light and dark themes to Colab without changing notebook code. Choose a familiar favorite, fine-tune your editor, or design a palette of your own.

## Features

| Feature | What you can do |
| --- | --- |
| **56 themes** | Explore familiar palettes such as Nord, Dracula, GitHub and Monokai, alongside Iris, Parchment and Deep Tide. Search, filter and save favorites. |
| **Live preview** | Try themes in the active notebook before committing to a choice. |
| **Editor customization** | Adjust syntax intensity (Subtle, Balanced or Vivid), select a locally installed font and choose your cell spacing. |
| **Automatic light and dark mode** | Choose separate themes and follow your system appearance. |
| **Notebook-specific themes** | Optionally pin a palette to a recognized notebook, with explicit consent to a locally stored URL-derived identifier. |
| **Theme Studio** | Edit eight colors, preview readability and contrast, and import or export compatible Monaco theme JSON. |
| **Output styling** | Theme supported tables, logs and progress widgets. Copy Python settings for future Matplotlib plots. |

## Screenshots

The following screenshots show Palette in an actual Colab demo notebook.

### Light and dark themes

<table>
  <tr>
    <td width="50%" align="center"><a href="docs/assets/01-iris-dark-theme.png"><img src="docs/assets/01-iris-dark-theme.png" alt="Iris dark theme with purple, blue and green Python syntax highlighting"></a><br><strong>Iris</strong></td>
    <td width="50%" align="center"><a href="docs/assets/02-parchment-light-theme.png"><img src="docs/assets/02-parchment-light-theme.png" alt="Parchment light theme with warm cream backgrounds and muted Python syntax colors"></a><br><strong>Parchment</strong></td>
  </tr>
</table>

### Editor and output settings

[![Editor settings and a themed progress widget in the Espresso Libre palette](docs/assets/04-editor-and-output-settings.png)](docs/assets/04-editor-and-output-settings.png)

### Theme Studio

[![The Studio color editor, contrast preview and a themed data table using a custom Deep Tide palette](docs/assets/05-theme-studio.png)](docs/assets/05-theme-studio.png)

## Installation

### Chrome Web Store (recommended)

1. Open the [Palette for Colab store listing](https://chromewebstore.google.com/detail/palette-for-colab/dcgjpebppgbakokodehjcdogpbhmobmk).
2. Select **Add to Chrome** and confirm the installation.
3. Open or refresh a [Google Colab notebook](https://colab.research.google.com/).
4. Open Palette from your browser's Extensions menu, optionally pin it to the toolbar, and choose a theme.

### Manual installation in Chrome or Edge

1. Clone this repository or use **Code → Download ZIP** and extract it to a permanent folder.
2. Open `chrome://extensions` in Chrome or `edge://extensions` in Edge. Enable **Developer mode**.
3. Select **Load unpacked** and choose the [extension](extension/) folder that contains `manifest.json`.
4. Refresh Colab, open **Palette for Colab** and choose a theme.

The extension is ready to load directly from a checkout. If you have the smaller release ZIP, extract it and select the extracted directory itself.

<details>
<summary>Updating an unpacked installation</summary>

Save your notebook first. Copy the contents of the new extension folder over the files in the folder your browser already loads. Click **Reload** on Palette, then refresh Colab. Keeping the same installation lets Palette migrate existing favorites, imports and theme settings. Version 3.0.2 resets older notebook pins without explicit consent; you can opt in and pin your notebooks again.

</details>

Read the [usage guide](docs/usage.md) for editor settings, custom themes, notebook pins and troubleshooting.

## Privacy

Palette is open source and stores appearance preferences in your browser's local extension storage. It has no analytics, telemetry, remote fonts or runtime network requests.

Notebook-specific themes are optional and require explicit consent. If enabled, Palette uses a SHA-256 digest of a normalized notebook URL path as a local identifier. You can revoke permission and delete all saved pins in Editor. Palette does not collect notebook code, output text or general browsing history.

See the full [privacy policy and site access explanation](PRIVACY.md).

## Compatibility

This is an independent Manifest V3 extension for desktop Chromium browsers, with a minimum Chrome version of 111. Colab can change its editor classes or embedded output layout. Some syntax colors and third-party widgets may differ from the examples. The popup reports the backgrounds it could sample.

Existing images and charts retain their colors. **Copy Matplotlib** generates Python settings for future plots; Palette does not execute Python.

## Development

Use Node.js 24 and Python 3.12. From the repository root, run:

```sh
npm ci --ignore-scripts
npm run check
```

This rebuilds the extension, runs the test suite and places a runtime ZIP, checksum and interactive offline preview in `dist/`. Open `dist/Palette-Preview.html` in a browser to try the controls without a Colab account.

- [Contributing](CONTRIBUTING.md) — source layout and release steps
- [Browser checks](docs/testing.md) — manual verification
- [Changelog](CHANGELOG.md) — version history

## Feedback and contributions

Found a bug or have an idea for a theme? [Open a GitHub issue](https://github.com/preretcon/palette-for-colab/issues). For rendering issues, include your browser version, selected theme, editor settings and a screenshot if possible. Please remove private notebook URLs and sensitive content before posting.

If Palette is useful in your workflow, a GitHub star or an honest review on the [Chrome Web Store](https://chromewebstore.google.com/detail/palette-for-colab/dcgjpebppgbakokodehjcdogpbhmobmk) is appreciated.

## Credits and license

Palette builds on [DannyCol/Colab-Themes](https://github.com/DannyCol/Colab-Themes). It includes the 53 original themes alongside Iris, Parchment and Deep Tide. The original copyright notice is preserved in the [MIT license](LICENSE).

Palette for Colab is an independent project and is not affiliated with or endorsed by Google.
