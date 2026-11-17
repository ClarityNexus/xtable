# Plugin Control Regression

2026-10-31. Existing browser run: 12 tests passed on chrome-desktop, complete output in `/tmp/xtable-plugins-existing.log`. New `plugin-controls.spec.mjs` format/range cases passed in the coordinator integration run; find passed independently (2.8s); Worker matrix passed independently (14.6s, full log `/tmp/xtable-plugin-worker-isolated.log`). All four new desktop cases have passed, but not yet as one complete suite. Playground unit integration passed 14 files / 98 tests, including plugin example tests.

## Control Inventory

| Example | Controls | Operations and real assertions | Test |
| --- | --- | --- | --- |
| master-detail | Enable switch; cache strategy (memory/none); height; expand all; collapse all; clear cache; refresh current; row click; expand icon | 50 independent panels, order IDs, asynchronous loading, unchanged cached contents, changed refreshed contents, empty cache panel, 400px height, rebuilt state, disabled actions, collapsed-refresh error | `packages/plugin-master-detail/__tests__/browser/master-detail-user.spec.mjs` (2 passed) |
| export | Original-data switch; CSV name/download; XLSX name/sheet/worker/download; import worker/file chooser; print title/print; context export/import | CSV BOM, 51 rows, actual model/name, filtered vs original source, filename, XLSX sheet XML and values, import restores changed data, reset file input, print title and 50 real rows, frame cleanup | `packages/plugin-export/__tests__/browser/export-user.spec.mjs` (5 passed); new Worker 3 export x 3 import matrix in `plugin-controls.spec.mjs` (pending) |
| find | Open find/open replace/close; previous/next; query/replacement inputs; bar previous/next/replace/all/close; selection scope | Raw-value matching, whitespace/case, zero hits, wrap, Enter/Shift+Enter/F3/Shift+F3/Escape, literal replacement, other columns unchanged, real two-row selection, scope toggle, Ctrl+Enter | `packages/plugin-find/__tests__/browser/find-user.spec.mjs` (3 passed; 2 use native host, 1 uses real example); new exact example buttons and replace buttons in `plugin-controls.spec.mjs` (pending) |
| format | Target (4); color-scale switch/scheme (5); data-bar switch/color (4); icon switch/type (4); low-value/bar presets; apply; clear | Draft does not change cell styles until applied, backgrounds, real bars and fill colors, icons, target migration removes other-column decorations, presets, complete clear | `playground/__tests__/unit/plugin-examples.test.js` exists; new `plugin-controls.spec.mjs` (pending) |
| range | Enable/stats/fill/header switches; copy/paste/down/right/clear/get stats; mouse drag | Actual selection box, native clipboard TSV and header, pasted cell values, down/right fill values, clear raw values, stats sum, disabled fill and handle, enable reset | New `plugin-controls.spec.mjs` (pending); new rejection/truncation/stats invalidation unit case in `range-example.test.js` (pending) |
| sparkline | Display; variant (7); target (2); height; fixed domain/min/max; aria-label; markers/marker color; width; area opacity; color; positive/negative color; reference/value | SVG shapes and geometry, index gaps, invalid placeholder, single point, raw JSON reset, domain geometry, CSS colors/width/opacity, accessible label, markers/reference removal, target migration | `packages/plugin-sparkline/__tests__/browser/sparkline-user.spec.mjs` (2 passed) |

## Fixes

- `range.vue`: use `pasteToSelectionResult` so rejected writes no longer report success; report truncation explicitly.
- `range.vue`: invalidate displayed statistics after successful paste, fill or clear instead of leaving pre-write values visible.

## Remaining Limits

- Reopening the export Worker selector after import controls could leave two identical popup options or hide the clicked option during animation. The regression matrix isolates each export mode on a fresh page; uninterrupted cross-panel repeated popup interaction remains a UI-adapter investigation, not a confirmed export-plugin defect.

- No completed narrow/mobile run in this member's output.
- MCP connection returns 404; CDP fallback connects, but terminal output capture for inline scripts was unreliable. Successful results above come from independent Playwright Chrome.
- OS save-picker cancellation and physical print completion are not automated. Tests exercise supported anchor-download fallback and intercept only the print call, while inspecting real generated print content.
- Native clipboard permission-denied path is not browser-tested here. Unit coverage for rejected/truncated paste is separate from native clipboard success.
- Remote pagination, invalid/compressed external XLSX files, Worker auto-threshold-sized files, arbitrary permissions/readonly policies, chart context menu, fill-handle extension and every keyboard range shortcut are outside the new panel-control matrix; package-level range tests cover some independently.
- Existing master-detail refresh comparison uses generated random amounts; it verifies changed actual detail content but is not a deterministic server fixture.

## Repeat

```sh
pnpm exec playwright test --config devkit/playwright/config.mjs --project=chrome-desktop --workers=1 playground/__tests__/browser/plugin-controls.spec.mjs packages/plugin-master-detail/__tests__/browser/master-detail-user.spec.mjs packages/plugin-export/__tests__/browser/export-user.spec.mjs packages/plugin-sparkline/__tests__/browser/sparkline-user.spec.mjs packages/plugin-find/__tests__/browser/find-user.spec.mjs
pnpm exec vitest run --config devkit/vitest/config.mjs playground/__tests__/unit/range-example.test.js playground/__tests__/unit/plugin-examples.test.js playground/__tests__/unit/export-example.test.js
```
