# Tabs

`@theseam/ui-common/tabs`

Routed tabs are a nav of router links styled as tabs. The URL decides which tab
is active, so refresh, Back and shared links work. The page supplies its own
`<router-outlet>`.

## Usage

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

```typescript
import { RouterLink, RouterOutlet } from '@angular/router'
import {
  TheSeamRoutedTabDirective,
  TheSeamRoutedTabsComponent,
  TheSeamTabsLayoutComponent,
  TheSeamTabsPanelDirective,
} from '@theseam/ui-common/tabs'

@Component({
  imports: [
    RouterLink,
    RouterOutlet,
    TheSeamRoutedTabDirective,
    TheSeamRoutedTabsComponent,
    TheSeamTabsLayoutComponent,
    TheSeamTabsPanelDirective,
  ],
  // ...
})
```

A tab is a normal link, so every `routerLink` option works, and its content can
be anything a link can hold. Give the nav an `aria-label`. The page must import
`RouterLink`, or creating a tab throws an error.

The layout places the tabs above or beside the panel. It is optional: the nav
also works alone, with the page placing its own `<router-outlet>`. Only use
`seamTabsPanel` inside a layout.

## Inputs

| Input                     | On                                        | Values                   | Default            |
| ------------------------- | ----------------------------------------- | ------------------------ | ------------------ |
| `direction`               | `seam-tabs-layout`, `nav[seamRoutedTabs]` | `horizontal`, `vertical` | `horizontal`       |
| `overflow`                | `nav[seamRoutedTabs]`                     | `scroll`, `wrap`         | `scroll`           |
| `routerLinkActiveOptions` | `a[seamRoutedTab]`                        | as in Angular            | `{ exact: false }` |

- An input that isn't set, or is `null`, uses the app's default, then the
  default above.
- Inside a layout, the layout's `direction` is used and the nav's is ignored.
- `overflow` only affects horizontal tabs. `scroll` keeps the active tab in view.

Set defaults for the app:

```typescript
provideTheSeamTabs({ direction: 'vertical', overflow: 'wrap' })
```

## Scrolling content

The panel scrolls content that doesn't fit, with the browser's scrollbar. When
the layout has a height, the panel can use the overlay scrollbar instead:

```html
<seam-tabs-layout style="height: 100%">
  <!-- nav -->
  <div seamTabsPanel seamOverlayScrollbar><router-outlet /></div>
</seam-tabs-layout>
```

Without a height, `seamOverlayScrollbar` can make the panel shorter than its
content.

## Right-to-left

The tabs mirror when an ancestor has `dir="rtl"`. In a vertical layout, they are
to the right of the panel.

## Which tab is active

A tab stays active on child routes of its link.

**Default tab.** Use `redirectTo` in the routes:

```typescript
{ path: '', pathMatch: 'full', redirectTo: 'security' }
```

**A tab for the parent route.** `routerLink="./"` also matches every sibling, so
match its path exactly. `{ exact: true }` also compares query params, so the tab
would stop being active at `/profile?page=2`.

```typescript
readonly exactPath: IsActiveMatchOptions = {
  paths: 'exact',
  queryParams: 'ignored',
  matrixParams: 'ignored',
  fragment: 'ignored',
}
```

```html
<a seamRoutedTab routerLink="./" [routerLinkActiveOptions]="exactPath">Overview</a>
```

**Don't add `routerLinkActive`** to a tab, because the tab already applies it. To
read the state in a template, use `#tab="seamRoutedTab"` and `tab.isActive()`.

**Unavailable tabs.** `[routerLink]="null"` disables a tab.

## Theme

Set variables, then import the theme, inside the app's theme block. The block
matters: without it, the component's default styles can win.

```scss
.app-theme {
  $seam-tabs-padding: 0.5rem 1rem;
  $seam-tabs-min-width: 0px;
  @import 'node_modules/@theseam/ui-common/tabs/tabs-theme';
}
```

| Variable                         | Default                    |
| -------------------------------- | -------------------------- |
| `$seam-tabs-font-size`           | `10pt`                     |
| `$seam-tabs-font-weight`         | `normal`                   |
| `$seam-tabs-padding`             | `0.5rem 1.5rem`            |
| `$seam-tabs-min-width`           | `130px`                    |
| `$seam-tabs-max-width`           | `none`                     |
| `$seam-tabs-text-align`          | `start`                    |
| `$seam-tabs-white-space`         | `nowrap`                   |
| `$seam-tabs-gap`                 | `0px`                      |
| `$seam-tabs-color`               | `$body-color`              |
| `$seam-tabs-bg`                  | `$white`                   |
| `$seam-tabs-hover-color`         | `$seam-tabs-color`         |
| `$seam-tabs-hover-bg`            | `$seam-tabs-bg`            |
| `$seam-tabs-active-color`        | `$primary`                 |
| `$seam-tabs-active-bg`           | `$light`                   |
| `$seam-tabs-active-font-weight`  | `bold`                     |
| `$seam-tabs-disabled-color`      | `$text-muted`              |
| `$seam-tabs-border-width`        | `$border-width`            |
| `$seam-tabs-border-color`        | `$border-color`            |
| `$seam-tabs-border-radius`       | `$border-radius`           |
| `$seam-tabs-indicator-size`      | `0px`                      |
| `$seam-tabs-indicator-color`     | `$primary`                 |
| `$seam-tabs-divider-width`       | `0px`                      |
| `$seam-tabs-divider-color`       | `$border-color`            |
| `$seam-tabs-focus-outline`       | `2px solid $primary`       |
| `$seam-tabs-panel-bg`            | `$light`                   |
| `$seam-tabs-panel-padding`       | `0px`                      |
| `$seam-tabs-panel-border-width`  | `$seam-tabs-border-width`  |
| `$seam-tabs-panel-border-color`  | `$seam-tabs-border-color`  |
| `$seam-tabs-panel-border-radius` | `$seam-tabs-border-radius` |

The indicator is a bar on the active tab, and the divider is a line along all the
tabs. Both are on the edge nearest the panel.

Any variable can be a CSS `var()`. Give zero lengths a unit, `0px` and not `0`,
because some are used in `calc()`.

With a panel border, `$seam-tabs-active-bg` must be opaque. The active tab covers
the border to join the panel, so a see-through color would show a line there.

### Underline look

```scss
$seam-tabs-border-width: 0px;
$seam-tabs-bg: transparent;
$seam-tabs-active-bg: transparent;
$seam-tabs-panel-bg: transparent;
$seam-tabs-indicator-size: 3px;
$seam-tabs-divider-width: 1px;
```

### Long labels

Prefer short labels: tabs look best on one line. When a label can't be shortened,
set a maximum width and let it wrap:

```scss
$seam-tabs-max-width: 12rem;
$seam-tabs-white-space: normal;
```

Or cut it off, with a rule after the theme's import:

```scss
.app-theme {
  $seam-tabs-max-width: 12rem;
  @import 'node_modules/@theseam/ui-common/tabs/tabs-theme';

  .seam-tabs__tab {
    overflow: hidden;
    text-overflow: ellipsis;
  }
}
```

- Use a fixed width, such as `12rem`. A percentage only works with
  `overflow="wrap"`, where `100%` keeps a tab from being wider than the nav.
- Give people another way to read a label that is cut off, such as a tooltip.
- The ellipsis only works for plain text. If a tab also has an icon or badge, put
  the text in its own element and cut that off instead.

### One page that looks different

Sass variables apply to the whole app. To let a page differ, use a `var()` in the
theme:

```scss
$seam-tabs-active-bg: var(--app-tabs-active-bg, #fff);
```

Then set the property on that page:

```scss
:host {
  --app-tabs-active-bg: #eef;
}
```

## Moving from `seam-tabbed`

### A page using `onlyRouteContent`

```html
<!-- Before -->
<seam-tabbed [onlyRouteContent]="true" [direction]="direction()">
  <seam-tabbed-item name="security" label="Security"></seam-tabbed-item>
  <seam-tabbed-item name="logo" label="Logo"></seam-tabbed-item>
</seam-tabbed>

<!-- After -->
<seam-tabs-layout [direction]="direction()">
  <nav seamRoutedTabs aria-label="Profile">
    <a seamRoutedTab routerLink="security">Security</a>
    <a seamRoutedTab routerLink="logo">Logo</a>
  </nav>
  <div seamTabsPanel><router-outlet /></div>
</seam-tabs-layout>
```

`seam-tabbed` is vertical by default, and these tabs are horizontal by default.

### A page with a `<router-outlet>` in each tab

```html
<!-- Before -->
<seam-tabbed direction="horizontal" [activeTabName]="_initialTabName">
  <seam-tabbed-item name="edit" label="General">
    <ng-template seamTabbedTabContent><router-outlet /></ng-template>
  </seam-tabbed-item>
  <seam-tabbed-item name="members" label="Members">
    <ng-template seamTabbedTabContent><router-outlet /></ng-template>
  </seam-tabbed-item>
</seam-tabbed>

<!-- After -->
<seam-tabs-layout>
  <nav seamRoutedTabs aria-label="Buying point">
    <a seamRoutedTab routerLink="edit">General</a>
    <a seamRoutedTab routerLink="members">Members</a>
  </nav>
  <div seamTabsPanel><router-outlet /></div>
</seam-tabs-layout>
```

Then remove the code that kept the two in step: reading the child route for the
initial tab, and navigating on `tabChanged`. If the routes don't already have a
[default tab](#which-tab-is-active), add its `redirectTo`, or the page has no
active tab or content when it is opened at its own URL.
