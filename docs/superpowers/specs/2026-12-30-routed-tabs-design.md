# Routed Tabs: Design

Date: 2026-12-30
Code: `projects/ui-common/tabs` (new), `projects/ui-common/tabbed` (deprecations)

This covers step 1 of three, each its own PR:

1. **Routed tabs**, the parts shared with non-routed tabs, and deprecations.
2. **Non-routed tabs** (outlined under Later steps).
3. **Datatable state restore** (outlined under Later steps).

## Intent

`seam-tabbed` tried to cover routed and non-routed tabs in one component. Its
problems can't be fixed for one use without breaking another. New tab
components will replace it, and it will be deprecated and removed if switching
the apps over goes well.

Older ui-common components deliberately limited customization. That now holds
apps back, so anything reasonable to adjust should be adjustable: Sass theme
variables for looks, and a `provide*` function for app-wide preferences.

## Goals

1. A nav of router links whose active tab comes only from the URL, so refresh,
   Back and shared links work.
2. The page supplies its own `<router-outlet>`.
3. Horizontal and vertical directions.
4. Sass theme variables that accept CSS `var()` values, able to produce an
   underline look with no boxes.
5. App-wide defaults through `provideTheSeamTabs()`.
6. Layout, theme and config that step 2 can use without renaming anything.
7. `onlyRouteContent` and `contentFromRoute` deprecated, still working.

## Non-goals

- Non-routed tabs, `keepAlive`, query param sync and datatable state.
- Any behavior or style change to `seam-tabbed`.
- Migrating the apps, which live in other repos.
- Tab roles or arrow keys on routed tabs. They are navigation links.
- An `activeChange` output. The router's own events cover it.

## Anti-goals

- Selected-tab state held anywhere but the URL.
- Restating `routerLink`'s options as inputs of our own.
- Theme rules that need `!important` or `::ng-deep` to override.

## How it works today

- With `onlyRouteContent`, clicking a tab navigates, but the highlight follows
  `selectedTab$`, which only clicks and `activeTabName` change. The highlight
  is missing after a refresh and stale after Back.
- Three app profile pages use `onlyRouteContent`. No local app uses
  `contentFromRoute`.
- Ten more pages put a `<router-outlet>` in each tab. Nine of them carry a
  workaround that reads the child route and navigates on `tabChanged`.
- 14 app stylesheets repeat a similar `::ng-deep` override of the tab styles:
  smaller padding, no minimum width, normal weight, different backgrounds.

## Approaches

**A. Directives on the page's own links (chosen by the user).** The page writes
`<a seamRoutedTab routerLink="...">`. Every `routerLink` option, `@if`, icons
and badges work as usual. Cost: slightly more markup than a label input.

**B. `<seam-routed-tab path label>`.** Closest to `seam-tabbed`, but has to
re-expose each `routerLink` option.

**C. An `[items]` array.** Compact, but conditional tabs and custom tab content
become awkward.

## Design

### Usage

```html
<seam-tabs-layout direction="vertical">
  <nav seamRoutedTabs aria-label="Profile">
    <a seamRoutedTab routerLink="security">Security</a>
    @if (canEditLogo()) {
      <a seamRoutedTab routerLink="logo">Logo</a>
    }
  </nav>
  <div seamTabsPanel><router-outlet /></div>
</seam-tabs-layout>
```

The layout and panel are optional: `nav[seamRoutedTabs]` also works alone. The
panel is only supported inside a layout.

### Public API

Entry point `@theseam/ui-common/tabs`. Everything is standalone, `OnPush`, and
uses signal inputs.

| Selector | Class | API |
| --- | --- | --- |
| `seam-tabs-layout` | `TheSeamTabsLayoutComponent` | `direction` |
| `[seamTabsPanel]` | `TheSeamTabsPanelDirective` | none |
| `nav[seamRoutedTabs]` | `TheSeamRoutedTabsComponent` | `direction`, `overflow` |
| `a[seamRoutedTab]` | `TheSeamRoutedTabDirective` | `routerLinkActiveOptions`, readonly `isActive` signal, exported as `seamRoutedTab` |

```ts
type TheSeamTabsDirection = 'horizontal' | 'vertical'
type TheSeamTabsOverflow = 'scroll' | 'wrap'

interface TheSeamTabsConfig {
  direction?: TheSeamTabsDirection
  overflow?: TheSeamTabsOverflow
}

function provideTheSeamTabs(config?: TheSeamTabsConfig): EnvironmentProviders
```

`seam-tabbed` already exports a `TheSeamTabsDirection`. The new one is declared
separately so `tabs` never depends on an entry point due for removal.

### Input precedence

- `direction` on a layout: its input, then the config, then `horizontal`.
- `direction` on a nav inside a layout: always the layout's. The nav's own
  input is ignored, so the two can't disagree.
- `direction` on a nav alone: its input, then the config, then `horizontal`.
- `overflow`: the nav's input, then the config, then `scroll`.

A nav belongs to a layout only when it is in that layout's own content and
outside its panel. Routed pages inherit the outlet's injector, so a plain
`inject()` of the layout would also find the outer layout from a page shown in
its panel. Tabs nested that way must use their own direction, and the outer
tabs' styles must not reach them.

All of them can change while displayed. Profile pages switch direction at a
breakpoint, and that must not recreate the routed content.

### Active tab

`TheSeamRoutedTabDirective` uses Angular's `RouterLinkActive` as a host
directive, forwarding `routerLinkActiveOptions`. The active link gets the
active class and `aria-current="page"`.

- Default matching is Angular's (`exact: false`), so child routes keep their
  tab active.
- A tab linking to the parent route (`routerLink="./"`) matches every sibling,
  so it needs an exact path match. Recommend
  `{ paths: 'exact', queryParams: 'ignored', matrixParams: 'ignored', fragment: 'ignored' }`
  rather than `{ exact: true }`, which also compares query params and would
  lose the highlight at `/profile?page=2`. Document this and show it in a story.
- If no tab matches the URL, no tab is active. Default tabs come from a
  `redirectTo` in the app's routes.
- Pages must not add `routerLinkActive` to the same link, because the directive
  would match twice. Document this.

### Unavailable tabs

There is no `disabled` input. `[routerLink]="null"` makes Angular remove the
`href`, so the link can't be focused or followed. Tabs without an `href` use
the disabled styles and get `aria-disabled="true"`.

### Overflow

`overflow` only affects horizontal tabs.

- `scroll`: tabs stay on one line and the nav scrolls. When a tab becomes
  active, including on load, the nav scrolls just enough to show it. Only the
  nav may scroll, never the page. It scrolls again when the nav is resized or its
  tabs change size, but not when the user scrolls. Scrolling uses the library's overlay
  scrollbar (`@theseam/ui-common/scrollbar`).
- `wrap`: tabs wrap onto more lines.

### Layout

Horizontal places the nav above the panel; vertical places it to the left. The
panel fills the remaining space and must be able to shrink, so a wide datatable
scrolls inside it instead of widening the page. The layout has no router
knowledge.

The panel uses `overflow: auto`, not the library's overlay scrollbar.
OverlayScrollbars 1.x treats a panel in a flex row as having a fixed height, so
in vertical layouts the panel is as tall as the tabs instead of its content. A
page can add `seamOverlayScrollbar` to the panel when the layout has a height.

### Right-to-left

Styles use logical properties, so tabs mirror under `dir="rtl"`. The nav works
out its own scroll position, because the `scroll({ el })` of OverlayScrollbars
1.x goes to the wrong place in right-to-left layouts.

### Styles

This follows the *Secondary Entry Point Styles* pattern: `styles/_variables.scss`,
`styles/_utilities.scss` and `_tabs-theme.scss`. Components use
`ViewEncapsulation.None`. The theme file imports the component stylesheets, so
an app sets variables and imports the theme inside its theme block, as it does
for `widget`. That nesting is what makes app values win over the defaults.

Add the asset entry in `projects/ui-common/ng-package.json`, and match how
`angular.json` lists the other features.

Variables, with defaults that match `seam-tabbed`:

| Variable | Default |
| --- | --- |
| `$seam-tabs-font-size` | `10pt` |
| `$seam-tabs-font-weight` | `normal` |
| `$seam-tabs-padding` | `0.5rem 1.5rem` |
| `$seam-tabs-min-width` | `130px` |
| `$seam-tabs-max-width` | `none` |
| `$seam-tabs-text-align` | `start` |
| `$seam-tabs-white-space` | `nowrap` |
| `$seam-tabs-gap` | `0px` |
| `$seam-tabs-color` | `$body-color` |
| `$seam-tabs-bg` | `$white` |
| `$seam-tabs-hover-color` | `$seam-tabs-color` |
| `$seam-tabs-hover-bg` | `$seam-tabs-bg` |
| `$seam-tabs-active-color` | `$primary` |
| `$seam-tabs-active-bg` | `$light` |
| `$seam-tabs-active-font-weight` | `bold` |
| `$seam-tabs-disabled-color` | `$text-muted` |
| `$seam-tabs-border-width` | `$border-width` |
| `$seam-tabs-border-color` | `$border-color` |
| `$seam-tabs-border-radius` | `$border-radius` |
| `$seam-tabs-indicator-size` | `0px` |
| `$seam-tabs-indicator-color` | `$primary` |
| `$seam-tabs-divider-width` | `0px` |
| `$seam-tabs-divider-color` | `$border-color` |
| `$seam-tabs-focus-outline` | `2px solid $primary` |
| `$seam-tabs-panel-bg` | `$light` |
| `$seam-tabs-panel-padding` | `0px` |
| `$seam-tabs-panel-border-width` | `$seam-tabs-border-width` |
| `$seam-tabs-panel-border-color` | `$seam-tabs-border-color` |
| `$seam-tabs-panel-border-radius` | `$seam-tabs-border-radius` |

- **Indicator:** a bar on the active tab's edge nearest the panel: bottom when
  horizontal, right when vertical. It must not change the tab's size.
- **Divider:** a line along the whole nav on that same edge, for looks without
  a panel border.
- **Boxed look:** the active tab joins the panel with no line between them, in
  both directions and both overflow modes. When wrapped tabs span several rows,
  only the row next to the panel joins it. An active tab on another row keeps
  its active colors and indicator, and rows never reorder. The active tab covers
  the panel's border, so its background must be opaque when there is one.

**`var()` safety.** Any variable may hold a `var()`, so stylesheets must not
pass them to Sass color functions, Sass math or Sass conditionals. Use CSS
`calc()`. Lengths used in `calc()` need a unit, so document `0px`, not `0`.

Underline look:

```scss
$seam-tabs-border-width: 0px;
$seam-tabs-bg: transparent;
$seam-tabs-active-bg: transparent;
$seam-tabs-panel-bg: transparent;
$seam-tabs-indicator-size: 3px;
$seam-tabs-indicator-color: var(--brand, #{$primary});
$seam-tabs-divider-width: 1px;
```

Sass variables apply to the whole app. An app that wants a page to differ sets
a variable to a `var()` and changes that custom property on the page.

### Deprecations

Add `@deprecated` JSDoc naming the replacement to `onlyRouteContent`, and to
`contentFromRoute` on both the component and `TheSeamTabbedItemAccessor`. No
console warnings. `seam-tabbed` itself is not deprecated until step 2 exists.

### Documentation

A `README.md` in `tabs`, as `guide` has, covering usage, the variables, the
underline look, the matching notes above, and before/after examples for a page
using `onlyRouteContent` and one using an outlet per tab.

## Testing

- **Jest, with a real router configuration:** active tab on first load, after a
  click, after Back, and on a child route; exact matching; `aria-current`; null
  links; exact path matching with query params in the URL; input precedence,
  with and without a layout and config; tabs nested in another layout's panel
  keep their own direction; changing direction keeps the routed component
  instance.
- **Sass:** compile the theme with every variable set to a `var()`, and confirm
  it succeeds.
- **Stories:** horizontal, vertical, underline, overflow in both modes,
  right-to-left, panel scrolling and full-height content,
  nested tabs, conditional tabs, exact matching, and nav without a layout, with `play`
  functions for navigation. Stories use `provideLocationMocks`, and
  `initialUrlFromArgs` from `@marklb/storybook-angular-initial-url` so the
  starting route is a story arg.
- **Harnesses:** for the routed tabs and tab, in `tabs/testing`, exported the
  same way as the button harnesses.
- **Published build:** run `build:ui-common` and confirm the Sass files are in
  `dist`. Jest and Storybook don't exercise the published bundle.
- **By eye in Storybook:** the default look beside `seam-tabbed`, and the join
  between active tab and panel.

## Later steps

Recorded so step 1 leaves room for them. Each gets its own design.

**Non-routed tabs.** `[seamTabs]`, `button[seamTab]`, `*seamTabContent` and
`seamTabsQueryParam`, inside the same layout, panel, theme and config, with tab
roles, arrow keys and the first tab as default. Content is destroyed on leaving
a tab by default. `keepAlive` is opt-in per tab: created on first view, then
kept, detached from the DOM and change detection while inactive, with a signal
saying whether it is active. FarmerStock's bulk loads page, which hides panels
to protect an unsaved form, is the known case. `router-outlet` pages are not
kept alive, because `RouteReuseStrategy` is app-wide and its stored pages need
manual cleanup.

**Datatable state restore.** An in-memory store provided by the page that owns
the tabs, keyed by URL plus `preferencesKey`. It lasts across tab switches and
is gone after a refresh or leaving the page. Filters, sort and page are applied
before the first query; selection and scroll after rows arrive. Router state
was rejected: a tab click starts a new history entry without it, and browsers
keep it across a refresh. First check whether Apollo's `cache-and-network`
shows cached rows while refetching.

## Left to the builder

- Class names, file split, and how the nav learns of its layout.
- How the overlap, indicator and divider are drawn.
- How the Sass `var()` check runs.
