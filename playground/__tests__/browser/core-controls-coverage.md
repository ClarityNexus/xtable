# Core Example Regression

## Commands

```sh
pnpm exec vitest run --config devkit/vitest/config.mjs playground/__tests__/unit/core-example-regression.test.js
pnpm exec playwright test --config devkit/playwright/config.mjs playground/__tests__/browser/core-controls.spec.mjs --project=chrome-desktop --workers=1 --output=/tmp/clarity-core-integrated
```

The browser suite creates independent Playwright pages. Chrome DevTools MCP returned 404; an isolated CDP page confirmed the live playground, then normal Playwright was used. Existing browser pages were not closed. Separate output paths avoid parallel suites deleting each other's traces.

## Inventory And Executed Coverage

Counts include conditional controls once, not each dropdown option or table cell. All ten source components were read in full. Assertions inspect live table data, DOM output, and actual component bindings; binding-only coverage is distinguished below.

| Example | Controls | Executed coverage | Remaining |
| --- | --: | --- | --- |
| columns | 26 | All 20 switches and six inputs/selects (incl. ellipsis suffixCount); fixed column cells, hidden columns, index, enumeration, spans, sort directions, AND/OR data filtering | Dynamic filter intentionally overrides AND/OR; each is tested separately. Readonly/ellipsis/custom callbacks partly binding assertions, not exhaustive edit/tooltip interactions |
| style | 29 | All 20 switches; row-level DOM attributes/header class; initially reached header decoration assertion | Nine field changes exist in test but were not reached in last executed run due to CSS precedence assertion, now corrected to inline style. Hover direction/effect not verified |
| virtual | 17 | Data 1000, extra 50 columns, Y/X/header switches, three row-height modes, column buffer/buffer/header height/update interval; real row DOM below source count | Two independent short runs confirm first scroll-to-row-25 action leaves actual body scrollTop at zero despite viewport 352px and content 45000px. Remaining two scroll buttons/infinite toggle/text/reset await repair/rerun. 5k to 1m sizes and 10/100/500 columns not run |
| tree | 11 | All controls passed: real expanded row count/collapse, strict selection, index, indent, default expansion, lazy API binding, unloaded check and cascade checked keys | Lazy individual node fetch and parent-child checkbox inheritance not exhaustively exercised |
| group | 6 | All controls passed; all four field choices; real records disappear on collapse and return on expansion | Manual group-header click not covered |
| selection | 22 | All switches/select modes and eight API buttons reached; 50/0/50/0/1 checked-key transitions; radio/row selection and expandable/sticky bindings. Integrated owner rerun confirms actual DOM highlight works | Original currentRowKey-prop assertion was incorrect for the imperative API and was replaced by DOM checks. Selectable modes are binding coverage, not each disabled checkbox; reserve across source replacement, manual details expansion not covered |
| sort | 14 | All controls reached; actual descending numeric data, clear sorting, category/model filtered cells, controlled sorts/filters, custom icons/popover, page behavior choices, remote binding. Integrated owner rerun confirms reset clears source | Original resetAll assertion misread its contract: reset clears source/selection/differences, not sorting configuration. Real popover placement, filtering from non-first page, Worker fallback not exercised |
| edit | 18 | Editable/trim/readonly; real name editor filled; validation/clear/diff/baseline/current-editing API buttons clicked; all drag/resize switches reached | Disabling resize leaves drag-column handle; assertion now targets product-name header only. Mode choices, allowed-width multiselect, actual mouse drags/resizes, validation failure and diff content await further coverage |
| display | 5 | All controls passed: real summary sum/average changes, both positions, rowspan and custom rendering output | Totals not checked against independently calculated values |
| slots | 7 | All seven controls passed: slot DOM visibility/removal and empty data | Header button, custom paging buttons not executed by this suite; paging addressed by shared/data owner |

## Fixes

- `state/use-table-virtual.js` and `virtual.vue`: buffer input previously changed throttle while actual virtual buffer remained hard-coded 200. Added independent `scrollBuffer` and verified 420, zero and disabled states without changing throttle.
- `state/use-table-derived.js`: flat multi-selection no longer drops the reserve-selection binding. The core interface documents reserve-selection as compatibility metadata; this fix does not introduce new core persistence semantics.
- `column.vue`: enabling the controlled rating column initializes an ascending order only when none exists; existing chosen order is retained.
- Three focused unit tests pass. Last complete browser execution before final locator corrections: 6 passed / 5 failed across 11 workflows. Passing workflows: both columns workflows, group, tree, display, slots. No claim of complete acceptance is made until integrated rerun.

## Limitations

Desktop Chromium was run by the core owner; the integrated owner subsequently ran desktop and narrow projects. Long-tail dropdown values, combinations, keyboard editing modes, drag gestures and large-data stress remain explicit gaps. Incorrect highlighter/reset expectations were corrected after inspecting API contracts and actual DOM. Virtual scroll-to-row remains a reproduced failure, not an inferred prop-only issue.
