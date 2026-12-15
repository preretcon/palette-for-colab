# Privacy and site access

The permissions remain storage and scripting with host access to colab.research.google.com. The static frame script filters googleusercontent.com for Colab outputframe.html hosts, checks the exact HTTPS path and requires a Colab top-level origin. Browser site-access settings can block that script independently. The top document sends output colors to eligible frames. The optional frame check returns a background match result.

Preferences stay in browser-local extension storage. A notebook pin uses a SHA-256 digest of the normalized path. The path excludes query strings, fragments and the account prefix. A digest is a stable local identifier. Hashing does not encrypt the path. Unpin to remove the entry. No remote fonts, analytics or network requests are part of the extension runtime. Styling does not read code or output text.

## User actions

Importing a theme reads the JSON file you choose. Exporting writes a theme file through the browser. Copy Matplotlib writes a Python snippet to the clipboard when you request it. Live previews are temporary. Theme choices, favorites, imports, notebook pins and editor preferences persist in this browser profile.

Remove a custom theme with the × button, or clear a notebook pin by turning off **This notebook only**. Turning Palette off preserves preferences for later use.
