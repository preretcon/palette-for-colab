# Changelog

## 3.0.3

- Update the Chrome Web Store display name to Palette – Custom Themes for Google Colab and clarify the short description.
- No changes to runtime behavior, permissions or data handling.

## 3.0.2

- Require affirmative consent before processing notebook URL paths for notebook-specific themes.
- Add an in-popup explanation of local notebook identifiers and a control to revoke consent and delete all pins.
- Skip background notebook path processing while no pins are saved; discard old pins without consent on upgrade while preserving global preferences.
- Clarify local data handling, sharing, storage and deletion in the privacy policy.
- Add regression tests for consent, migration, URL access, rejection and revocation.
- Emit a single explicit strict-mode directive at the start of the generated notebook wrapper.
- Format the notebook controller for readability and document why font widths are resolved in CSS.
- Test direct font changes and restoration of the native font without disabling the theme.

## 3.0.1

- Fixed horizontal cursor drift after a font change or when a cell loads after the theme. Each editor now keeps its original column width across font sizes.
- Monaco editors with nonzero letter spacing keep their original code font. Browsers without typed CSS custom properties keep native editor typography.
- Added a Chromium regression test for caret positions and mouse clicks on long lines.

## 3.0.0

### Added

- Studio with eight editable colors, contrast feedback, theme copies and JSON export.
- Optional live preview, notebook-specific themes and separate light and dark system preferences.
- Syntax intensity, editor fonts, cell spacing, output controls and token mapping profiles.
- Styles for supported dataframes, progress widgets and text outputs.

### Changed

- Theme switching updates CSS variables in place. The extension starts at document load and avoids repeated visits to nested elements during notebook updates.
- The theme catalog is prepared at build time. Search and favorites reuse existing theme rows.
- Text selection colors adapt to each palette. The popup reports which visible backgrounds were sampled.
- Versioned preferences migrate valid 2.x favorites, custom themes and selections.

### Fixed

- Rapid theme and power changes now save in order.
- A failed stylesheet removal leaves the style rules disabled and exposes a retry.
- Retry restores missing stylesheets. Offscreen editors no longer count as visible samples.

### Upgrade

Keep the existing extension folder and replace its contents with the runtime files. Reload the extension and refresh all open Colab tabs once. The browser permissions are unchanged from 2.3.
