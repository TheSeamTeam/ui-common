# Side Nav Enhancements Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give apps control over `seam-side-nav`'s widths and item groups, with opt-in persistence, and stop root icons moving when the nav collapses.

**Architecture:** `TheSeamSideNavService` (one per nav) becomes the only owner of group state. Item components display that state and ask the nav to change it. CSS transitions driven by state classes and custom properties replace the Angular animations. A separate per-nav preferences service loads once, then saves explicit user and app choices through the shared `TheSeamPreferencesManagerService`.

**Tech Stack:** Angular 20, RxJS 7, SCSS on Bootstrap 4.6, Jest with Spectator, Storybook 9 play functions.

**Spec:** `docs/superpowers/specs/2026-12-16-side-nav-enhancements-design.md`. Read it first. It holds the behavior tables and the reasons behind them.

## Global Constraints

- All paths below are relative to `projects/ui-common/framework/side-nav/` unless they start with `projects/`, `docs/` or a root file name.
- No new dependencies. `@angular/animations` stays a peer dependency, because other features use it.
- Defaults: `navWidth` `260px`, `navCollapsedWidth` `50px`, transitions `0.2s ease-in-out`.
- New exported types use the `TheSeam` prefix. Private members, and members that are only public for the template, start with `_`. Use `inject()` in new classes.
- Additions to the exported `SideNavAccessor` and `SideNavConfig` interfaces are optional members.
- Keep the CSS classes `side-nav--group`, `side-nav--group--level-N`, `side-nav-inner-wrapper` and `side-nav-backdrop`.
- Don't change `expandWidth`, `expandHeight`, `expandOrigin`, title rendering, `framework/nav` or `framework/base-layout`.
- Run Jest as `npx jest --maxWorkers=2 side-nav`. A bare `npx jest` can run out of memory.
- Story tests need Storybook, which the developer runs on port 6007. From Git Bash, `cd /c/Users/mark.berry/dev_home/git/TheSeam.UiCommon` (uppercase drive, or no tests are found), then `npm run test-storybook -- side-nav`. If it can't connect, ask before starting Storybook.
- This repo is public. Invent all fixture values.
- Commits are conventional commits ending with the literal line `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Copy it exactly, even if you are a different model.
- Work on branch `marklb/side-nav-enhancements`, created from `master`.

## Review Focus

1. **A nested group is changed from code or by the route while its parent group doesn't change.** Items are `OnPush`, so the nested group could keep its old look. It must update on screen. Owned by Task 4.
2. **A synchronous accessor (such as localStorage) with a parent binding both `[expanded]` and `(toggleExpand)`.** Restoring must not throw `ExpressionChangedAfterItHasBeenChecked`. Owned by Task 7.
3. **`items` is `null` first (async pipe), then arrives, then is replaced by fresh objects.** Nothing throws, and groups with ids keep their state. Owned by Task 4.
4. **Widths given as `null`, or as a unitless string (`navWidth="300"`).** `null` uses the default, and `"300"` means `300px`. Owned by Task 5.
5. **A stored record with the right version but a bad shape** (`{"version":1,"groups":null}`, or non-boolean values). Bad parts are ignored and the nav works. Owned by Task 7.

## File Structure

| File | Responsibility |
| --- | --- |
| `side-nav.service.ts` | Route matching and all group state |
| `side-nav.component.ts/.html/.scss` | Inputs, outputs, nav expansion, wiring to preferences |
| `side-nav-item/side-nav-item.component.*` | Display of an item, forwarding toggles |
| `side-nav.models.ts`, `side-nav-tokens.ts` | Public types and tokens |
| `side-nav-css-length.ts` (new) | Width input coercion |
| `side-nav-preferences.ts` (new) | Stored shape and its sanitizer |
| `side-nav-preferences.service.ts` (new) | Load once, merge, save |
| `side-nav-story-helpers.ts` (new) | Per-frame icon recorder for play tests |

---

### Task 1: Enable the side-nav specs

**Files:**
- Modify: `projects/ui-common/jest.config.ts`, `AGENTS.md` ("Currently enabled" list), `side-nav.service.spec.ts`, `side-nav-item/side-nav-item.component.spec.ts`

- [ ] **Step 1:** Create the branch. Commit the spec and this plan as `docs(side-nav): add side nav enhancements design and plan`.
- [ ] **Step 2:** Uncomment `'**/framework/side-nav/**/*.spec.ts'` in `testMatch`. Run `npx jest --maxWorkers=2 side-nav`. Expected: 7 failed, 3 passed.
- [ ] **Step 3:** In the service spec, remove `declarations: [TestPlacholderComponent]`. The routes already reference the component, which is standalone. In the item spec, replace `mockProvider(SideNavComponent, …)` with:

```ts
{
  provide: THESEAM_SIDE_NAV_ACCESSOR,
  useValue: { overlay: false, collapse: jest.fn() },
}
```

- [ ] **Step 4:** Run again. Expected: 10 passed. If anything still fails, fix the spec setup, not the component.
- [ ] **Step 5:** Add `side-nav` to the list in `AGENTS.md`. Commit: `test(side-nav): fix and enable specs`.

---

### Task 2: Restore `activeNavigatable` on top-level items

**Files:**
- Modify: `side-nav.component.html`
- Test: `side-nav.component.spec.ts`

- [ ] **Step 1: Write the failing test** `passes activeNavigatable to top-level items`. Render items `[{ itemType: 'link', label: 'A', link: '/foo', activeNavigatable: true }, { itemType: 'link', label: 'B', link: '/not' }]` with `isMobile$: of(false)`.

```ts
const items = spectator.queryAll('seam-side-nav-item')
expect(items[0]).toHaveClass('active-clickable')
expect(items[1]).not.toHaveClass('active-clickable')
```

- [ ] **Step 2:** Run it. Expected: FAIL on the first assertion.
- [ ] **Step 3:** Remove the stray `>` so `[activeNavigatable]="$any(item).activeNavigatable"` is an attribute of `seam-side-nav-item`.
- [ ] **Step 4:** Run `npx jest --maxWorkers=2 side-nav`. Expected: PASS.
- [ ] **Step 5:** Commit: `fix(side-nav): pass activeNavigatable to top-level items`.

---

### Task 3: Nav expansion on load and at the mobile breakpoint

**Files:**
- Modify: `side-nav.component.ts`
- Test: `side-nav.component.spec.ts`

**Interfaces:**
- Produces, on `SideNavComponent`: `private _desktopExpanded: boolean`, and `private _setExpanded(value: boolean): void`, which updates the state and emits `toggleExpand` when the value changes. Task 7 uses both.

- [ ] **Step 1: Write the failing tests.** Mock `isMobile$` with a `BehaviorSubject<boolean>`.

```ts
it('respects expanded=false on desktop load')       // isMobile false, [expanded] false -> expanded false
it('starts collapsed on mobile even when expanded') // isMobile true, [expanded] true -> false
it('restores a collapsed desktop nav after mobile') // desktop, collapse(), mobile true, mobile false -> false
it('restores an expanded desktop nav after mobile') // desktop expanded, true, false -> true
it('keeps the desktop value when expanded on mobile') // desktop collapsed, mobile, expand(), desktop -> false
it('emits toggleExpand once per breakpoint change') // desktop expanded, spy, isMobile.next(true) -> calls equal [[false]]
```

- [ ] **Step 2:** Run. Expected: the first, third and fifth fail. The others may already pass, and stay as guards.
- [ ] **Step 3:** Make `isMobile$` plain `this._layout.isMobile$` with `distinctUntilChanged()` and no side effect. In `ngOnInit`, one subscription sets `overlay` and then:
  - first value desktop: leave `expanded` alone
  - entering mobile: collapse
  - leaving mobile: `_setExpanded(this._desktopExpanded)`

  Any change to `expanded` while not in overlay mode, including inputs set before `ngOnInit`, updates `_desktopExpanded`. Changes in overlay mode don't.
- [ ] **Step 4:** Run `npx jest --maxWorkers=2 side-nav`. Expected: PASS.
- [ ] **Step 5:** Commit: `fix(side-nav): respect the expanded input on desktop load`.

---

### Task 4: Group state, API and events

**Files:**
- Modify: `side-nav.models.ts`, `side-nav-tokens.ts`, `side-nav.service.ts`, `side-nav.component.ts`, `side-nav.component.html`, `side-nav-item/side-nav-item.component.ts`, `side-nav-item/side-nav-item.component.html`, `side-nav.stories.ts`
- Test: `side-nav.service.spec.ts`, `side-nav.component.spec.ts`, `side-nav-item/side-nav-item.component.spec.ts`

**Interfaces:**
- Produces, in `side-nav.models.ts`:

```ts
export type TheSeamSideNavGroupRef = string | ISideNavItem
export type TheSeamSideNavGroupChangeSource =
  | 'user'
  | 'app'
  | 'route'
  | 'preferences'
export interface TheSeamSideNavGroupExpandedChange {
  item: ISideNavItem
  expanded: boolean
  source: TheSeamSideNavGroupChangeSource
}
// SideNavItemCanHaveChildren gains: id?: string
```

- Produces, on `TheSeamSideNavService`:

```ts
readonly groupExpandedChange: Observable<TheSeamSideNavGroupExpandedChange>
/** Every explicit user or app choice, even when nothing visibly changed. */
readonly groupChosen: Observable<TheSeamSideNavGroupExpandedChange>
setGroupExpanded(group: TheSeamSideNavGroupRef, expanded: boolean, source: 'user' | 'app'): void
toggleGroup(group: TheSeamSideNavGroupRef, source: 'user' | 'app'): void
isGroupExpanded(group: TheSeamSideNavGroupRef): boolean
/** Ids missing from the current items are kept for items that arrive later. */
restoreGroups(groups: Record<string, boolean>): void
```

- Produces, on `SideNavComponent`: `expandGroup`, `collapseGroup` and `toggleGroup` (return `void`), `isGroupExpanded` (returns `boolean`), each taking `group: TheSeamSideNavGroupRef`, and `@Output() groupExpandedChange`. The methods pass source `'app'`.
- Produces, as optional members of `SideNavAccessor`: `userToggleGroup?(item: ISideNavItem): void` and `itemStateChanged$?: Observable<unknown>`.
- Produces, on `SideNavItemComponent`: `@Input() item: ISideNavItem | undefined | null`.

**How the state works.** The service keeps one record per group, keyed by `id`, or by object identity when there is no id or an earlier item already uses it:

```ts
interface GroupRecord {
  expanded: boolean
  openedBy: 'route' | 'choice' | undefined
  containsActive: boolean
}
```

- A record outlives its item when keyed by id. `restoreGroups` just sets records: `openedBy` is `'choice'` when restoring open, and a group containing the active page stays open.
- On each route update, compare the new `containsActive` (any descendant active, not the item itself) with the recorded one, then apply the spec's table. Copy `record.expanded` to `__state.expanded` through `setItemStateProp`.
- A group without a record starts as `{ expanded: false, openedBy: undefined, containsActive: false }`, whatever its `__state` says.
- Don't emit `groupExpandedChange` while `createItemsObservable` takes on a new `items` array.
- Refs are looked up in the most recently rendered items.

- [ ] **Step 1: Write the failing service tests.** Use routes `/foo`, `/foo/bar` and `/baz`, a group `{ id: 'g', itemType: 'basic', label: 'G', children: [link /foo, link /foo/bar] }` and a link to `/baz`.

```ts
it('opens a group when the route enters it and closes it on leave')
it('keeps a user-opened group open after visiting a page in it and leaving')
it('keeps a hand-closed active group closed while navigating inside it')     // /foo, close, /foo/bar -> false
it('reopens a hand-closed group when re-entered from outside')               // then /baz, /foo -> true
it('keeps a route-opened group open after expandGroup on it')                // /foo, setGroupExpanded('g', true, 'app'), /baz -> true, and no groupExpandedChange for that call
it('emits groupChosen even when nothing changed')                            // same call -> one groupChosen
it('emits one change per group with its source')                             // user toggle -> [{ item, expanded: true, source: 'user' }]
it('does not emit for state worked out while setting items')                 // on /foo, subscribe createItemsObservable -> no emissions, group expanded
it('changes only the given group')                                           // expanding a nested group leaves its parent closed
it('keeps state by id when items are replaced by new objects')
it('keeps state by identity for items without an id')                        // same objects in a new array
it('ignores __state left by another nav')                                    // item.__state = { active: false, expanded: true } -> false
it('warns and uses the first item for duplicate ids')                        // console.warn called, the first item changes, the second doesn't
it('warns and does nothing for an unknown id or an item without children')   // isGroupExpanded -> false
it('restores saved groups, including ids that arrive later')
it('opens a group restored as closed when it contains the active page')
it('emits restored changes with source preferences')
```

- [ ] **Step 2:** Run `npx jest --maxWorkers=2 side-nav.service`. Expected: the new tests fail because the members don't exist.
- [ ] **Step 3:** Implement the models and service. Remove `_updateItemsExpandedState` and the old open/close rules. The existing service tests must keep passing unchanged.
- [ ] **Step 4:** Run again. Expected: PASS.
- [ ] **Step 5: Write the failing component tests.**

```ts
// side-nav.component.spec.ts
it('updates a nested group changed from code while its parent is unchanged')
//   parent 'p' already open, nested 'n': expandGroup('n'), detectChanges()
//   -> the nested toggle has aria-expanded="true", and no click happened
it('toggles a group on click and emits source user')
it('accepts null items, then items, then replaced items')
//   null -> no throw; items with id 'g', expandGroup('g'); new objects -> isGroupExpanded('g') true

// side-nav-item.component.spec.ts
it('toggles local state when used without a nav')       // no item input: toggleChildren() -> expanded true
it('asks the nav to toggle when it has an item')        // accessor.userToggleGroup called with the item, local expanded unchanged
```

- [ ] **Step 6:** Run. Expected: FAIL.
- [ ] **Step 7:** Wire the components. `SideNavComponent` implements the new accessor members, and exposes the service's `itemChanged` as `itemStateChanged$`. Both templates pass `[item]`. `toggleChildren()` calls `userToggleGroup` when both the item and the accessor member exist, and otherwise toggles locally. The item component subscribes to `itemStateChanged$` until destroyed and calls `markForCheck()`, which is what makes nested items update.
- [ ] **Step 8:** Add story `ControlGroups`: buttons calling `toggleGroup('reports')`, and the latest `groupExpandedChange` shown as text. Its play function clicks the button and expects that group's toggle to have `aria-expanded="true"` and the text to contain `app`.
- [ ] **Step 9:** Run `npx jest --maxWorkers=2 side-nav` and the story tests. Expected: PASS.
- [ ] **Step 10:** Commit: `feat(side-nav): control item groups from code and report their changes`.

---

### Task 5: CSS transitions and configurable widths

**Files:**
- Create: `side-nav-css-length.ts`, `side-nav-css-length.spec.ts`
- Modify: `side-nav.component.ts/.html/.scss`, `side-nav-item/side-nav-item.component.ts/.html/.scss`, `side-nav.stories.ts`
- Test: `side-nav.component.spec.ts`

**Interfaces:**
- Produces: `coerceSideNavCssLength(value: string | number | null | undefined, fallback: string): string`.
- Produces, on `SideNavComponent`: inputs `navWidth` and `navCollapsedWidth` (`string | number | null | undefined`), and `private _skipTransitions(): void`. Task 7 uses the last one.
- Produces, on the `seam-side-nav` host: custom properties `--seam-side-nav-width` and `--seam-side-nav-collapsed-width`, and class `side-nav--no-transition`. Task 6 uses the collapsed width.
- Produces, on `.side-nav-inner-wrapper`: classes `side-nav--expanded`, `side-nav--collapsed` and `side-nav--overlay`.

- [ ] **Step 1: Write the failing tests.**

```ts
// side-nav-css-length.spec.ts
expect(coerceSideNavCssLength(300, '260px')).toBe('300px')
expect(coerceSideNavCssLength('300', '260px')).toBe('300px')
expect(coerceSideNavCssLength('20rem', '260px')).toBe('20rem')
expect(coerceSideNavCssLength(null, '260px')).toBe('260px')
expect(coerceSideNavCssLength('', '260px')).toBe('260px')

// side-nav.component.spec.ts
it('exposes default widths')    // host style.getPropertyValue -> '260px' and '50px'
it('exposes custom widths')     // navWidth 320, navCollapsedWidth '4rem' -> '320px', '4rem'
it('sets state classes')        // desktop expanded, then collapsed; mobile collapsed also has side-nav--overlay
it('skips transitions at the breakpoint')          // isMobile.next(true), detectChanges -> host has side-nav--no-transition
it('never transitions with NoopAnimations')        // provide ANIMATION_MODULE_TYPE 'NoopAnimations' -> class always present
it('hides closed groups')       // closed group element has side-nav--group-collapsed
```

- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Replace the animations. Remove every `@angular/animations` import and trigger from both components.
  - **Desktop wrapper:** width is `var(--seam-side-nav-width, 260px)`, or the collapsed variable with `overflow-x: hidden`.
  - **Overlay wrapper:** `position: absolute; top: 0; bottom: 0; left: 0; z-index: 9999`. Bind width, height and transform to `expandWidth`, `expandHeight` and `expandOriginTransform` only in overlay mode. A `null` width or height falls back to today's defaults (`calc(100vw - 50px)`, `100%`).
  - **Wrapper transition:** `width 0.2s ease-in-out, transform 0.2s ease-in-out`.
  - **Backdrop:** it must stay in the document flow while visible, because it gives the overlay host its size, and take no space once hidden. Replace `_backdropHidden` with the nav's expanded state, and use a delayed size change instead of `display: none`:

```scss
.side-nav-backdrop {
  opacity: 1;
  transition: opacity 0.2s ease-in-out;

  &.side-nav-backdrop-hidden {
    opacity: 0;
    visibility: hidden;
    width: 0;
    height: 0;
    transition:
      opacity 0.2s ease-in-out,
      visibility 0s 0.2s,
      width 0s 0.2s,
      height 0s 0.2s;
  }
}
```

  - **Groups:** add classes `side-nav--group-collapsible` and, when closed, `side-nav--group-collapsed` to the item's group element. Wrap its items in `side-nav--group-inner`. The level-0 group gets neither.

```scss
.side-nav--group-collapsible {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  grid-template-rows: 1fr;
  transition:
    grid-template-rows 0.2s ease-in-out,
    visibility 0.2s;

  &.side-nav--group-collapsed {
    grid-template-rows: 0fr;
    visibility: hidden;
  }
}

.side-nav--group-inner {
  min-height: 0;
  overflow: hidden;
}
```

  - **Skipping:** `side-nav--no-transition` sets `transition: none !important` on the wrapper, backdrop, groups and toggle chevrons inside the nav. `_skipTransitions()` adds the class, then in the first animation frame after the next render forces a reflow (reads `offsetWidth`) and removes it. Removing it before the reflow would let the change animate. Call it for breakpoint changes. With `NoopAnimations` the class never comes off.
  - **Reduced motion:** apply the same rules under `@media (prefers-reduced-motion: reduce)`.
  - **Deprecated members:** keep `sideNavExpandStateChangeFn` working, and make `animateStart()` and `animateEnd()` do nothing. Mark all three `@deprecated Not used since the side nav moved to CSS transitions. Will be removed in the next major version.`
  - **Docs:** the comments on `navWidth`/`navCollapsedWidth` and `expandWidth`/`expandHeight` say which mode each applies to.
- [ ] **Step 4:** Run `npx jest --maxWorkers=2 side-nav`. Expected: PASS.
- [ ] **Step 5:** Add story `CustomWidths` (`navWidth` 320, `navCollapsedWidth` 72, no title items). Its play function expects a wrapper width of 320, clicks the toggle, and waits for 72 (±0.5). Run the story tests. Expected: PASS.
- [ ] **Step 6: Check mobile in a browser.** Open the `Basic` story 400px wide. Open and close the nav, with both the toggle and the backdrop. Expected: it slides and fades both ways. Once closed, the wrapper is off screen, the backdrop measures 0×0, and `document.elementFromPoint(200, 300)` is not inside the side nav. Then widen past the breakpoint: no animation.
- [ ] **Step 7:** Commit: `feat(side-nav): configurable widths using CSS transitions`.

---

### Task 6: Stop root icons moving

**Files:**
- Create: `side-nav-story-helpers.ts`
- Modify: `side-nav-item/side-nav-item.component.scss`, `side-nav.stories.ts`

**Interfaces:**
- Consumes: `--seam-side-nav-collapsed-width` from Task 5.
- Produces: `recordRootIconPositions(canvasElement: HTMLElement, action: () => void, durationMs?: number): Promise<{ x: number; y: number }[][]>`. It returns one array per root icon, holding its position before `action` and on every animation frame for `durationMs` (default 400). Root icons belong to top-level items only, and the helper stops at the first title.

Nested items also report `data-hier-level="0"` when collapsed, so find root items by the absence of an ancestor `seam-side-nav-item`, and collect them before `action` runs.

- [ ] **Step 1: Write the failing play test.** Add it to `Basic` and `CustomWidths`, for a collapse and then an expand:

```ts
for (const positions of await recordRootIconPositions(canvasElement, clickToggle)) {
  for (const { x, y } of positions) {
    expect(Math.abs(x - positions[0].x)).toBeLessThan(0.5)
    expect(Math.abs(y - positions[0].y)).toBeLessThan(0.5)
  }
}
```

Also expect the first root `link` icon, relative to the nav's left edge, to be at 12 in `Basic` and 23 in `CustomWidths` (±0.5).

- [ ] **Step 2:** Run the story tests. Expected: FAIL with a 4px difference in `Basic`.
- [ ] **Step 3:** In the item SCSS, give `.nav-link` this left padding in both states, and remove `padding-left` from `&__compact`. Comment that the offset must stay the same in both states, or icons shift on collapse.

```scss
padding-left: max(
  0px,
  calc((var(--seam-side-nav-collapsed-width, 50px) - 26px) / 2)
);
```

- [ ] **Step 4:** Run the story tests again. Expected: PASS. Then look at `Basic`, `Collapsed` and the item stories, and confirm that labels, badges and nested indents look right.
- [ ] **Step 5:** Commit: `fix(side-nav): stop icons shifting when the nav collapses`.

---

### Task 7: Persistence

**Files:**
- Create: `side-nav-preferences.ts`, `side-nav-preferences.service.ts`, `side-nav-preferences.service.spec.ts`
- Modify: `side-nav-tokens.ts`, `side-nav.component.ts`, `side-nav.stories.ts`
- Test: `side-nav.component.spec.ts`

**Interfaces:**
- Consumes: `groupChosen` and `restoreGroups` (Task 4), `_desktopExpanded` and `_setExpanded` (Task 3), `_skipTransitions` (Task 5).
- Produces, in `side-nav-tokens.ts`: `THESEAM_SIDE_NAV_PREFERENCES_ACCESSOR: InjectionToken<TheSeamPreferencesAccessor>`, `type TheSeamSideNavPersistState = 'nav' | 'groups' | 'both'`, and `SideNavConfig.persistState?: TheSeamSideNavPersistState`.
- Produces, in `side-nav-preferences.ts`:

```ts
export interface TheSeamSideNavPreferences extends TheSeamPreferencesBase {
  version: 1
  navExpanded?: boolean
  groups?: { [id: string]: boolean }
}
/** Unknown versions become empty. Values of the wrong type are dropped. */
export function sanitizeSideNavPreferences(value: unknown): TheSeamSideNavPreferences
```

- Produces `SideNavPreferencesService`, provided by `SideNavComponent` and not exported:

```ts
/**
 * Emits the saved preferences once, without anything chosen since connecting,
 * then completes. Completes without emitting when there is no accessor or the
 * load fails.
 */
connect(key: string): Observable<TheSeamSideNavPreferences>
disconnect(): void
saveNavExpanded(expanded: boolean): void
saveGroupExpanded(id: string, expanded: boolean): void
```

- Produces, on `SideNavComponent`: inputs `preferencesKey: string | undefined | null` and `persistState: TheSeamSideNavPersistState | undefined | null`. `persistState` falls back to the config, then to `'both'`.

- [ ] **Step 1: Write the failing service tests** with a fake accessor whose `get` returns a controllable `Subject`.

```ts
it('emits saved preferences once, and not again after a save')
it('writes nothing before the load succeeds')
it('merges choices made while loading and saves once when loaded')
//   saved { navExpanded: true, groups: { a: true, b: true } }; before loading: saveGroupExpanded('a', false)
//   -> emits { version: 1, navExpanded: true, groups: { b: true } }
//   -> one update: { version: 1, navExpanded: true, groups: { a: false, b: true } }
it('keeps saved ids and navExpanded it was not asked to change')
it('does not save after a failed load')              // get errors: connect completes, saves do nothing
it('starts again when connected with a new key')     // after a failure, connect('k2') loads and saves to k2
it('does not throw when the accessor throws synchronously') // both get and update
it('replaces unparseable or unknown-version values on the next save') // 'not json', '{"version":99}'
it('ignores a bad shape')                            // '{"version":1,"groups":null}', '{"version":1,"groups":{"a":"yes","b":true}}' -> { b: true }
it('does nothing without an accessor')
```

- [ ] **Step 2:** Run `npx jest --maxWorkers=2 side-nav-preferences`. Expected: FAIL because the module is missing.
- [ ] **Step 3:** Implement on top of `TheSeamPreferencesManagerService`: `preferences(key, accessor, { version: 1 })` with `take(1)`, then keep the record in memory and write the whole record with `update(key, record)`. Never re-read after a save. Pass the app's accessor itself to the manager, because it rejects a different accessor object for the same key.
- [ ] **Step 4:** Run again. Expected: PASS.
- [ ] **Step 5: Write the failing component tests** with a localStorage-like synchronous accessor, unless noted.

```ts
it('restores the nav and groups')                              // saved false and { g: true }, [expanded] true -> collapsed, g open
it('restores after a late load without animating')             // Subject accessor; after next() and detectChanges -> side-nav--no-transition
it('saves user and app choices')                               // toggle(), expandGroup('g') -> both in the last update
it('does not save the expanded input, route changes or groups without an id')
it('does not save nav expansion on mobile, but saves groups')
it('applies saved nav expansion when returning from mobile')   // mobile load, saved false, then desktop -> false
it("reads and writes only the nav with persistState 'nav'")    // saved groups not applied, but kept in the next update
it("reads and writes only groups with persistState 'groups'")  // the mirror case
it('uses persistState from the config, and the input over it')
it('does nothing without a preferencesKey')                    // get never called
it('does not cause an expression-changed error when a parent binds expanded and toggleExpand')
//   host: [expanded]="open" (toggleExpand)="open = $event", open = true, saved false
//   -> fixture.detectChanges() doesn't throw; after whenStable(), host.open is false
```

- [ ] **Step 6:** Run. Expected: FAIL.
- [ ] **Step 7:** Wire the component. Connect in `ngOnInit`, and again when `preferencesKey` changes. A `null` key disconnects.
  - **Nav:** `expand()`, `collapse()` and `toggle()` save when not in overlay mode. The `expanded` setter doesn't. In overlay mode a restored value only sets `_desktopExpanded`.
  - **Groups:** save from `groupChosen` when the item has an `id`. Restore through `restoreGroups`.
  - **Timing:** call `_skipTransitions()` before applying. When restoring during `ngOnInit`, apply the state immediately but emit `toggleExpand` in a microtask, so a bound parent isn't changed in the middle of its own check.
- [ ] **Step 8:** Add story `Persisted`, using a small localStorage accessor defined in the story file and key `story-side-nav`. Its play function removes the stored value, opens a group, and expects the stored JSON to contain that id as `true`.
- [ ] **Step 9:** Run `npx jest --maxWorkers=2 side-nav` and the story tests. Expected: PASS.
- [ ] **Step 10:** Commit: `feat(side-nav): optionally persist nav and group expansion`.

---

### Task 8: Final verification and PR notes

- [ ] **Step 1:** Run `npm run lint`, `npm run build:ui-common` and `npx jest --maxWorkers=2 framework`. Expected: all succeed. The build sometimes exits with 127 and no error. Rerun it once before investigating.
- [ ] **Step 2:** Run `grep -rn "@angular/animations" projects/ui-common/framework/side-nav --include=*.ts`. Expected: no matches. Stories may still use `@angular/platform-browser/animations`.
- [ ] **Step 3:** Open the `base-layout` stories that contain a side nav, at desktop width and at 400px. Confirm that opening, closing and crossing the breakpoint work.
- [ ] **Step 4:** Draft the PR description, titled `feat(side-nav): configurable widths, group control and persistence`. Don't push or open the PR until the user asks. It must say:
  - expanded icons and labels move 4px left in every app, and **this needs a visual sign-off before merging to `master`**
  - apps passing `[expanded]="false"` will now start collapsed on desktop
  - top-level `activeNavigatable` works again
  - the story tests that guard icon positions don't run in CI
