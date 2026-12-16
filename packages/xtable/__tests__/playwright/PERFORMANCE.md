# Virtual Scroll Baseline

Run this suite in isolation, without concurrent builds or other browser suites:

```sh
pnpm exec playwright test --config devkit/playwright/config.mjs --project=chrome-desktop-performance --workers=1
```

The suite covers 50,000 rows, 200 columns, and variable-height content. Each scenario has one excluded warmup and three measured mount/scroll/unmount cycles. JSON reports are written into the per-test output directories under `playwright-report/`, attached to Playwright results, and printed to stdout. A later test invocation replaces the output directory. The report records browser version, platform, viewport, and sampling conditions. Keep these identical when comparing revisions.

## Production Entry

Build the packages first, then the isolated consumer fixture. Run each command after the preceding command completes; do not build during measurements.

```sh
pnpm build
pnpm exec vite build --config devkit/playwright/performance.config.mjs
CLARITY_PERFORMANCE_ENTRY=production pnpm exec playwright test --config devkit/playwright/config.mjs --project=chrome-desktop-performance --workers=1
```

The fixture imports the built ESM entries and CSS of xtable and shared, bundles Vue and dependencies in production mode, and serves static artifacts through Playwright routes on the existing test origin. It does not use site source aliases or Vite development module transforms. Source/module requests during initial loading are rejected by an assertion. Artifacts live in ignored `site/dist/performance/`; rebuild them after runtime changes. Reports mark the selected entry explicitly. The source entry remains the default for debugging.

## Three-Engine Fixtures

After installing workspace dependencies and building the production fixture, run:

```sh
CLARITY_PERFORMANCE_ENTRY=production CLARITY_PERFORMANCE_COMPARE=1 pnpm exec playwright test --config devkit/playwright/config.mjs --project=chrome-desktop-performance --workers=1
```

This runs nine tests: tall (50,000 × 20), wide (10,000 × 200), and dynamic (10,000 × 20) for each engine. Benchmark-only dependencies are pinned in the private devkit package: `@tanstack/vue-virtual@3.13.51` and `ag-grid-community@36.2.0`. Each engine is dynamically imported before measurement, so other engines' implementation chunks are not eagerly loaded into its page.

- Fixed-height comparison fixtures use unpinned columns, 120px widths, 45px rows, identical data, and 480px host heights. Actual body viewport heights differ with headers and scrollbars. The standalone xtable baseline retains its fixed edge columns.
- TanStack is a minimal two-axis Vue div renderer, not a complete table. AG Grid uses the vanilla Community client-side row model, without enterprise modules, sorting, resizing, or row animation. xtable uses the built table component without plugins, and disables column resizing in this fixture. Feature and DOM costs are not equivalent.
- Overscan semantics differ: xtable defaults to 100px vertical buffer and two columns (fixtures may pin the same); TanStack uses five rows and two columns; AG Grid uses `rowBuffer: 5` and its default horizontal policy. These are configurations, not a claim of equal rendered work.
- Dynamic fixtures are diagnostic, not an apples-to-apples ranking. xtable measures content with initially unknown heights; in comparison mode every column maintains that content height during horizontal scrolling. TanStack receives known per-index estimates. AG Grid receives a per-index height callback and may resolve heights lazily. Total scroll heights and measurement workloads differ.
- The sweep uses each engine's current scroll extent, not equal logical row destinations. After timing ends, a bounded bottom-convergence check confirms actual last-row text and last-column headers. `endpointIterations` records two-RAF check iterations, excluded from RAF and long-task samples. Heap samples include this check.

AG Grid DOM selectors are specific to the pinned 36.2.0 structure; update and verify them when upgrading. A successful build currently emits a large AG Grid chunk warning and an existing built-xtable data-URL Worker warning. This scroll suite does not verify sorting Workers or bundle loading performance.

### Observed Sample

2026-11-03, Chrome 156.0.8078.74, macOS arm64, 1440 × 900 viewport, production comparison fixtures, one warmup and three samples per scenario, single worker. Values below are sample ranges, not confidence intervals or a feature-equivalent ranking.

| Fixture | xtable Mount (ms) | TanStack Mount (ms) | AG Grid Mount (ms) |
| ------- | ----------------- | ------------------- | ------------------ |
| Tall    | 44.7–51.3         | 14.6–15.8           | 33.7–36.0          |
| Wide    | 29.2–34.3         | 16.6–27.2           | 21.9–27.2          |

All three engines had RAF p95 intervals of approximately 16.7–16.8ms in these fixed-height samples; no long tasks were recorded in this comparison run. xtable had more descendant DOM nodes at checkpoints (tall: 1083–1166; wide: 1166–1219) than these TanStack (242–376; 242–398) and AG Grid (558–730; 558–768) fixtures. Mount and DOM overhead remain profiling targets; this does not demonstrate table-only CPU cost or native scrolling FPS. Dynamic results are intentionally excluded from this table because their size-resolution workloads differ.

### Cell Fast-Path Check

A subsequent same-environment xtable run removed the undecorated cell Fragment and short-circuited empty cell-style resolution. Tall mount samples were 42.2–49.4ms, wide samples 29.9–35.9ms, and RAF p95 remained approximately 16.7–16.8ms. These ranges overlap the preceding baseline; no timing improvement is established. Element counts were unchanged because Fragment anchors are not elements. This change reduces rendering bookkeeping, not the element hierarchy. Reports from this check are under `playwright-report/cell-fast-path/` until that output is replaced.

## Mount CPU Profiles

After building the packages and production fixture, run this opt-in diagnostic separately from timing measurements:

```sh
CLARITY_MOUNT_PROFILE=1 CLARITY_PERFORMANCE_ENTRY=production pnpm exec playwright test --config devkit/playwright/config.mjs packages/xtable/__tests__/playwright/performance-mount-profile.spec.mjs --project=chrome-desktop-performance --workers=1 --output=playwright-report/mount-profile-production
```

Remove `CLARITY_PERFORMANCE_ENTRY=production` to inspect development source instead. Each tall/wide scenario excludes one warmup and saves three raw `.cpuprofile` files and JSON summaries as attachments. Import raw files into Chrome DevTools Performance. Data generation and module imports occur before profiling; unmount and assertions occur after it stops. Sampling runs through mount, Vue flush and two RAF callbacks at a requested 100us interval.

Summaries retain `nodeId` and generated code coordinates. Production frames also include `original` consumer-map coordinates and, for workspace ESM entries, `source` package-map coordinates. Rebuild both packages and fixture before profiling, and archive their sourcemaps with reports before rebuilding again. The same function can appear in several call-tree nodes; summaries do not aggregate those nodes by function name.

CPU sampling includes CDP boundaries, idle, GC and unattributed `(program)` samples. Profiling adds overhead; neither self nor inclusive sample times are exact function timings. Inclusive times overlap and cannot be added. This is not a tracing capture and does not isolate layout or paint. Verify any proposed optimization with a separate unprofiled baseline and correctness tests.

### Root Metadata Check

Production profiles identified default root-level metadata creation during `initRowData`. `setRowLevel(row, 0)` now avoids allocating a new sidecar, but still resets existing child levels and preserves identity/edit metadata. This does not cache `rowKey` or selection callback results, change per-row `treeIndex` reads, or alter DOM structure.

A subsequent unprofiled run in the same environment recorded tall mount samples of 28.8, 51.2 and 32.5ms, and wide samples of 30.4, 31.3 and 27.1ms. RAF p95 stayed approximately 16.7-16.8ms, with no recorded long tasks in these fixed-height xtable samples. Ranges still overlap earlier runs, so a stable end-to-end speedup is not established. Reports live under `playwright-report/row-meta-fast-path/`; chained CPU diagnostics live under `playwright-report/mount-profile-row-meta/` until replaced.

### Deferred Prop Alias Check

The merged-props getter now resolves kebab-case aliases only when needed for attribute lookup or Boolean conversion. It does not cache values or definition types: value getters still run before Boolean type reads, explicit raw `undefined` retains precedence, and default factories still execute per read. Tall profiles recorded 3.57-4.99ms self samples for the getter node in the initialization chain, versus the preceding 4.96-6.02ms range. These are noisy call-tree samples, not exact timings or proof of an overall speedup.

The subsequent isolated, same-environment unprofiled xtable run selected exactly three scenarios. Tall mount samples were 47.9, 43.9 and 47.5ms; wide samples were 29.4, 30.5 and 28.0ms; dynamic samples were 26.9, 24.9 and 20.2ms. Fixed-height RAF p95 remained 16.7-16.8ms. Dynamic RAF p95 was 16.7, 16.8 and 33.3ms, with a maximum interval of 33.4ms; this outlier is not evidence of native dropped frames or a confirmed regression. No long tasks were recorded. Last-row and last-column convergence passed in every sample; fixed-height DOM counts were unchanged. Timing ranges overlap earlier checks, so a stable end-to-end improvement remains unconfirmed.

Reports live under `playwright-report/mount-profile-props-lazy-alias/` and `playwright-report/props-lazy-alias-baseline/`. The full unit suite passed 2839 tests, and desktop/narrow measurement, span and range suites passed 40 tests under `playwright-report/props-lazy-alias-correctness/`.

### Lazy Root Selection Check

Plain flat indexes without a selection callback now defer `selectableRootSet` allocation and insertion until the first read. Construction still captures every normalized row key once and counts rows, including duplicate keys. The lazy set uses those captured keys rather than rereading business getters. Tree and callback paths remain unchanged; incremental writes materialize the set before updating it and retain its reference.

Same-environment tall profiles recorded 7.70, 6.97 and 7.25ms self samples for the row-index node, versus 8.40, 8.08 and 8.67ms in the preceding deferred-alias run. Production inlining may attribute the flat helper to this node; these call-tree samples are not exact function timings. The subsequent isolated unprofiled run recorded tall mount samples of 29.2, 31.4 and 26.0ms, wide samples of 30.9, 29.2 and 26.7ms, and dynamic samples of 16.4, 27.0 and 26.5ms. Tall samples were lower than the immediately preceding run, but earlier checks already included similar values and this is not a controlled repeated A/B result. A stable speedup is not established.

All scenarios passed last-row and last-column convergence. RAF p95 stayed approximately 16.7-16.8ms with no recorded long tasks, and checkpoint DOM counts were unchanged. The full workspace passed 2842 unit tests; desktop/narrow measurement, span and range suites passed 40 tests. Reports live under `playwright-report/mount-profile-lazy-selection/`, `playwright-report/lazy-selection-baseline/` and `playwright-report/lazy-selection-correctness/`.

### Root Selection ABBA Check

To test the lazy-set result without reverting runtime or user changes, the fixture builder supports `CLARITY_PERFORMANCE_SELECTION=eager`. It restores eager Set allocation and per-row insertion only in a separate consumer build at `site/dist/performance-eager/`. The transform uses checked anchors in built ESM and fails when they no longer match; update these anchors after package output changes. It is a timing control, not a historical revision or a byte-identical pre-change build. It has no sourcemaps and is rejected by the CPU profile suite. The normal fixture remains unchanged.

Build the normal fixture and control before measuring, then run the baseline four times sequentially in eager/lazy/lazy/eager order. Use `CLARITY_PERFORMANCE_ENTRY=production CLARITY_PERFORMANCE_COMPARE=1`, a single worker, `--grep 'baseline: xtable:tall'` and a distinct `--output` per block. Set `CLARITY_PERFORMANCE_SELECTION=eager` only for eager blocks and the control build:

```sh
CLARITY_PERFORMANCE_SELECTION=eager pnpm exec vite build --config devkit/playwright/performance.config.mjs
```

2026-11-03, same Chrome/macOS/viewport as above, no concurrent builds or tests during measurement. Each block launched a new browser, excluded one warmup and measured three mount/scroll/unmount cycles. Reports label `environment.rootSelection` explicitly.

| Block | Root Set | Mount Samples (ms) | Report Directory                     |
| ----- | -------- | ------------------ | ------------------------------------ |
| A1    | Eager    | 50.0, 52.0, 53.9   | `playwright-report/selection-ab-a1/` |
| B1    | Lazy     | 31.4, 31.5, 26.6   | `playwright-report/selection-ab-b1/` |
| B2    | Lazy     | 35.2, 45.1, 32.1   | `playwright-report/selection-ab-b2/` |
| A2    | Eager    | 28.8, 45.8, 26.4   | `playwright-report/selection-ab-a2/` |

Pooled sample medians were 47.9ms eager and 31.8ms lazy, but eager blocks shifted sharply and pooled ranges overlap (26.4-53.9ms eager, 26.6-45.1ms lazy). Samples within a block are not independent browser runs. This small ABBA check does not confirm a stable causal speedup or justify a percentage improvement claim. All four tests passed convergence and DOM bounds, with unchanged DOM counts, approximately 16.7-16.8ms RAF p95 and no recorded long tasks. Further work should separate synchronous mount CPU from RAF scheduling variance before drawing timing conclusions.

### Mount Phase Check

Schema 3 adds `mountPhasesMs` with adjacent wall-clock boundaries after the synchronous mount call, `nextTick`, and each of two RAF continuations. Tests assert finite nonnegative durations and that their sum equals `mountMs`. No DOM measurement was added inside these phases. These are elapsed intervals, not pure CPU, layout or paint measurements; each RAF interval includes scheduling and any intervening work. `rootSelection` is only applicable to xtable reports.

An isolated same-environment eager/lazy/lazy/eager tall run produced the following ranges, three samples per block:

| Block | Sync (ms) | Vue Flush (ms) | First RAF (ms) | Second RAF (ms) | Total (ms) |
| --- | --- | --- | --- | --- | --- |
| A1 Eager | 19.9-22.4 | 4.0-5.3 | 1.6-11.3 | 1.4-16.7 | 26.9-54.2 |
| B1 Lazy | 19.5-20.8 | 3.8-5.1 | 4.9-8.3 | 14.1-17.0 | 44.2-50.3 |
| B2 Lazy | 19.6-20.6 | 4.0-4.8 | 1.6-1.8 | 1.6-6.0 | 26.8-32.9 |
| A2 Eager | 20.2-22.9 | 4.2-5.1 | 1.6-1.8 | 5.2-12.0 | 31.2-40.2 |

For example, A1's 54.2ms sample contained 21.9ms synchronous mount, 4.3ms Vue flush, and 28.0ms across the two RAF intervals. Its 26.9ms sample contained 19.9ms synchronous mount, 4.0ms flush, and 3.0ms across RAF intervals. Large total-time swings mainly occurred after the flush in these samples. The synchronous ranges still overlap, so the lazy-set timing gain is not confirmed; use phase timings alongside profiling rather than assigning total RAF-inclusive changes to CPU optimization. Reports are under `playwright-report/selection-phases-{a1,b1,b2,a2}/`.

The nine-fixture phase-accounting check passed eight tests; xtable wide was interrupted by an unexpected navigation that destroyed the evaluation context. Its cause was not established. The failed run is retained under `playwright-report/mount-phases-all-engines/`, and its incomplete wide measurements are excluded. A separate wide recheck passed under `playwright-report/mount-phases-wide-recheck/`, with synchronous samples of 19.3, 18.5 and 17.5ms, Vue flush of 6.5, 5.7 and 5.4ms, and totals of 29.0, 27.2 and 26.0ms. No production runtime changed in this phase-instrumentation check.

### Conditional Width Measurement Check

Column-width measurement now skips `clientWidth` when neither fit nor finite positive flex needs the container width. The body-ref watcher, ResizeObserver and update hook remain active. A separate synchronous watcher remeasures when the requirement changes, preserving immediate fit toggles and reactive flex changes; disabling the requirement clears the unused container width.

The production CPU profile suite passed both tall and wide scenarios, with three profiles each, under `playwright-report/mount-profile-width-gate/`. No frame named `measure` was mapped in these summaries; column-width setup and computed-width frames remain. Absence of a sampled frame does not imply zero cost or isolate layout savings. Tall row-index self samples were 6.860, 6.929 and 7.461ms; wide samples were 0.916, 0.967 and 0.980ms. These are individual call-tree nodes, not aggregated function timings.

The subsequent isolated production comparison-mode xtable baseline passed exactly three scenarios in the same Chrome/macOS/viewport environment, with one warmup and three measured cycles each:

| Fixture | Sync Samples (ms) | Vue Flush Samples (ms) | First RAF Samples (ms) | Second RAF Samples (ms) | Total Samples (ms) |
| --- | --- | --- | --- | --- | --- |
| Tall | 21.9, 20.4, 20.9 | 1.1, 0.8, 0.9 | 4.3, 14.8, 3.2 | 3.7, 16.5, 6.8 | 31.0, 52.5, 31.8 |
| Wide | 17.9, 16.9, 20.5 | 2.1, 1.9, 2.4 | 5.0, 3.7, 3.8 | 3.0, 2.5, 3.0 | 28.0, 25.0, 29.7 |
| Dynamic | 7.2, 6.6, 7.0 | 0.9, 0.8, 0.9 | 4.1, 3.2, 3.2 | 17.3, 9.8, 7.7 | 29.5, 20.4, 18.8 |

Vue-flush samples were lower than the preceding phase check, but this was not a controlled repeated A/B run. Synchronous and total ranges overlap earlier checks, and RAF scheduling still dominates some totals; a stable end-to-end speedup is not established. All samples passed last-row/last-column convergence, with unchanged checkpoint DOM counts, approximately 16.7-16.8ms RAF p95 and no recorded long tasks. Reports live under `playwright-report/width-gate-baseline/`. The previous eager control predates this width change and must be rebuilt before any further eager/lazy comparison.

Targeted width tests passed 23 tests, including a new regression for skipped DOM reads, fit toggles, in-place flex changes and same-element resize. The full workspace passed 215 files / 2843 unit tests; shared, xtable and the normal production consumer fixture built successfully. Desktop/narrow measurement, span and range browser suites passed 40 tests under `playwright-report/width-gate-correctness/`. These browser checks do not constitute an exhaustive fit/column-resize UI or sorting-Worker acceptance run; recent memory suites were not rerun.

### Init Row Data Tree Index Cache Check

`initRowData` now destructures `treeIndex` from props alongside `rowKey`, avoiding per-row reactive proxy reads of `props.treeIndex` inside the map callback. `childrenKey.value` remains read as before; tree recursion semantics, `getRowId` call order, and `setRowLevel`/`setRowTreeIndex` behavior are unchanged.

The tall CPU profile suite (under `playwright-report/mount-profile-width-gate/`) showed `initRowData` map callback self samples of approximately 2.0-2.2ms and inclusive samples of 7.3-8.5ms, with every row reading `props.treeIndex`. This cache targets that hot-path reactive access; it does not alter merged-prop aliasing, selection root-set laziness, or column-width gating.

An isolated same-environment unprofiled production comparison-mode xtable baseline passed exactly three scenarios after this change:

| Fixture | Sync Samples (ms) | Vue Flush Samples (ms) | First RAF Samples (ms) | Second RAF Samples (ms) | Total Samples (ms) |
| --- | --- | --- | --- | --- | --- |
| Tall | 18.5, 21.3, 18.4 | 3.2, 2.7, 3.1 | 5.5, 7.4, 7.5 | 4.5, 7.1, 5.3 | 31.7, 38.5, 34.3 |
| Wide | 35.9, 23.2, 29.0 | 5.9, 5.6, 3.1 | 5.4, 5.7, 7.4 | 4.9, 3.7, 12.5 | 52.1, 38.2, 52.0 |
| Dynamic | 7.6, 6.2, 6.7 | 1.8, 1.1, 1.1 | 6.8, 4.8, 3.7 | 15.3, 16.6, 10.1 | 31.5, 28.7, 21.6 |

Sync and total ranges overlap the preceding width-gate baseline; RAF scheduling variance still dominates some totals. A stable end-to-end speedup is not established. All samples passed last-row/last-column convergence, with unchanged checkpoint DOM counts, approximately 16.7-16.8ms RAF p95 and no recorded long tasks. Reports live under `playwright-report/init-row-cache-baseline/`. The previous eager control predates both the width-gate and init-row-cache changes and must be rebuilt before any further eager/lazy comparison.

The full workspace passed 215 files / 2843 unit tests after this change; shared, xtable and the normal production consumer fixture built successfully. Desktop/narrow measurement, span and range browser suites passed 40 tests under `playwright-report/init-row-cache-correctness/`. These browser checks do not constitute an exhaustive tree-data, editing or plugin interaction acceptance run; recent memory suites were not rerun.

## Metrics

- `mountMs`: synchronous mount through Vue flush and two RAF callbacks; excludes module imports and dataset creation. It is not a paint timing or LCP metric.
- `mountPhasesMs`: schema 3 wall-clock breakdown (`sync`, `vueFlush`, `firstRaf`, `secondRaf`), whose sum equals `mountMs`; not pure CPU timings or proof of completion of all asynchronous engine work.
- `frameIntervalMs`: RAF interval median, p95 and maximum during scripted two-axis offset sweeps. These are not compositor dropped-frame counts or native wheel/touch FPS.
- `longTasks`: browser long tasks during mount and scroll combined. Includes sampling overhead; does not isolate table-only work.
- `dom`: row, header, cell and descendant counts at four checkpoints across the two sweeps.
- `heapBefore`, `heapMounted`, `heapUnmounted`: CDP JS heap samples without forced GC. These are noisy usage samples, not proof of retained memory or leaks.

## Limits

Both development source and production bundle entries are supported; do not mix their measurements. The optional three-engine fixtures do not establish feature-equivalent rankings, impose hardware-dependent timing thresholds, or exercise real iOS inertia. Performance changes require repeated same-environment comparisons; correctness and DOM bounds are asserted independently of timing. Existing memory suites cover cleanup and retained-memory checks separately.
