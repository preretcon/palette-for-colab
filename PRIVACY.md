# Privacy policy — Palette for Colab

Last updated: December 20, 2026 (version 3.0.2)

Palette for Colab is an independent, open-source browser extension that customizes the appearance of Google Colab. This policy explains what the extension processes, why it is used, and how to manage it.

## Information processed on your device

- **Appearance preferences:** theme choices, favorites, editor settings, system-mode choices, and custom theme names and colors are stored in the browser's local extension storage so your choices persist.
- **Optional notebook pins:** notebook-specific themes are disabled until you explicitly select **Allow and pin** in the extension's disclosure dialog. With your permission, Palette processes the URL path of a recognized Colab notebook on your device to identify it. A saved pin stores a SHA-256 digest of the normalized path and a theme ID. The normalization excludes query strings, fragments, and the account prefix. The digest is a stable local identifier, not encryption or a guarantee of anonymity. Global themes do not require notebook pins.
- **Theme imports and exports:** importing reads the JSON file you select and saves its theme name and supported colors locally. Exporting writes a theme file through the browser. The **Copy Matplotlib** button copies generated Python settings to the clipboard when you request it; Palette does not execute Python.
- **Page appearance:** Palette looks at supported page elements and style properties to apply and verify colors. It does not collect notebook code, output text, credentials, or general browsing history.

## Use, sharing and security

The information is used only to provide and remember the appearance of Colab notebooks. Palette does not send its preference or notebook identifier data to the developer, Google, or any other external service. No user data is sold or shared with third parties, used for advertising, profiling, credit decisions, or analytics. The runtime has no telemetry, remote fonts, or network requests. Colors may be passed within the extension to eligible Colab output frames; those messages do not contain notebook identifiers, notebook content, or output text.

## Permissions and site access

- **Storage:** saves the preferences described above in the local browser profile.
- **Scripting:** applies or removes bundled stylesheets and initializes the bundled notebook script.
- **Colab site access:** applies styles to `https://colab.research.google.com/*`. The output-frame content script is limited by manifest filters to Colab output-frame URLs on `googleusercontent.com`, checks the exact HTTPS path and requires a Colab top-level origin. Browser site-access settings can independently block these scripts.

## Your choices, retention and deletion

Preferences are retained in the browser profile until you change or delete them or remove the extension. You can unpin the current notebook with **This notebook only**, or open **Editor → Disable notebook pins and delete all saved pins** to revoke permission and delete all stored notebook identifiers at once. After revocation, further notebook-path processing stops unless you explicitly allow pins again. Turning Palette off preserves preferences for later use. Deleting a custom theme removes that theme and its references. Uninstalling the extension clears its local extension storage through the browser.

On upgrade from versions earlier than 3.0.2, previously saved notebook pins without explicit consent are removed. General theme settings, favorites, and custom themes are preserved.

## Contact

For privacy questions or requests, please open an issue at [Palette for Colab on GitHub](https://github.com/preretcon/palette-for-colab/issues). Do not post private notebook URLs or personal information publicly.

Palette is independent of Google. This policy applies to the extension itself, not to Colab or your browser's separate data practices.
