# Testing in Colab

The automated suite uses a simulated DOM and browser APIs. It covers the theme catalog, contrast calculations, popup, storage migration, output filters, toolbar state, previews and recovery. The tests cannot measure browser paint times, scrolling flashes or live Colab compatibility.

## Browser checklist

1. Open a copy of [the sample notebook](../tests/Palette-Check.ipynb) in Colab. Use a CPU runtime and run all cells. Compare Parchment and Iris with both native Colab modes. Inspect the progress value of 67, the load report, colored error text, table and plot.
2. Keep zoom, viewport and native mode fixed. Warm up each configuration and make five comparable passes through the long cells with Palette off, version 2.3 and version 3.0. Use only one build at once. Check for flashes and compare frame times, long frames and style recalculation in browser performance traces.
3. Edit a cell, select several lines including comments, use completion and find, and scroll out and back. Check the caret after changing fonts. Toggle output styling and verify the table, widget value, plot and editor background.
4. Open two different notebooks. Before pinning, cancel the consent prompt and confirm global themes still work. Open it again, accept, pin one, change system appearance and preview an unsaved theme in the other. Close the popup. Rapidly choose two themes and switch Off, then reopen. Check that the selected theme is retained and power stays off. In Editor, disable notebook pins and delete all saved pins. Reopen both notebooks and verify that they follow the global theme and that pinning again requests consent.

## Optional comparisons

The example uses synthetic data. It requires pandas, Matplotlib and IPython. If ipywidgets is unavailable it displays an HTML progress bar instead. Run `npm run test:plots` to exercise the sample and render plots locally.

For a simulated comparison against 2.3, pass the old extension folder as the argument to `node tests/benchmark.mjs /path/to/old/extension`. Each run alternates 60 measured pairs after ten warmup pairs, with stubbed tab and storage APIs. The result covers popup script setup and simulated DOM construction. Keep browser measurements separate.

## Optional cursor regression test

From the repository root, install the browser test dependencies locally. This test defaults to Microsoft Edge. To use a different local Chromium build, set CHROMIUM_PATH to its executable. Set DPR to a device scale factor such as 1.25 or 1.5 to repeat the checks.

```sh
npm install --no-save --ignore-scripts --package-lock=false playwright-core@1.53.2 monaco-editor@0.52.2
node tests/cursor.browser.mjs
```

The test loads local Monaco with a deliberately narrow native font and the compiled extension controller and stylesheet. It simulates extension messages. It compares native and themed character positions at up to column 193 and checks the column after each mouse click. This includes late editor mounting, direct font switches while the theme stays enabled, nonzero letter spacing and restoring the default font. A live Colab test is still needed for browser extension injection and Colab-specific behavior.
