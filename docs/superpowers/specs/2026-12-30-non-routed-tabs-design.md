# Non-Routed Tabs: Design

Date: 2026-12-30
Code: `projects/ui-common/tabs`

Step 2 of replacing `seam-tabbed`. Step 1 is
[routed tabs](2026-12-30-routed-tabs-design.md).

## Intent

A page whose tabs can't be child routes yet needs tabs that look the same as
routed ones. A small version that is usable soon matters more than covering
every case.

## Goals

1. Tabs whose content is in the page's template.
2. The same layout, panel, theme variables and config as routed tabs.
3. The page can set, read and follow the active tab.
4. Keyboard and screen reader support for the tabs pattern.
5. A README section on moving from `seam-tabbed`.

## Non-goals

- `keepAlive` and `seamTabsQueryParam`. Both can be added later without breaking
  anything.
- Matching the API or behavior of `seam-tabbed`.
- Datatable state, behavior or style changes to `seam-tabbed`, and the app repos.

## Approaches

**A. Content in the panel, matched by name (chosen).** Nested tabs keep ignoring
the outer layout, because the content is inside the panel that hides it. The
panel stays a directive. Cost: the name is written twice.

**B. Content beside its button.** Closest to `seam-tabbed`, but the panel has to
become a component, and content finds the outer layout, which breaks nesting.

## Usage

```html
<seam-tabs-layout>
  <div seamTabs aria-label="Order" [(activeTab)]="tab">
    <button seamTab="details">Details</button>
    <button seamTab="history">History</button>
  </div>
  <div seamTabsPanel>
    <app-details *seamTabContent="'details'" />
    <app-history *seamTabContent="'history'" />
  </div>
</seam-tabs-layout>
```

## Public API

| Selector | Class | API |
| --- | --- | --- |
| `[seamTabs]` | `TheSeamTabsComponent` | `activeTab`, `activeTabChange`, `tabChange`, `direction`, `overflow`, readonly `currentTab` signal, exported as `seamTabs` |
| `button[seamTab]` | `TheSeamTabDirective` | `seamTab` (required name), `disabled`, `id`, readonly `isActive` signal, exported as `seamTab` |
| `[seamTabContent]` | `TheSeamTabContentDirective` | `seamTabContent` (required name) |

```ts
type TheSeamTabChangeSource = 'user' | 'page' | 'fallback'

interface TheSeamTabChangeEvent {
  name: string
  previousName: string
  source: TheSeamTabChangeSource
}
```

## Which tab is active

- `activeTab` names the tab to show. Without a match, the first enabled tab shows.
- If the named tab is added later, it is shown then, unless something else was
  picked in the meantime.
- A tab that is showing stays until the user or page changes it, or it is
  removed. Adding a tab before it, or disabling it, doesn't discard its content.
- A removed tab that comes back isn't selected again, unless every tab was removed
  with it, as when the tabs are reloaded.
- A disabled tab can't be picked by the user or be the default. `activeTab` can
  still show it.
- `currentTab` is always the tab being shown, or `undefined` when there is none.

`activeTabChange` and `tabChange` both emit whenever the active tab changes,
whatever the cause, except for the initial tab. They emit after rendering, so a
page can update its own state without a change detection error.

- `user`: the user picked a tab.
- `page`: `activeTab` changed, or the tab it already named became available.
- `fallback`: the active tab was removed, or `activeTab` was cleared or set to an
  unknown name.

## Content

Created when its tab becomes active and destroyed when it stops. It must be in a
panel whose layout also contains the tabs.

Tabs in an `@if` or `@for` get their inputs after the ones outside it. The active
tab isn't decided until every tab has its inputs, so the page's content isn't
created for the wrong tab first. This covers one level: a tab in an `@if`
inside another one can still arrive after the default tab's content is created.

## Keyboard and accessibility

- Roles `tablist`, `tab` and `tabpanel`, with `aria-orientation`,
  `aria-selected`, `aria-controls` and `aria-labelledby`.
- Left and Right move focus in horizontal tabs, reversed in right-to-left. Up and
  Down do in vertical tabs. Home and End go to the ends. Focus wraps around and
  skips disabled tabs.
- Enter or Space selects. Selecting on every arrow press would create and destroy
  the content of each tab on the way.
- One tab is in the page's tab order: the focused one, otherwise the active one.
- Tabs are `type="button"`.
- A routed panel keeps its own `role`, `id` and `aria-labelledby`, bound or not.

## Shared code

The direction, overflow and scroll-into-view logic, its template and its styles
move to an internal base class. The routed API doesn't change. The base isn't
exported from `public-api.ts`.

## Deprecation

`@deprecated` JSDoc on `TheSeamTabbedComponent` and `TheSeamTabbedModule`.

## Testing

- **Jest:** selection rules, both outputs and their sources, keyboard, roles,
  content creation and destruction, nesting, tabs in `@if` and `@for`.
- **Stories with harnesses:** horizontal, vertical, underline, wrap, scroll,
  right-to-left, nested, and beside routed tabs to compare the look.
- **Published build:** a strict template that uses the built package.
