# Dashboard Grid Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add `seam-dashboard-grid`, a dashboard where widgets span columns and users can move and resize them, and fix the gap that empty widgets leave in the existing dashboard.

**Architecture:** Pure functions calculate the layout from an ordered list of `{ widgetId, col, span }` and measured heights. One signal-based component renders every widget in a single container, positions them with transforms, and turns pointer and keyboard input into calls to those functions. A small store owns loading and saving.

**Tech Stack:** Angular 20 (standalone, signals, OnPush), RxJS, Angular CDK (`LiveAnnouncer`), Jest, Storybook 9 `play` functions.

**Spec:** `docs/superpowers/specs/2026-12-16-dashboard-grid-design.md`. Read it first. It holds the reasons behind the rules below.

## Global Constraints

- No new dependencies. No new entry point: everything is exported from `@theseam/ui-common/framework` through `framework/dashboard/index.ts`.
- Except for Task 1, don't change `DashboardWidgetsComponent`, `DashboardComponent` or their saved preferences.
- Exported names use the `TheSeam` prefix. Selectors use `seam-`. Private members, and members only the template uses, start with `_`.
- Breakpoints: over 1300px is `wide` (12 columns), over 800px is `medium` (8), otherwise `narrow` (4). Default span 4, default `minSpan` 2, default gap 30.
- Never recreate a widget's component when it moves, resizes or changes range.
- Don't call `setPointerCapture`. It throws for the synthetic events the stories use.
- The prototype in `framework/dashboard/dashboard-grid-spike/` is a reference, not a base. Write new files. Its `fillGaps`, `newLine` and `snap: 'tidy'` features were rejected, so don't carry them over.
- Run Jest as `npx jest --maxWorkers=2 <path>`. A bare `npx jest` can run out of memory.
- Story tests need Storybook already running on port 6007. Run `npm run test-storybook -- <file name>`. If it can't connect, ask the user; don't start it.
- Fixture values are invented. This repo is public.
- Commit messages are conventional commits ending with the literal line `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Copy it exactly; don't substitute your own model name.

## Review Focus

1. **A widget's height changes during a drag** (its data finishes loading): the drag continues, the outline updates, and nothing overlaps after the drop. Owned by Task 5.
2. **The window crosses a breakpoint during a drag:** the gesture is cancelled and neither range's layout changes. Owned by Task 5.
3. **Duplicate or missing `widgetId`s:** the first one renders, the rest are skipped with a dev-mode warning, and the grid doesn't throw. Owned by Task 4.
4. **One lazy (string) component fails to load:** the other widgets still render. Owned by Task 4.
5. **The user leaves the page while a save is in flight:** the save still finishes, including the latest queued change. Owned by Task 3.

## File Structure

All paths are under `projects/ui-common/framework/dashboard/`.

| File                                                    | Responsibility                                             |
| ------------------------------------------------------- | ---------------------------------------------------------- |
| `dashboard-widgets/dashboard-widget-empty.directive.ts` | Marks an item whose content has no height (Task 1)         |
| `dashboard-grid/dashboard-grid.models.ts`               | Public types                                               |
| `dashboard-grid/grid-layout.ts`                         | Range constants and pure layout functions                  |
| `dashboard-grid/grid-preferences.ts`                    | Pure parsing and merging of saved layouts                  |
| `dashboard-grid/grid-preferences-store.ts`              | Loading and the save queue                                 |
| `dashboard-grid/grid-auto-scroll.ts`                    | Finding the scroller and edge scrolling                    |
| `dashboard-grid/dashboard-grid.component.{ts,html,scss}` | Rendering, gestures, keyboard                             |
| `dashboard-grid/dashboard-grid.stories.ts`              | Examples and interaction tests                             |

---

### Task 1: Remove the gap left by empty widgets in the existing dashboard

Independent of the other tasks, so it can be released by itself as a `fix:`.

**Files:**

- Create: `dashboard-widgets/dashboard-widget-empty.directive.ts`
- Modify: `dashboard-widgets/dashboard-widgets.component.{html,scss,ts}`
- Test: `dashboard-widgets/dashboard-widgets.stories.ts`

**Interfaces:**

- Produces: `DashboardWidgetEmptyDirective`, selector `[seamDashboardWidgetEmpty]`, internal (not exported from `index.ts`).

- [ ] **Step 1: Write the failing story test.** Add an `EmptyWidgets` story with every widget in column 0 and a gap of 30, in this order:
  - `first`: a normal `seam-widget`
  - `removed`: `<seam-widget *ngIf="false">`
  - `css-hidden`: `<seam-widget style="display: none">`
  - `offset`: only `<div style="margin-top: -15px"></div>`, which one app uses as a workaround
  - `plain`: `<div style="height: 40px">Plain</div>`, with no `seam-widget`
  - `last`: a normal `seam-widget`

  Its `play` function, with the first block inside `waitFor`:

```typescript
const item = (id: string) =>
  canvasElement.querySelector<HTMLElement>(`[data-widget-id="${id}"]`)!
const box = (id: string) => item(id).getBoundingClientRect()

for (const id of ['removed', 'css-hidden', 'offset']) {
  expect(box(id).height).toBe(0)
}
expect(box('plain').height).toBe(70) // 40 + a 15px margin on both sides
expect(box('plain').top).toBe(box('first').bottom)
expect(box('last').top).toBe(box('plain').bottom)

// Content that appears later gets its gap back.
item('css-hidden').querySelector<HTMLElement>('seam-widget')!.style.display = ''
await waitFor(() => expect(box('css-hidden').height).toBeGreaterThan(30))
```

- [ ] **Step 2: Run it.** `npm run test-storybook -- dashboard-widgets.stories`. Expected: FAIL, `css-hidden` is 15px tall.
- [ ] **Step 3: Implement.** The directive goes on `seam-dashboard-widget-template-container`, watches its host with a `ResizeObserver`, and toggles the class `dashboard-widgets-list-item--empty` on the closest `.dashboard-widgets-list-item` when `offsetHeight === 0`. Disconnect on destroy. In the SCSS:
  - Delete the `:not(:has(seam-widget))` rule.
  - Give `seam-dashboard-widget-template-container` `display: block`. Inline elements always report zero size.
  - Give `.dashboard-widgets-list-item--empty > div` `margin: 0 !important`, which beats the inline margin. Don't use `display: none`; the content could then never report that it came back.
- [ ] **Step 4: Run it again.** Expected: PASS. In the `Basic` story, check that spacing looks the same as before and that dragging between columns still works.
- [ ] **Step 5: Commit.** `fix(framework): remove the gap left by empty dashboard widgets`

---

### Task 2: Layout functions

**Files:**

- Create: `dashboard-grid/dashboard-grid.models.ts`, `dashboard-grid/grid-layout.ts`
- Modify: `projects/ui-common/jest.config.ts` (add `'**/framework/dashboard/dashboard-grid/**/*.spec.ts'` to `testMatch`)
- Test: `dashboard-grid/grid-layout.spec.ts`

**Interfaces:**

- Produces, in `dashboard-grid.models.ts` (all public):

```typescript
export type TheSeamDashboardGridRange = 'wide' | 'medium' | 'narrow'
export interface TheSeamDashboardGridItem {
  readonly widgetId: string
  readonly col: number
  readonly span: number
}
export interface TheSeamDashboardGridWidget {
  widgetId: string
  component: ComponentType<unknown> | string
  label?: string
  span?: number | Partial<Record<TheSeamDashboardGridRange, number>>
  minSpan?: number
  resizable?: boolean
}
export interface TheSeamDashboardGridLayoutChange {
  range: TheSeamDashboardGridRange
  items: TheSeamDashboardGridItem[]
}
```

- Produces, in `grid-layout.ts` (all internal; none may mutate its input). `Item`, `Widget` and `Range` stand for the types above:

```typescript
export type GridSide = 'left' | 'right'
export interface GridMeasurements {
  readonly heights: ReadonlyMap<string, number>
  readonly gap: number
}
export interface GridLayout {
  readonly tops: ReadonlyMap<string, number>
  readonly height: number
}
export const GRID_RANGE_COLUMNS: Readonly<Record<Range, number>>
export function gridRangeForWidth(width: number, current?: Range): Range
export function layoutGrid(items: readonly Item[], m: GridMeasurements): GridLayout
export function moveItem(items: readonly Item[], moved: Item, targetTop: number, m: GridMeasurements): Item[]
export function stepItem(items: readonly Item[], widgetId: string, direction: 'up' | 'down', m: GridMeasurements): Item[] | null
export function resizeItem(item: Item, side: GridSide, span: number): Item
export function filledSpan(items: readonly Item[], widgetId: string, side: GridSide, cols: number, m: GridMeasurements): number
export function toggledSpan(current: number, filled: number, base: number): number
export function clampSpan(widget: Widget, span: number, range: Range): number
export function defaultItems(widgets: readonly Widget[], range: Range): Item[]
```

- [ ] **Step 1: Write the failing tests.** Helpers: `at(widgetId, col, span)` builds an item, `measure({ a: 100 })` builds measurements with gap 30, and `tops(items, m)` returns `Object.fromEntries(layoutGrid(items, m).tops)`.

```typescript
it('picks the range, and only leaves one 20px past its breakpoint', () => {
  expect([1301, 1300, 801, 800].map((w) => gridRangeForWidth(w))).toEqual([
    'wide',
    'medium',
    'medium',
    'narrow',
  ])
  expect(gridRangeForWidth(1290, 'wide')).toBe('wide')
  expect(gridRangeForWidth(1280, 'wide')).toBe('medium')
  expect(gridRangeForWidth(790, 'medium')).toBe('medium')
  expect(gridRangeForWidth(780, 'medium')).toBe('narrow')
  expect(gridRangeForWidth(1301, 'medium')).toBe('wide')
})

it('stacks under the lowest widget sharing a column, and slides up on collapse', () => {
  const items = [at('a', 0, 4), at('b', 4, 4), at('c', 0, 8)]
  const open = measure({ a: 100, b: 50, c: 40 })
  expect(tops(items, open)).toEqual({ a: 0, b: 0, c: 130 })
  expect(layoutGrid(items, open).height).toBe(170)
  expect(tops(items, measure({ a: 45, b: 50, c: 40 })).c).toBe(80)
})

it('does not move a widget up into a hole above a wider one', () => {
  const items = [at('a', 0, 4), at('b', 4, 8), at('c', 0, 8), at('d', 0, 4)]
  expect(tops(items, measure({ a: 45, b: 200, c: 50, d: 20 })).d).toBe(310)
})

it('gives a zero-height widget no space and no gap', () => {
  const items = [at('a', 0, 4), at('z', 0, 4), at('b', 0, 4)]
  expect(tops(items, measure({ a: 100, z: 0, b: 50 })).b).toBe(130)
  expect(layoutGrid([], measure({})).height).toBe(0)
})

describe('moveItem', () => {
  it('lands at the closest possible top', () => {
    const items = [at('a', 0, 4), at('b', 4, 4), at('c', 8, 4), at('d', 0, 4)]
    const m = measure({ a: 100, b: 100, c: 100, d: 100 })
    expect(tops(moveItem(items, at('d', 4, 4), 60, m), m)).toEqual({ a: 0, b: 130, c: 0, d: 0 })
    expect(tops(moveItem(items, at('d', 4, 4), 70, m), m)).toEqual({ a: 0, b: 0, c: 0, d: 130 })
  })

  it('breaks ties by moving the others least', () => {
    // Widened over both columns, 'd' lands at 248 whether it goes before or after 'b'.
    const items = [at('a', 0, 4), at('d', 0, 2), at('b', 4, 4)]
    const m = measure({ a: 218, b: 151, d: 173 })
    expect(tops(moveItem(items, at('d', 0, 8), 248, m), m)).toEqual({ a: 0, b: 0, d: 248 })
  })
})

it('steps to the next landing position, or returns null at the end', () => {
  const items = [at('a', 0, 4), at('b', 0, 4)]
  const m = measure({ a: 100, b: 100 })
  expect(stepItem(items, 'b', 'up', m)!.map((i) => i.widgetId)).toEqual(['b', 'a'])
  expect(stepItem(items, 'a', 'down', m)!.map((i) => i.widgetId)).toEqual(['b', 'a'])
  expect(stepItem(items, 'a', 'up', m)).toBeNull()
})

it('resizes from one side, keeping the other edge', () => {
  expect(resizeItem(at('a', 4, 4), 'right', 6)).toEqual(at('a', 4, 6))
  expect(resizeItem(at('a', 4, 4), 'left', 6)).toEqual(at('a', 2, 6))
})

it('fills up to the nearest widget level with it', () => {
  const m = measure({ a: 218, b: 151, c: 286, d: 173 })
  const row = [at('a', 0, 4), at('b', 4, 4)]
  expect(filledSpan([...row, at('c', 8, 4), at('d', 0, 2)], 'd', 'right', 12, m)).toBe(8)
  expect(filledSpan([...row, at('c', 10, 2)], 'c', 'left', 12, m)).toBe(4)
  expect(filledSpan(row, 'b', 'right', 12, m)).toBe(8)
})

it('fills first, then returns to the default width', () => {
  expect(toggledSpan(2, 8, 4)).toBe(8)
  expect(toggledSpan(8, 8, 4)).toBe(4)
  expect(toggledSpan(4, 4, 4)).toBe(4)
  expect(toggledSpan(2, 2, 4)).toBe(2)
})

it('places defaults left to right, capped to the range', () => {
  const tile = (widgetId: string) => ({ widgetId, component: 'x', span: { wide: 3, narrow: 2 } })
  const widgets = [
    ...['t1', 't2', 't3', 't4'].map(tile),
    { widgetId: 'chart', component: 'x', span: 8 },
    { widgetId: 'a', component: 'x' },
  ]
  const places = (range: TheSeamDashboardGridRange) =>
    defaultItems(widgets, range).map((i) => [i.col, i.span])
  expect(places('wide')).toEqual([[0, 3], [3, 3], [6, 3], [9, 3], [0, 8], [8, 4]])
  expect(places('medium')).toEqual([[0, 4], [4, 4], [0, 4], [4, 4], [0, 8], [0, 4]])
  expect(places('narrow')).toEqual([[0, 2], [2, 2], [0, 2], [2, 2], [0, 4], [0, 4]])
})

it('keeps spans between minSpan and the number of columns', () => {
  expect(clampSpan({ widgetId: 'a', component: 'x' }, 1, 'wide')).toBe(2)
  expect(clampSpan({ widgetId: 'a', component: 'x', minSpan: 6 }, 3, 'wide')).toBe(6)
  expect(clampSpan({ widgetId: 'a', component: 'x', minSpan: 6 }, 3, 'narrow')).toBe(4)
})
```

- [ ] **Step 2: Run them.** `npx jest --maxWorkers=2 framework/dashboard/dashboard-grid`. Expected: FAIL, modules not found.
- [ ] **Step 3: Implement both files.** The algorithms the tests don't fully pin:
  - **`moveItem`**: take the item out, then try it at every index. Score each result by `[abs(top - targetTop), sum of the other widgets' abs(top change)]` and keep the lowest. Measure change against `layoutGrid(items)` **as passed in**. The prototype first measured against a list already containing the new span, which pushed neighbors down for no reason.
  - **`stepItem`**: collect the top for every index, take the nearest one strictly above or below the current top, and pass it to `moveItem`.
  - **`filledSpan`**: another widget is level when `otherTop < bottom + gap && otherTop + otherHeight + gap > top`. Ignore zero-height widgets.
- [ ] **Step 4: Run them again.** Expected: PASS.
- [ ] **Step 5: Commit.** `feat(framework): add dashboard grid layout functions`

---

### Task 3: Saved layouts

**Files:**

- Create: `dashboard-grid/grid-preferences.ts`, `dashboard-grid/grid-preferences-store.ts`
- Test: `dashboard-grid/grid-preferences.spec.ts`, `dashboard-grid/grid-preferences-store.spec.ts`

**Interfaces:**

- Consumes: the Task 2 models, `clampSpan`, `defaultItems`.
- Produces (all internal):

```typescript
// grid-preferences.ts
export interface TheSeamDashboardGridPreferences_v1 {
  version: 1
  layouts: Partial<Record<Range, { items: Item[] }>>
}
export type ParsedGridPreferences =
  | { status: 'ok'; preferences: TheSeamDashboardGridPreferences_v1 }
  | { status: 'empty' | 'invalid' | 'newer' }
export function parseGridPreferences(value: string | null | undefined): ParsedGridPreferences
export function resolveItems(saved: readonly Item[] | undefined, widgets: readonly Widget[], range: Range): Item[]
export function withHiddenItems(visible: readonly Item[], saved: readonly Item[] | undefined): Item[]

// grid-preferences-store.ts
export class GridPreferencesStore {
  constructor(
    accessor: ITheSeamDashboardWidgetsPreferencesAccessor | null,
    preferencesKey: string | undefined,
  )
  /** Emits once, then completes. Never errors. */
  load(): Observable<TheSeamDashboardGridPreferences_v1>
  /** `null` removes the range's layout. */
  save(range: Range, items: readonly Item[] | null): void
}
```

- [ ] **Step 1: Write the failing tests for the pure functions.**

```typescript
it('classifies saved values', () => {
  const status = (v: string | null) => parseGridPreferences(v).status
  const badItem =
    '{"version":1,"layouts":{"wide":{"items":[{"widgetId":"a","col":"0","span":4}]}}}'
  expect([null, '', '{}'].map(status)).toEqual(['empty', 'empty', 'empty'])
  for (const value of ['{oops', '[]', '{"version":1}', badItem]) {
    expect(status(value)).toBe('invalid')
  }
  expect(status('{"version":2}')).toBe('newer')
  expect(status('{"version":1,"layouts":{}}')).toBe('ok')
})

const widgets = ['a', 'b', 'c'].map((widgetId) => ({ widgetId, component: 'x' }))

it('uses defaults without a saved layout, and adds new widgets at the end', () => {
  expect(resolveItems(undefined, widgets, 'wide')).toEqual(defaultItems(widgets, 'wide'))
  expect(resolveItems([at('b', 0, 6), at('a', 6, 6)], widgets, 'wide')).toEqual([
    at('b', 0, 6),
    at('a', 6, 6),
    at('c', 8, 4),
  ])
})

it('repairs values that do not fit, and ignores unknown and repeated widgets', () => {
  const saved = [at('gone', 0, 4), at('a', 11, 4), at('a', 0, 4), at('b', -2, 99)]
  expect(resolveItems(saved, widgets.slice(0, 2), 'wide')).toEqual([at('a', 8, 4), at('b', 0, 12)])
})

it('keeps the place of saved widgets that are not currently shown', () => {
  const saved = [at('h0', 0, 4), at('a', 4, 4), at('h1', 8, 4), at('b', 0, 4)]
  const merged = withHiddenItems([at('b', 0, 4), at('a', 4, 4)], saved)
  expect(merged.map((i) => i.widgetId)).toEqual(['h0', 'b', 'a', 'h1'])
})
```

- [ ] **Step 2: Write the failing tests for the store**, using a fake accessor whose `get` and `update` return `Subject`s the test controls:

| Test                                             | Expectation                                                                            |
| ------------------------------------------------ | -------------------------------------------------------------------------------------- |
| key                                              | `get` and `update` use `dashboard-grid:main` for the key `main`                        |
| no accessor, or no `preferencesKey`              | `load()` emits empty preferences, and `save()` calls nothing                           |
| saving one range keeps the others                | the written JSON has the old `medium` and the new `wide`                               |
| `save('wide', null)`                             | the written JSON has no `wide`                                                         |
| hidden widgets survive a save                    | a saved entry missing from `items` is in the written JSON                              |
| three saves while the first is in flight         | `update` is called twice, the second time with the third save's items                  |
| a failed save                                    | the next `save()` writes the latest items of both ranges                               |
| the stored value is `invalid`                    | `save()` writes normally                                                               |
| the stored value is `newer`                      | `save()` never calls `update`                                                          |
| `load()` failed, then the retry works            | `save('wide', …)` calls `get` again, and the written JSON keeps the stored `medium`    |
| `load()` failed, and so does the retry           | `update` isn't called; the next `save()` calls `get` again and writes both changes     |
| every outside subscription is gone after `save()` | the queued save is still sent when the first one finishes                             |

- [ ] **Step 3: Run them.** Expected: FAIL, modules not found.
- [ ] **Step 4: Implement both files.** The store keeps the last known preferences and a map of unsent changes by range. `save()` adds to the map and starts a write if none is running. Clear an entry once its write succeeds, unless it changed in the meantime. Writes are not tied to the component's lifetime. Warn in dev mode when a change can't be saved. Use `take(1)` and `defaultIfEmpty` on accessor results.
- [ ] **Step 5: Run them again.** Expected: PASS.
- [ ] **Step 6: Commit.** `feat(framework): add dashboard grid layout storage`

---

### Task 4: Render the grid

**Files:**

- Create: `dashboard-grid/dashboard-grid.component.{ts,html,scss}`, `dashboard-grid/dashboard-grid.stories.ts`
- Modify: `index.ts` (export only the component and `dashboard-grid.models.ts`), `_dashboard-theme.scss` (import the new SCSS beside the existing one)

**Interfaces:**

- Consumes: Tasks 2 and 3.
- Produces: `TheSeamDashboardGridComponent`, selector `seam-dashboard-grid`.
  - Inputs: `widgets` (required), `preferencesKey`, `gap = 30`, `editToggleVisible = true`. Model: `editing = false`. Output: `layoutChange: TheSeamDashboardGridLayoutChange`. Method: `resetLayout(): void`.
  - DOM used by later tasks and tests: container `.seam-dashboard-grid`, items `.seam-dashboard-grid-item[data-widget-id]`, each with a `.seam-dashboard-grid-content` child holding the widget.
  - Private API for Tasks 5 and 7: `_items()` (committed items), `_measurements()`, `_cols()`, `_colWidth()` in pixels including the gap, and `_commit(items)`, which stores the range's items, saves, emits `layoutChange` and animates. `_commit` does nothing if passed the same array as `_items()`.

- [ ] **Step 1: Write the failing story tests.** Put each grid in a wrapper with a fixed width, which the `play` function can change. Use 1410px for wide.
  - **`Basic`** (a chart spanning 8, then four normal widgets): the chart is twice a normal widget's width plus 30px, and no two items overlap.
  - **`Ranges`**: set the wrapper to 1000px, then 400px, then back. Item widths match 8, 4 and 12 columns. A counter in each widget's constructor shows none was recreated.
  - **`Collapse`**: click the first widget's collapse button. The widget below ends 30px under it, and they don't overlap at any animation frame in between.
  - **`Empty`**: a widget that renders nothing, and one with `display: none`, leave no extra gap between the widgets above and below.
  - **`SavedLayout`**: with a saved layout and a 300ms delay on `get`, no item is visible before the delay ends, and the first visible layout is the saved one. In a second story, `get` fails and the defaults show.
  - **`InvalidWidgets`**: two widgets share an id, one has none, and one has an unknown string component. The valid ones render.
- [ ] **Step 2: Run them.** `npm run test-storybook -- dashboard-grid.stories`. Expected: FAIL.
- [ ] **Step 3: Implement.** Decisions:
  - Items are absolutely positioned with `transform: translate()` and a pixel width. The maximum width is `$seam-dashboard-width`.
  - One `ResizeObserver` watches the container and every item. Keep the grid `visibility: hidden` until preferences have loaded and the container and items are measured.
  - Render each widget with `NgComponentOutlet`, tracked by `widgetId`, and an injector providing `THESEAM_WIDGET_DATA` as `{ widgetId }`. Reuse a widget's injector while its definition is unchanged, because a new one makes `NgComponentOutlet` recreate the component.
  - Resolve string components with `TheSeamDynamicComponentLoader.getComponentFactory(id)` and use its `componentType`. Catch each error separately.
  - Add a class that turns on 200ms transitions only during a gesture and for 250ms after `_commit`. Turn transitions off under `prefers-reduced-motion: reduce`.
  - Keep a separate DOM order, sorted by top and then column. Update it when that 250ms ends or the range changes, then restore focus if the focused element was inside the grid and lost it.
  - Use `THESEAM_DASHBOARD_WIDGETS_PREFERENCES_ACCESSOR`, optional.
- [ ] **Step 4: Run them again.** Expected: PASS.
- [ ] **Step 5: Commit.** `feat(framework): add dashboard grid component`

---

### Task 5: Move and resize with a pointer

**Files:**

- Modify: `dashboard-grid/dashboard-grid.component.{ts,html,scss}`
- Test: `dashboard-grid/dashboard-grid.stories.ts`

**Interfaces:**

- Consumes: the Task 4 private API, `moveItem`, `resizeItem`, `filledSpan`, `toggledSpan`.
- Produces: the `_gesture` signal (`null` when idle), and `_updateGesture(clientX: number, clientY: number): void`, which recalculates from the container's current position. DOM: `.seam-dashboard-grid-handle--left` and `--right`, with `--active` while in use; `.seam-dashboard-grid-outline`; container classes `--editing`, `--moving` and `--resizing`.

- [ ] **Step 1: Write the failing story tests.** Use `fireEvent.pointerDown/pointerMove/pointerUp` with `clientX` and `clientY`. Start from three normal widgets `a`, `b`, `c` in a row and `d` under `a`, with `b` the shortest and `c` the tallest.
  - Moving:
    - Drag `d` by its header to the top of column 4. During the drag the outline is at column 4, and afterwards `d` is above `b`. `layoutChange` emits once, with `range: 'wide'`. No widget was recreated.
    - Dropping `d` at column 2 works, because any column is allowed.
    - Escape during a drag restores the layout and emits nothing.
    - With `editing` false, dragging does nothing. Pressing a header's collapse button doesn't start a drag.
    - A widget with no header can be dragged from its middle, and a button inside it doesn't receive the click while editing.
  - Resizing:
    - Drag `c`'s left handle over `b`. `c` keeps its top and right edge, and `b` moves below it.
    - A widget can't go below `minSpan` or past the grid's edge. `resizable: false` shows no handles.
    - With the pointer over another widget's handle mid-resize, only the handle in use has `--active`, and the computed `cursor` under the pointer is `ew-resize`.
    - Double-click `d`'s right handle: span 8. Again: 4. Shrink it to 2 and double-click: 8, and `b` hasn't moved. Again: 4.
  - Interruptions:
    - A widget that grows by 200px during a drag leaves no overlap after the drop.
    - Changing the wrapper from 1410px to 1000px during a drag cancels it and emits nothing.
  - Saving: after a move, remount the grid with the same accessor and key, and the move is still there. `resetLayout()` returns to the defaults.
- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Implement.** Decisions:
  - Listen for `pointermove`, `pointerup`, `pointercancel` and Escape on `window` only while a gesture is active. Ignore other pointer ids, and buttons other than the primary one.
  - Always calculate from the items as they were when the gesture started, never from the preview, or the layout flickers.
  - The drag handle is `.cdk-drag-handle`. Ignore presses on `button, a, input, select, textarea`.
  - While editing, items without a `.cdk-drag-handle` get `pointer-events: none` on their content, using `:has()`.
  - During a gesture, set the cursor for the whole page with `:root:has(.seam-dashboard-grid--resizing) * { cursor: ew-resize !important }`, and the same with `move` for moving.
  - Handles, and whatever starts a drag while editing, need `touch-action: none`.
- [ ] **Step 4: Run them again**, with the Jest specs. Expected: PASS.
- [ ] **Step 5: Commit.** `feat(framework): move and resize dashboard grid widgets`

---

### Task 6: Scroll near the edges while dragging

**Files:**

- Create: `dashboard-grid/grid-auto-scroll.ts`
- Modify: `dashboard-grid/dashboard-grid.component.ts`
- Test: `dashboard-grid/grid-auto-scroll.spec.ts`, `dashboard-grid/dashboard-grid.stories.ts`

**Interfaces:**

- Consumes: `_gesture`, `_updateGesture`.
- Produces: `findScroller(element: HTMLElement): Element` and `edgeScrollSpeed(y: number, top: number, bottom: number): number`, in pixels per frame.

- [ ] **Step 1: Write the failing unit test.**

```typescript
it('speeds up toward the edge, within 60px of it', () => {
  expect(edgeScrollSpeed(300, 0, 600)).toBe(0)
  expect(edgeScrollSpeed(60, 0, 600)).toBe(0)
  expect(edgeScrollSpeed(30, 0, 600)).toBe(-8)
  expect(edgeScrollSpeed(0, 0, 600)).toBe(-16)
  expect(edgeScrollSpeed(-50, 0, 600)).toBe(-16)
  expect(edgeScrollSpeed(570, 0, 600)).toBe(8)
})
```

- [ ] **Step 2: Write the failing story tests.** Two stories, `ScrollingOverlay` (inside a 500px tall `<div seamOverlayScrollbar>`) and `ScrollingNative` (the same with `overflow: auto`), with enough widgets to need scrolling. In each, start dragging the first widget, hold the pointer still 10px from the bottom edge, and check that:
  - the scroller's `scrollTop` keeps increasing (in the overlay story, the scroller is `.os-viewport`)
  - the dragged widget stays within 2px of the same screen position
  - on release, the widget lands further down the list, and scrolling stops
- [ ] **Step 3: Run both.** Expected: FAIL.
- [ ] **Step 4: Implement.** `findScroller` returns the nearest ancestor whose content is taller than it is and which either has a computed `overflow-y` of `auto` or `scroll`, or has the class `os-viewport`. Otherwise it returns `document.scrollingElement`, whose edges are the window's. Call it when a move starts. Run a `requestAnimationFrame` loop during moves only: `scrollBy`, then `_updateGesture` with the last pointer position. Stop it whenever the gesture ends, for any reason.
- [ ] **Step 5: Run them again.** Expected: PASS. Also temporarily add a grid to the content area of the `Framework/Base Layout` story and drag near its edges, since that is how apps use it. Don't commit that change.
- [ ] **Step 6: Commit.** `feat(framework): scroll while dragging dashboard grid widgets`

---

### Task 7: Keyboard support

**Files:**

- Modify: `dashboard-grid/dashboard-grid.component.{ts,html,scss}`
- Test: `dashboard-grid/dashboard-grid.stories.ts`

**Interfaces:**

- Consumes: the Task 4 private API, `moveItem`, `stepItem`, `resizeItem`, and CDK's `LiveAnnouncer`.

- [ ] **Step 1: Write the failing story test, `Keyboard`.** Use the Task 5 widgets, with `editing` true:
  - Each item has `tabindex="0"`, `role="group"` and an `aria-label` of its `label`, or its `widgetId` without one. With `editing` false it has none of these.
  - Focus `d`. Right moves it to column 1. Up moves it above the widget over it. Each press emits `layoutChange` once.
  - Shift+Right widens it by one column from the right edge, and Shift+Left narrows it, down to `minSpan`. Neither does anything with `resizable: false`.
  - Keys that would change nothing (Left at column 0, Up at the top) emit nothing.
  - Arrow keys pressed in a text input inside a widget do nothing to the grid.
  - 400ms after a move, focus is still on `d`, and the items' DOM order matches their position on the page.
  - The live region says `<label> moved to column 2, position 3 of 4` after a move and `<label> is 5 of 12 columns wide` after a resize. Columns count from 1, and position is the widget's place in the visual order.
- [ ] **Step 2: Run it.** Expected: FAIL.
- [ ] **Step 3: Implement.** Handle `keydown` only when `event.target` is the item itself, and call `preventDefault` for handled keys so the page doesn't scroll. Left and right moves go through `moveItem` with the current top. Give the focused item a visible outline.
- [ ] **Step 4: Run it again.** Expected: PASS.
- [ ] **Step 5: Commit.** `feat(framework): add keyboard support to the dashboard grid`

---

### Task 8: Lock button, examples and cleanup

**Files:**

- Modify: `dashboard-grid/dashboard-grid.component.{ts,html}`, `dashboard-grid/dashboard-grid.stories.ts`
- Delete: `dashboard-grid-spike/`

- [ ] **Step 1: Write the failing story test, `InBaseLayout`.** The grid is inside `seam-base-layout`. The base layout shows a button titled `Modify Dashboard`. Clicking it sets `editing` and changes the title to `Lock the Dashboard`. With `editToggleVisible` false there's no button, and destroying the grid removes it.
- [ ] **Step 2: Run it.** Expected: FAIL.
- [ ] **Step 3: Implement** it the way `DashboardWidgetsComponent` does (`THESEAM_BASE_LAYOUT_REF`, optional, with a `type: 'template'` action and the same icons), but name the action `dashboard-grid-edit-toggle`.
- [ ] **Step 4: Add two example stories** based on the prototype: `FullWidthTiles` (one full-width widget whose five tiles rearrange to fit) and `SectionHeading` (a full-width heading with `resizable: false`, and tiles under it). Give every public member a doc comment. The one on `widgets` says to leave out widgets known to be hidden, because an empty widget keeps its columns in the default layout.
- [ ] **Step 5: Delete `dashboard-grid-spike/`.**
- [ ] **Step 6: Verify everything.** Each of these must pass:
  - `npx jest --maxWorkers=2 framework/dashboard`
  - `npm run test-storybook -- dashboard`
  - `npm run lint`
  - `npm run build:ui-common`
- [ ] **Step 7: Commit.** `feat(framework): add dashboard grid edit toggle and examples`
- [ ] **Step 8: Ask the user to check touch on a real device.** Cover dragging by a header, dragging a widget with no header, both resize handles, and normal page scrolling while locked. Report this as not done until they confirm it.

## After release (app repos, not part of this plan)

The app can delete `workaround-for-widget-empty-gap.ts`, its `.widget-empty-workaround` style, and the three `widgetOffsetTpl` templates. Task 1 keeps working if they stay.
