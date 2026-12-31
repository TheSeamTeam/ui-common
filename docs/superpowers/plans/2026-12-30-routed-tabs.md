# Routed Tabs Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add `@theseam/ui-common/tabs`: a themeable nav of router links whose active tab comes from the URL, with an optional layout that non-routed tabs will reuse.

**Architecture:** Pages write their own `<a routerLink>` elements. A tab directive wraps Angular's `RouterLinkActive`, and a nav component handles direction and overflow. A layout component places the nav beside a panel and shares its direction through a token, which the panel resets for anything nested inside it. Global stylesheets driven by `$seam-tabs-*` Sass variables provide the look.

**Tech Stack:** Angular 20 signals, Angular Router, SCSS on Bootstrap 4.6, OverlayScrollbars 1.x through `@theseam/ui-common/scrollbar`, Jest, Storybook 9.

**Spec:** `docs/superpowers/specs/2026-12-30-routed-tabs-design.md`. Read it first. It holds the variable table, the precedence rules and the reasons behind them.

## Global Constraints

- Paths are relative to `projects/ui-common/tabs/` unless they start with `projects/`, `docs/` or a root file name.
- New classes are standalone, `OnPush`, and use `inject()` and signal inputs. Exported types use the `TheSeam` prefix. Private members, and members public only for the template, start with `_`.
- No new dependencies. `tabs` must not import from `tabbed`.
- No behavior or style change to `seam-tabbed`.
- Stylesheets never pass a `$seam-tabs-*` value to a Sass color function, Sass math or `@if`. Use CSS `calc()`. Zero lengths are `0px`.
- `nav[seamRoutedTabs]` needs an `eslint-disable-next-line @angular-eslint/component-selector` comment.
- Run Jest as `npx jest --maxWorkers=2 "ui-common.tabs"`. A bare `npx jest` can run out of memory.
- Story tests need Storybook, which the developer runs on port 6007. From Git Bash, `cd /c/Users/mark.berry/dev_home/git/TheSeam.UiCommon` (uppercase drive, or no tests are found), then `npm run test-storybook -- tabs`. If it can't connect, ask before starting Storybook.
- This repo is public. Invent all fixture values.
- Commits are conventional commits ending with the literal line `Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`. Copy it exactly, even if you are a different model.
- Work on branch `marklb/routed-tabs`, created from `master`.

## Review Focus

1. **A tab appears after its route is already open** (a permission resolves late). It is active as soon as it renders. Task 2.
2. **A guard blocks leaving the current page.** The highlight stays on the current tab. Task 2.
3. **A tab's link goes from `null` to a real route.** It becomes clickable and loses its disabled state. Task 2.
4. **Direction changes from horizontal to vertical and back.** The scrollbar is removed and restored, and every tab is still there, in order. Tasks 3 and 5.
5. **A conditional tab appears after the overlay scrollbar has moved the nav's DOM.** It lands in its template position. Task 5.

## File Structure

| File | Responsibility |
| --- | --- |
| `ng-package.json`, `public-api.ts` | Entry point |
| `tabs-config.ts` | Types, config token, `provideTheSeamTabs` |
| `tabs-layout/tabs-layout-token.ts` | Token a nav uses to find its layout |
| `tabs-layout/tabs-layout.component.ts/.scss` | Layout and panel placement |
| `tabs-layout/tabs-panel.directive.ts` | Panel host, resets the token |
| `routed-tabs/routed-tabs.component.ts/.html` | Nav: direction, overflow, scrolling |
| `routed-tabs/routed-tab.directive.ts` | Active and disabled state of one link |
| `styles/_tabs.scss` | Nav and tab rules, for non-routed tabs to reuse |
| `styles/_variables.scss`, `styles/_utilities.scss`, `_tabs-theme.scss` | Theme |
| `testing/` | Harnesses |
| `routed-tabs/routed-tabs.stories.ts` | Stories |
| `stories/` | Story-only theme |
| `README.md` | Consumer docs |

---

### Task 1: Entry point, config, layout and nav direction

**Files:**
- Create: `ng-package.json` and `public-api.ts` (copy the shape of `projects/ui-common/tabbed/`), `tabs-config.ts`, the `tabs-layout/` files, `routed-tabs/routed-tabs.component.ts/.html`
- Test: `tabs-layout/tabs-layout.component.spec.ts`

**Interfaces (produces):**

```ts
export type TheSeamTabsDirection = 'horizontal' | 'vertical'
export type TheSeamTabsOverflow = 'scroll' | 'wrap'
export interface TheSeamTabsConfig {
  direction?: TheSeamTabsDirection
  overflow?: TheSeamTabsOverflow
}
export const THE_SEAM_TABS_CONFIG: InjectionToken<TheSeamTabsConfig> // root default {}
export function provideTheSeamTabs(config: TheSeamTabsConfig = {}): EnvironmentProviders

// tabs-layout-token.ts
export interface TheSeamTabsLayoutAccessor {
  readonly resolvedDirection: Signal<TheSeamTabsDirection>
}
export const THE_SEAM_TABS_LAYOUT: InjectionToken<TheSeamTabsLayoutAccessor | null>

// TheSeamTabsLayoutComponent, selector 'seam-tabs-layout'
readonly direction: InputSignal<TheSeamTabsDirection | undefined | null>
readonly resolvedDirection: Signal<TheSeamTabsDirection>

// TheSeamTabsPanelDirective, selector '[seamTabsPanel]'

// TheSeamRoutedTabsComponent, selector 'nav[seamRoutedTabs]'
readonly direction: InputSignal<TheSeamTabsDirection | undefined | null>
readonly overflow: InputSignal<TheSeamTabsOverflow | undefined | null>
readonly resolvedDirection: Signal<TheSeamTabsDirection>
readonly resolvedOverflow: Signal<TheSeamTabsOverflow>
```

Host classes:
- layout: `seam-tabs-layout` and `seam-tabs-layout--{direction}`
- panel: `seam-tabs-panel`
- nav: `seam-tabs`, `seam-tabs--{direction}`, `seam-tabs--{overflow}` (horizontal only), and `seam-tabs--in-layout` when it has a layout

- [ ] **Step 1:** Create the branch. Commit the spec and this plan as `docs(tabs): add routed tabs design and plan`.
- [ ] **Step 2: Write the failing tests.** Read direction from the nav's host classes.

| Test | Setup | Expected |
| --- | --- | --- |
| built-in default | nav alone | `--horizontal`, `--scroll` |
| config default | nav alone, `provideTheSeamTabs({ direction: 'vertical' })` | `--vertical`, no overflow class |
| input beats config | same config, `direction="horizontal"` | `--horizontal` |
| `null` input uses config | same config, `[direction]="null"` | `--vertical` |
| overflow input beats config | `provideTheSeamTabs({ overflow: 'wrap' })`, `overflow="scroll"` | `--scroll` |
| layout beats nav input | layout `vertical`, nav `horizontal` | nav `--vertical`, `--in-layout` |
| layout without input uses config | config `vertical` | layout and nav `--vertical` |
| nested nav ignores outer layout | outer layout `vertical`, second nav inside its `seamTabsPanel` | inner nav `--horizontal`, no `--in-layout` |
| changing layout direction | set `vertical`, then `horizontal` | nav follows, and a component inside the panel is the same instance |

- [ ] **Step 3:** Run them. Expected: FAIL, modules not found.
- [ ] **Step 4: Implement.** The layout provides `THE_SEAM_TABS_LAYOUT` with `useExisting`. The panel provides it with `useValue: null`, so routed pages, which inherit the outlet's injector, don't find the outer layout. The nav injects it with `{ optional: true }`. The layout template is `<ng-content />`. The nav template is:

```html
<div class="seam-tabs__scroll">
  <div class="seam-tabs__list"><ng-content /></div>
</div>
```

Keep both elements. The overlay scrollbar moves its host's children, and `seam-tabs__list` gives the projected links a parent that never changes.
- [ ] **Step 5:** Run the tests and `npx eslint projects/ui-common/tabs`. Expected: PASS, no errors.
- [ ] **Step 6:** Commit `feat(tabs): add tabs layout and config`.

### Task 2: Routed tab

**Files:**
- Create: `routed-tabs/routed-tab.directive.ts`
- Modify: `public-api.ts`
- Test: `routed-tabs/routed-tab.directive.spec.ts`

**Interfaces:**
- Consumes: Task 1's components.
- Produces:

```ts
// TheSeamRoutedTabDirective, selector 'a[seamRoutedTab]', exportAs 'seamRoutedTab'
readonly isActive: Signal<boolean>
readonly element: HTMLAnchorElement
// host directive RouterLinkActive, exposing only the routerLinkActiveOptions input
```

Host classes: `seam-tabs__tab`, `seam-tabs__tab--active`, `seam-tabs__tab--disabled`.

- [ ] **Step 1: Write the failing tests** with `provideRouter`, `provideLocationMocks` and `RouterTestingHarness`. Call `TestBed.inject(Router).setUpLocationChangeListener()` so Back works. Routes: `profile` (the page, with tabs in a layout and its own outlet) with children `''` (overview), `security`, `security/history` and `logo`. The Overview tab uses `routerLink="./"`.

| Test | Expected |
| --- | --- |
| load `/profile/security` | only Security is active, with `aria-current="page"`; `isActive()` is true |
| click Logo | URL is `/profile/logo`, only Logo is active, Security has no `aria-current` |
| click Logo, then `Location.back()` | only Security is active |
| load `/profile/security/history` | Security is active |
| load `/profile/security` with Overview at default options | Overview is also active (documents the need for exact matching) |
| Overview with `EXACT_PATH` (below), load `/profile/security` | Overview is not active |
| Overview with `EXACT_PATH`, load `/profile?page=2` | Overview is active |
| load a sibling route with no tab | no tab is active |
| Logo wrapped in `@if`, enabled after loading `/profile/logo` | Logo is active once rendered |
| `canDeactivate` returns `false` on `security`, click Logo | Security stays active |
| `[routerLink]="null"` | no `href`, `aria-disabled="true"`, disabled class, not active |
| that link then set to `'logo'` | `href` present, no `aria-disabled`, clicking navigates |

```ts
const EXACT_PATH: IsActiveMatchOptions = {
  paths: 'exact',
  queryParams: 'ignored',
  matrixParams: 'ignored',
  fragment: 'ignored',
}
```

- [ ] **Step 2:** Run them. Expected: FAIL.
- [ ] **Step 3: Implement.** Set `ariaCurrentWhenActive = 'page'` on the injected `RouterLinkActive`, and feed `isActive` from `isActiveChange`. Inject `RouterLink` with `{ self: true }` and not optional: a page that forgets to import `RouterLink` should get an error, not a dead link. A tab is disabled when `routerLink.urlTree` is `null`. Read that in the host bindings, because it isn't a signal.
- [ ] **Step 4:** Run the tests and lint. Expected: PASS.
- [ ] **Step 5:** Commit `feat(tabs): add routed tabs driven by the URL`.

### Task 3: Overflow scrolling

**Files:**
- Modify: `routed-tabs/routed-tabs.component.ts/.html`
- Test: `routed-tabs/routed-tabs.component.spec.ts`

**Interfaces:**
- Consumes: `TheSeamRoutedTabDirective.isActive` and `.element`; `TheSeamOverlayScrollbarDirective` and `TheSeamOverlayScrollbarsService` from `@theseam/ui-common/scrollbar`.

- [ ] **Step 1: Write the failing tests**, replacing `TheSeamOverlayScrollbarsService` with a fake that tracks which elements are initialized and returns an instance with `scroll: jest.fn()`.

| Test | Expected |
| --- | --- |
| horizontal, `scroll` | `.seam-tabs__scroll` is initialized with `sizeAutoCapable: true`, `overflowBehavior: { x: 'scroll', y: 'hidden' }` and `scrollbars: { autoHide: 'leave' }` |
| horizontal, `wrap` | not initialized |
| vertical | not initialized |
| horizontal → vertical → horizontal | destroyed, then initialized again; tab labels keep their order |
| initial active tab | `scroll` called with `{ el: <active link>, scroll: { x: 'ifneeded', y: 'never' }, block: 'nearest' }` |
| navigate to another tab | `scroll` called with the new link |
| no active tab, or `wrap` | `scroll` not called |

- [ ] **Step 2:** Run them. Expected: FAIL.
- [ ] **Step 3: Implement.** Put the overlay directive on `.seam-tabs__scroll`:

```html
[seamOverlayScrollbar]="_scrollbarOptions"
[overlayScrollbarEnabled]="_scrollEnabled()"
```

Keep the options binding first, because enabling initializes the scrollbar straight away with whatever options it has. `sizeAutoCapable: true` is needed because the library default is `false`, which is for hosts with a fixed height. Find the tabs with `contentChildren(TheSeamRoutedTabDirective, { descendants: true })`, and scroll from an `afterRenderEffect` that reads the active tab and `_scrollEnabled()`. Don't use `Element.scrollIntoView`, which also scrolls the page.
- [ ] **Step 4:** Run the tests and lint. Expected: PASS.
- [ ] **Step 5:** Commit `feat(tabs): keep the active tab in view when tabs overflow`.

### Task 4: Styles and theme

**Files:**
- Create: `styles/_variables.scss`, `styles/_utilities.scss`, `styles/_tabs.scss`, `tabs-layout/tabs-layout.component.scss`, `routed-tabs/routed-tabs.component.scss`, `_tabs-theme.scss`
- Modify: both components (`styleUrls`, `ViewEncapsulation.None`), `projects/ui-common/ng-package.json`, `angular.json`
- Test: `styles/tabs-theme.spec.ts`

- [ ] **Step 1: Write the failing test.** Read every `$seam-tabs-*` name from `styles/_variables.scss`, build SCSS that sets each to `var(--<name>, 1px)` and imports `projects/ui-common/tabs/tabs-theme` inside `.story-theme { }`, and compile it. Run the CLI in a child process, because Jest's jsdom environment resolves Sass's browser build:

```ts
execFileSync(process.execPath, [
  resolve(root, 'node_modules/sass/sass.js'),
  '--stdin', '--quiet', '--load-path=.', '--load-path=node_modules',
], { input: scss, cwd: root, encoding: 'utf8' })
```

Assertions: the variable names equal the 28 in the spec's table; the compile succeeds; the output contains `var(--<name>` for every variable, which also proves each one is used.
- [ ] **Step 2:** Run it. Expected: FAIL.
- [ ] **Step 3: Add the variables** with the spec's names and defaults, all `!default`. `_utilities.scss` follows `projects/ui-common/guide/styles/_utilities.scss`. `_tabs-theme.scss` imports the utilities, then both component stylesheets. `routed-tabs.component.scss` imports the utilities and `styles/_tabs.scss`.
- [ ] **Step 4: Write the rules.** What needs deciding:
  - **Layout:** a column when horizontal, a row when vertical. The panel gets `flex: 1 1 auto; min-width: 0; min-height: 0`.
  - **Scoping:** use child combinators from a host's own state class (`.seam-tabs-layout--vertical > .seam-tabs`), so nested tabs are never matched.
  - **Tab borders:** no border on the edge facing the panel. Neighbors overlap by the border width, so there is one line between them; the offset between tabs is `calc(#{$seam-tabs-gap} - #{$seam-tabs-border-width})`. Only the outer corners of the first and last tab are rounded, as in `seam-tabbed`.
  - **Joining the panel:** an `--in-layout` nav is shifted over the panel by `calc(-1 * #{$seam-tabs-panel-border-width})` with a higher `z-index`. Inactive tabs stop short by the same amount, so the panel's border shows below them. The active tab covers it with its own background. Because the nav itself moves, the overlap isn't clipped by the scroll container.
  - **Wrapped rows:** only the last row overlaps the panel. Rows never reorder.
  - **Indicator:** an absolutely positioned `::after` on the active tab, so it adds no size.
  - **Divider:** a line on the list's panel-facing edge, below the indicator. The list is at least as wide as the nav and grows with its tabs, so the line covers the scrolled width.
  - **Links:** no underline in any state. `:focus-visible` uses `$seam-tabs-focus-outline` with a negative `outline-offset`, so it isn't clipped.
  - **Hover** doesn't apply to active or disabled tabs.
- [ ] **Step 5: Register the assets.** In `projects/ui-common/ng-package.json`, add `{ "glob": "**/*.scss", "input": "tabs", "ignore": ["stories/**"], "output": "tabs" }`. Add the matching entry, without `ignore`, beside `guide` in both Storybook targets in `angular.json`.
- [ ] **Step 6:** Run the tests and lint. Expected: PASS.
- [ ] **Step 7:** Commit `feat(tabs): add tabs theme variables`.

### Task 5: Harnesses and stories

**Files:**
- Create: `testing/routed-tab.harness.ts`, `testing/routed-tabs.harness.ts`, `testing/index.ts`, `routed-tabs/routed-tabs.stories.ts`, `stories/story-underline-theme.component.ts/.scss`
- Modify: `public-api.ts` (export `./testing`, as `buttons` does)

**Interfaces (produces):**

```ts
class TheSeamRoutedTabHarness extends ContentContainerComponentHarness {
  static hostSelector = 'a[seamRoutedTab]'
  static with(options?: { text?: string | RegExp; active?: boolean }): HarnessPredicate<TheSeamRoutedTabHarness>
  getText(): Promise<string>
  getHref(): Promise<string | null>
  isActive(): Promise<boolean>   // aria-current === 'page'
  isDisabled(): Promise<boolean> // aria-disabled === 'true'
  click(): Promise<void>
}
class TheSeamRoutedTabsHarness extends ComponentHarness {
  static hostSelector = 'nav[seamRoutedTabs]'
  static with(options?: BaseHarnessFilters): HarnessPredicate<TheSeamRoutedTabsHarness>
  getTabs(filter?): Promise<TheSeamRoutedTabHarness[]>
  getActiveTab(): Promise<TheSeamRoutedTabHarness | null>
  getDirection(): Promise<TheSeamTabsDirection>
}
```

- [ ] **Step 1:** Write the harnesses, then switch the click, active and disabled checks in Task 2's spec to them. Run Jest. Expected: PASS.
- [ ] **Step 2: Write the stories**, titled `Tabs/Routed`. Follow `projects/ui-common/breadcrumbs/stories/breadcrumbs-resolver.stories.ts`: `provideLocationMocks()` and `provideRouter(...)` in `applicationConfig`, the `initialUrlFromArgs({ argName: 'route' })` decorator, `routesArgType([...])` for the control, and `props: { ...args }`, which the decorator needs. Add `direction` and `overflow` controls.

| Story | `play` checks |
| --- | --- |
| `Horizontal` | starts on `route`; clicking a tab activates it and shows its page |
| `Vertical` | same, and the panel is to the right of the nav |
| `Underline` | tab border widths compute to `0px`; the active tab's indicator is `3px` |
| `ScrollOverflow` (12 tabs, 400px wide, last tab active) | the active tab is inside the nav's visible area; the page hasn't scrolled |
| `WrapOverflow` (same tabs) | more than one row; tab order unchanged |
| `ConditionalTab` | toggling the middle tab on puts it between its neighbors |
| `DirectionChange` | horizontal → vertical → horizontal keeps all tabs in order, and text typed into the routed page survives |
| `ExactMatch` | at `/profile?page=2` Overview is active; at `/profile/security` it isn't |
| `WithoutLayout` | clicking navigates |
| `Nested` | outer vertical, inner horizontal; the inner nav reports `horizontal` |
| `BesideTabbed` | none; new tabs next to `seam-tabbed` for comparison |

The `Underline` theme component uses `ViewEncapsulation.None` and an SCSS file that sets the spec's underline variables and imports `tabs-theme`, all inside `.story-underline`.
- [ ] **Step 3:** Run `npm run test-storybook -- tabs`. Expected: PASS.
- [ ] **Step 4: Check by eye** and save screenshots for the review: `BesideTabbed` in both directions, `ScrollOverflow`, `WrapOverflow` and `Underline`. The default look matches `seam-tabbed`, the active tab joins the panel with no line, and the scrollbar doesn't change the nav's height.
- [ ] **Step 5:** Commit `feat(tabs): add routed tabs harnesses and stories`.

### Task 6: Deprecations, docs and published build

**Files:**
- Create: `README.md`
- Modify: `projects/ui-common/tabbed/tabbed.component.ts`, `projects/ui-common/tabbed/tabbed-models.ts`, `projects/ui-common/tabbed/tabbed-item/tabbed-item.component.ts`

- [ ] **Step 1:** Add `@deprecated Use routed tabs (nav[seamRoutedTabs]) from @theseam/ui-common/tabs instead.` as JSDoc to `onlyRouteContent` and to both `contentFromRoute` declarations. Change nothing else in `tabbed`. In JSDoc, put the selector and package name in backticks.
- [ ] **Step 2: Write the README:** usage with and without the layout; importing `RouterLink`; `provideTheSeamTabs`; the precedence rules; `EXACT_PATH` for a parent-route tab; `redirectTo` for a default tab; not adding `routerLinkActive`; `[routerLink]="null"`; the variable table; importing the theme inside the app's theme block; the underline look; a per-page look through `var()`; `0px`, not `0`; and before/after examples for an `onlyRouteContent` page and an outlet-per-tab page.
- [ ] **Step 3:** Run `npm run build:ui-common`. If it exits 127 with no error, rerun it, which is a known intermittent failure. Expected: success, with `dist/ui-common/tabs/_tabs-theme.scss`, `tabs/styles/` and the tabs type declarations present, and no `tabs/stories`.
- [ ] **Step 4:** Repeat Task 4's compile by hand against `dist/ui-common/tabs/tabs-theme`. Expected: success. This proves the relative imports survive packaging.
- [ ] **Step 5:** Run `npx jest --maxWorkers=2` and `npm run lint`. Expected: no new failures or errors.
- [ ] **Step 6:** Commit `docs(tabs): document routed tabs and deprecate seam-tabbed route content`.
