# Side Nav Enhancements: Design

Date: 2026-12-16
Code: `projects/ui-common/framework/side-nav`

## Intent

Apps want more control over `seam-side-nav`: its widths, and which item groups
are open. There was also a request to remember the open groups between visits.
The component was built so the route manages group state, apart from a user
pressing a toggle, so nothing outside it can read or change that state.

People who modify this component tend to introduce small icon shifts when the
nav collapses. One is already there. This work removes it and makes it hard to
reintroduce.

## Goals

1. Configurable expanded and collapsed widths for the desktop (non-overlay) nav.
2. Top-level items receive `activeNavigatable` again.
3. Apps can open, close and toggle item groups from code.
4. Apps are told when a group opens or closes, and why.
5. Opt-in persistence of the nav's expansion, its groups' expansion, or both.
6. Root icons do not move when the nav collapses or expands. Vertical movement
   below a title is the one exception (see Titles).
7. The side-nav specs run in Jest and CI.

## Non-goals

- Changing the mobile overlay's sizing inputs (`expandWidth`, `expandHeight`,
  `expandOrigin`).
- Removing `@angular/animations` from the rest of the library. 14 other
  non-test files use it, so it stays a peer dependency.
- The horizontal nav in `framework/nav`, which has similar state code.
- Open-all and close-all methods, or an exported test harness.
- Keeping the indent of nested icons when collapsed. Nested icons still move
  horizontally to line up with the root icons.

## Anti-goals

- Any horizontal movement of root icons, or any vertical movement beyond the
  Titles exception, during or after the transition, at any configured width.
- A route change closing a group the user opened.
- Persistence that is on without the app asking for it, or that writes state
  nobody chose, such as a route opening a group.

## How it works today

Measured in Storybook at desktop size, unless noted.

- **Root icons jump 4px.** They go from x=16 to x=12 in the first frame of a
  collapse. Expanded items use Bootstrap's 16px `.nav-link` padding and
  collapsed items use 12px from `.nav-link__compact`. Commit `39a38018`
  (2021-09-02) added the 12px to center collapsed icons. The resulting shift
  was not intended.
- **Nested icons jump 14px or 24px** in the story, from that padding plus the
  dropped indent.
- **Items below a `title` jump up 40px**, because a collapsed title renders
  nothing.
- **Group state lives in two places.** A click sets `expanded` on the
  `SideNavItemComponent`. Route changes set `__state.expanded` on the item
  model. Neither updates the other, except through the input binding when the
  model's value changes.
- **The nav always starts expanded on desktop.** The `isMobile$` pipeline calls
  `expand()` on its first value, overriding `[expanded]="false"`. The
  `Collapsed` story renders at 260px. The pipeline also repeats this side
  effect for each subscriber, including the template's.
- **`activeNavigatable` is cut off.** A stray `>` in `side-nav.component.html`
  turned the binding into text content. Nested items are unaffected.
- **Crossing the mobile breakpoint in `seam-base-layout` recreates the nav**,
  because the side bar template moves between two portal outlets. Standalone
  navs are not recreated.
- **Specs:** 7 of 10 tests fail when enabled, all from setup. The service spec
  declares a component that is now standalone. The item spec does not provide
  `THESEAM_SIDE_NAV_ACCESSOR`.

## Approaches

**A. CSS transitions and custom properties (chosen by the user).** The nav sets
widths as CSS variables, and state classes drive the transitions. The icon
offset is one calculation shared by both states. Removes the messy animation
block and the deprecated package from this feature. Costs: a few public members
lose their purpose, and Jest can't check the motion.

**B. Keep Angular animations and pass widths as parameters.** Smallest change,
but keeps the deprecated code and postpones the rewrite.

**C. Lay content out at full width and clip it.** Root icons can't move, but
the toggle button, badges and nested indents all need rework. Most visual risk.

## Design

### Widths

New inputs on `SideNavComponent`:

| Input | Default | Accepts |
| --- | --- | --- |
| `navWidth` | `260px` | a CSS length, or a number meaning px |
| `navCollapsedWidth` | `50px` | same |

They apply only when the nav is not an overlay. The names avoid
`expandedWidth`, which is too close to the overlay's `expandWidth`. The doc
comments on both sets should say which mode they apply to.

Changing a width input while the nav is displayed takes effect immediately.
Whether that change animates is left to the builder.

### Icon position

The left offset of an item's icon is derived from the collapsed width and is
**the same in both states**:

```text
offset = max(0px, (navCollapsedWidth - 26px) / 2)
```

At 50px this gives 12px, today's collapsed position. Other widths keep the icon
centered the same way. Use CSS `calc()` so any length unit works. Expanded
icons and labels therefore move 4px left in every app at the default widths.
The user tried that in an app and was happy with it. **It needs a visual
sign-off from someone else before merging to `master`, and the PR must say so.**

Items rendered outside a nav, as in the item stories, fall back to the defaults.

`basic` items sit 1px right of `link` items because of the button border. That
stays as it is, because it is the same in both states.

### Motion

- Match today's timing: 0.2s ease-in-out for nav width, overlay movement,
  backdrop fade and group height.
- Animate when the nav or a group opens or closes. Do not animate the first
  render, applying saved state, or crossing the mobile breakpoint.
- Group height uses `grid-template-rows` from `0fr` to `1fr`, with an inner
  wrapper. Keep the `side-nav--group` and `side-nav--group--level-N` classes,
  since apps may style them. Closed groups must stay out of the tab order, as
  today.
- The backdrop uses opacity and visibility, so it needs no animation callbacks.
  It must not catch clicks when hidden.
- No transitions when `ANIMATION_MODULE_TYPE` is `NoopAnimations`, so app tests
  that disable animations keep working, or when the user prefers reduced motion.

`sideNavExpandStateChangeFn`, `animateStart()` and `animateEnd()` are public.
Keep them, marked `@deprecated`, for removal in the next major version. The
function keeps its behavior and the two methods do nothing.

### Group state

The item model (`__state.expanded`) becomes the only source of truth. The nav's
service owns all changes to it, and item components display it. A click asks the
nav to toggle the group.

A group **contains the active page** when any descendant is active. The group's
own link being active doesn't count, as today.

| What happens | Result |
| --- | --- |
| A group starts containing the active page | It opens. |
| A group stops containing it | It closes only if the route opened it. |
| The active page changes but stays inside the group | No change, so a group closed by hand stays closed. |
| User or app opens or closes a group | It changes, and the route won't close it later. |

If a group is already open when the route enters it, whoever opened it still
counts as the opener. A group restored as open from saved state counts as
opened by the user.

A user or app choice counts even when the group is already in that state. If the
route opened a group and the app then calls `expandGroup()`, or saved state for
it arrives as open, the route won't close it later. Nothing visibly changed, so
no event fires. An app call is still saved. Otherwise the result would depend on
the landing page or on how fast the accessor responds.

**Replacing `items`.** Apps may pass a new array at any time.

- State carries over by `id`, or by object identity for items without one.
- Items the nav hasn't seen start from the route, ignoring any `__state` left
  on the object by an earlier nav.

### Item ids

`ISideNavBasic` and `ISideNavLink` get an optional `id?: string`, unique within
the nav. It identifies a group for the API, for events and for persistence.
Labels and links can repeat, so neither works as a key. Warn in dev mode about
duplicate ids. The first match wins.

### Controlling groups from code

On `SideNavComponent`, where `group` is an item's `id` or the item object:

```ts
expandGroup(group: string | ISideNavItem): void
collapseGroup(group: string | ISideNavItem): void
toggleGroup(group: string | ISideNavItem): void
isGroupExpanded(group: string | ISideNavItem): boolean
```

- Each affects only that group, not its parents or children.
- An unknown group, or an item without children, does nothing and warns in dev
  mode. `isGroupExpanded` returns `false`.

`SideNavItemComponent` is exported and can be used without a full nav.
`toggleChildren()` and its `expanded` input must keep working that way, falling
back to local state. Anything added to the exported `SideNavAccessor` interface
must be optional, so existing app implementations still compile.

### Group events

```ts
@Output() groupExpandedChange: EventEmitter<SideNavGroupExpandedChange>

interface SideNavGroupExpandedChange {
  item: ISideNavItem // includes the id, when it has one
  expanded: boolean
  source: 'user' | 'app' | 'route' | 'preferences'
}
```

It fires once per group that actually changes. It does not fire for state worked
out while setting `items`, including on first load. That happens during change
detection, and emitting there would cause
`ExpressionChangedAfterItHasBeenChecked` errors in the parent. Saved state that
arrives later does emit, with source `preferences`.

New exported types use the `TheSeam` prefix or follow the surrounding
`SideNav*` names. The builder picks one and uses it throughout.

### Nav expansion on load and at the breakpoint

- Entering mobile collapses the nav, as today.
- On desktop, the first load respects `[expanded]`. Leaving mobile restores the
  last desktop value instead of always expanding. This works within one nav
  instance. In `seam-base-layout` the nav is recreated at the breakpoint, so it
  starts again from `[expanded]` and the route unless persistence is on. State
  is lost there today too, and changing base layout is out of scope.
- The side effect runs once per change, not once per subscriber.
- `toggleExpand` keeps emitting whenever `expanded` changes.

Apps that pass `[expanded]="false"` today get an expanded nav on desktop. They
will now get a collapsed one, so this belongs in the release notes.

### Persistence

Off unless the app provides an accessor **and** the nav has a key.

- **Token:** `THESEAM_SIDE_NAV_PREFERENCES_ACCESSOR`, typed as the shared
  `TheSeamPreferencesAccessor` from `@theseam/ui-common/services`.
- **Input:** `preferencesKey`, the same name the datatable uses. Used as given,
  with no prefix.
- **Input:** `persistState: 'nav' | 'groups' | 'both'`, default `'both'`. An app
  can set its own default through an optional field on `SideNavConfig`.
- **Storage:** go through `TheSeamPreferencesManagerService`, as widgets do.

```ts
{ version: 1, navExpanded?: boolean, groups?: { [id: string]: boolean } }
```

**What gets saved**

| Change | Saved |
| --- | --- |
| User clicks a toggle | yes |
| App calls `expand()`, `collapse()`, `toggle()` or a group method | yes |
| App changes the `expanded` input | no, the same as the widget's `collapsed` |
| Route opens or closes a group | no |
| Nav expansion while in mobile mode | no |
| A group without an `id` | no |

Group changes made on mobile are saved. With `nav` or `groups`, the other
setting is neither read nor written, and any stored value for it is kept.

**Loading**

- Saved nav expansion overrides the initial `expanded` input. In mobile mode it
  sets the value restored on returning to desktop.
- Saved state is applied once per key, not again after each save. Otherwise a
  slow read could undo a newer click.
- A change the user or app makes before loading finishes wins over the saved
  value, and is saved once loading finishes.
- A group containing the active page opens even if saved as closed. That does
  not rewrite the saved value.
- Items that arrive after the preferences still get their saved state.
- With a slow accessor the nav may briefly show its default state.

**Saving**

- Saved ids that aren't in the current items are kept. Items often depend on
  permissions or load late.
- Nothing is written until a read has succeeded. Each save replaces the whole
  record, so writing without knowing what is stored could erase it.
- If loading fails, the nav keeps working with its default state and doesn't
  save for that key until it is recreated or the key changes. An accessor error
  must never break the nav.
- A stored value that can't be parsed or has an unknown version is treated as
  empty, and the next save replaces it.

## Testing

- Fix the two failing spec setups, enable `**/framework/side-nav/**/*.spec.ts`
  in `jest.config.ts`, and add side-nav to the enabled list in `AGENTS.md`.
  Do this first, before changing behavior.
- **Jest:** the state table, id lookup, events and sources, replacing `items`,
  load and breakpoint behavior, the `activeNavigatable` binding, and the
  persistence tables. Include accessors that respond late and that fail.
- **Storybook play tests:** record every root icon's x and y on each frame of a
  collapse and an expand, at the default widths and at one custom pair. Check
  that they don't move and that the final widths are right. Also check the group
  toggles. The vertical check covers items above the first title.
- CI does not run Storybook tests, so someone has to run
  `npm run test-storybook` when changing this component.
- Add stories for custom widths, controlling groups from code, and persistence.

## Delivery

One branch, with commits in this order so each can be reviewed alone: specs, the
`activeNavigatable` fix, load and breakpoint behavior, group state with its API
and events, CSS transitions with widths, icon position, persistence.

The PR is squash-merged as `feat:`, a minor release. Its description calls out
the 4px move and the `[expanded]="false"` change, since apps will see both.

## Titles

Items below a title jump up 40px on collapse, because a collapsed title renders
nothing. The user decided to leave this as it is. Keeping the space would leave
a gap in the collapsed nav, and probably no current app uses titles.

## Left to the builder

Internal structure, how the opener is tracked, how the preferences code is
split out, class and variable names, and story layout.
