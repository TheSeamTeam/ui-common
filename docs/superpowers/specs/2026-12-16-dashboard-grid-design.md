# Dashboard Grid Design

**Date:** 2026-12-16
**Entry point:** `@theseam/ui-common/framework` (beside the existing dashboard)
**Branch:** `marklb/widget-grid-v2`
**Status:** Implemented. Moving was corrected during implementation: trying each
place in the list, as first written, missed some landing spots.

Items marked **(call)** were decided while writing this, not in discussion.

## Purpose

`DashboardWidgetsComponent` lays widgets out in at most three equal columns. A
user can move a widget, but every widget has the same width. There are periodic
requests for a more flexible layout, mainly wider widgets.

This adds a second dashboard component where widgets can span columns and users
can change both position and width. Existing widgets work in it unchanged, and
apps that prefer the column layout keep it.

Cases it should serve:

- A chart that one user wants wide and another is happy to keep small.
- A row of four or five small header-less elements. One app shows these above
  its widgets today because three columns can't hold them.

## Goals

- Widgets span a chosen number of columns, and grow to fit their content.
- Users can move and resize widgets with a mouse, touch or keyboard.
- Each screen-width range has its own default and saved layout.
- Collapsing a widget slides the widgets below it up, as it does today.
- A widget's component is never destroyed or recreated by moving, resizing or
  changing range.

## Non-goals

- Changing `DashboardWidgetsComponent`, `DashboardComponent` or their saved
  preferences, apart from the empty-widget fix below.
- Converting layouts saved by the existing component. Users start from the
  defaults. **(call)**
- User-set heights.
- Grouping widgets so they stay together. A full-width widget that contains
  several small elements covers the known need.
- Adding or removing widgets from the dashboard.

## Anti-goals

- Widgets jumping somewhere unexpected because another one was collapsed.
- Users unable to tell why a widget landed where it did.

## Approaches

1. **Strict grid.** Widgets have a width and height in cells. Everything lines
   up, but content must scroll, clip or leave blank space, and existing widgets
   are built to grow. It also doesn't remove the gap left by a collapsed widget
   when a wider one below is held up by its other neighbor.
2. **Column grid with natural heights (chosen).** Widgets snap to columns
   horizontally and take the height their content needs. Closest to today's
   behavior. Some gaps beside wide widgets are accepted.
3. **Stacked sections.** Each section has its own columns. Rows align cleanly,
   but a widget's width comes from its section, so resizing means editing
   sections.

Chosen after trying option 2 in a throwaway Storybook prototype.

### No grid library

The layout logic is small (under 250 lines in the prototype, including resize
and fill). `angular-gridster2` doesn't size to content, and its current version
needs Angular 22. `gridstack` rounds content heights up to fixed rows.

## Layout rules

### Columns

| Range    | Container width | Columns | Normal widgets across |
| -------- | --------------- | ------- | --------------------- |
| `wide`   | over 1300px     | 12      | 3                     |
| `medium` | over 800px      | 8       | 2                     |
| `narrow` | 800px or less   | 4       | 1                     |

The breakpoints match the existing component. A normal widget spans 4 columns in
every range. Ranges are fixed in this version, not configurable. **(call)**

The range comes from the container's width, not the window's. A scrollbar
appearing or disappearing must not make the grid flip back and forth between two
ranges, so once in a range the grid stays there until the width is 20px past the
breakpoint on the way down. **(call)**

The gap between widgets defaults to 30px and the maximum width is the existing
`$seam-dashboard-width`.

### Vertical position

Widgets are kept in an ordered list. Each has a column and a span, and its top is
always calculated, never stored:

- Going through the list in order, a widget's top is the lowest bottom edge, plus
  the gap, of the earlier widgets that share any of its columns.
- Widgets never move up into a hole above a wider one. The prototype's `fillGaps`
  option did this, and collapsing one widget made another jump across the page.
- A widget that renders nothing (zero height) takes no space and leaves no gap.

### Moving

- A widget can land on any column where it fits. Snapping to multiples of its own
  width was tried and rejected, because it blocked reasonable placements such as
  centering a small widget under a larger one.
- The column is the one nearest the dragged widget's left edge.
- The place in the list is found by trying the widget above all the others, then
  after the ones that end above each possible height, and keeping the result whose
  top is closest to the dragged widget's top. Ties go to the result that moves
  the other widgets least in total. This must be calculated from the layout as it
  was when the drag started, so the result depends only on the pointer and
  doesn't flicker.
- While dragging, the widget follows the pointer, a dashed outline shows where it
  will land, and the others move to make room. Escape cancels.

### Resizing

- There is a handle on the left and right edges. The opposite edge stays put.
- Width snaps to whole columns, between the widget's minimum span and the edge of
  the grid.
- The resized widget keeps its top where possible, and others make room.
- Double-clicking a handle acts on that side only:
  - If there is free space on that side at the widget's level, fill it without
    pushing the widgets beside it.
  - Otherwise, if the widget is wider than its default span for the range, return
    to the default.
  - Otherwise, do nothing.

  So a widget smaller than its default fills first, then returns to its default.

### Feedback during a gesture

The width snaps, so the pointer is usually not over the handle being dragged.
Until the gesture ends:

- The active handle stays highlighted.
- The resize cursor (or move cursor) shows wherever the pointer is.
- No other handle highlights or responds.

### Animation

Positions and widths animate during and just after a gesture. They do not animate
when a height changes: the widget's own collapse animation already changes its
height every frame, and the widgets below should follow it exactly. They also
don't animate on first render or when the range changes.

## Component

Standalone `TheSeamDashboardGridComponent`, selector `seam-dashboard-grid`,
OnPush, using signals. Names and inputs here are **(call)**.

| Member              | Purpose                                                        |
| ------------------- | -------------------------------------------------------------- |
| `widgets`           | Widget definitions, in default order                           |
| `preferencesKey`    | Identifies this dashboard's saved layout. Optional             |
| `gap`               | Space between widgets, default 30                              |
| `editing`           | Two-way. Whether widgets can be moved and resized. Default off |
| `editToggleVisible` | Show the lock/unlock button in the base layout, default on     |
| `layoutChange`      | Emits the range and its items after a user change              |
| `resetLayout()`     | Deletes the saved layout for the current range                 |

```typescript
interface TheSeamDashboardGridWidget {
  widgetId: string
  /** A string is loaded through TheSeamDynamicComponentLoader, as today. */
  component: ComponentType<unknown> | string
  /** Name used for screen readers. Falls back to `widgetId`. */
  label?: string
  /** Default 4. A single number applies to every range, capped to its columns. */
  span?: number | Partial<Record<TheSeamDashboardGridRange, number>>
  /** Default 2. */
  minSpan?: number
  /** Default true. Set false for things like full-width headings. */
  resizable?: boolean
}
```

Default layouts place widgets left to right by span, wrapping when a row is full.
There is no default column setting; order and span decide it.

A widget that renders nothing still counts here, so its columns stay reserved.
Widgets below slide up into that space, which is how the existing columns behave.
An empty spot remains if nothing narrow enough is below. Skipping empty widgets
instead would move others sideways if one filled in after its data loaded. Apps
that know a widget won't show should leave it out of `widgets`. **(call)**

The lock/unlock button registers with the base layout the way
`DashboardWidgetsComponent` does. Without a `preferencesKey`, changes last until
the component is destroyed and nothing is saved.

### Full-width headings and tile rows

A heading that starts a straight line across the page is an ordinary widget that
spans every column. A row of small tiles can be one full-width widget that
arranges its content to fit its width. Neither needs grid support, but both
should have a story.

A "start on a new line" setting was tried and dropped. The line was invisible and
belonged to one widget, so moving that widget removed it, and others stayed below
it or not depending on hidden order.

### Rendering

All widgets stay in one container and are positioned within it, so the
`seam-dashboard-widget-container` technique is not needed. Each widget gets an
injector providing `THESEAM_WIDGET_DATA`, which is what saves its collapsed
state today. Heights come from a `ResizeObserver`.

DOM order should match visual order (top to bottom, then left to right) so Tab
and screen readers follow the page. Reorder only after a committed change has
finished animating or when the range changes, never during a gesture, and keep
focus where it was. Moving an element in the DOM cancels its transition, which is
why it waits. **(call)**

### Drag handle

The existing `seamWidgetDragHandle` already marks a widget's header with the
`cdk-drag-handle` class and works without CDK drag. Use that class to find the
handle. A widget with no handle can be dragged from anywhere, and while editing
its content doesn't respond to clicks. Buttons and links in a header still work
and don't start a drag.

### Keyboard **(call)**

While editing, each widget's wrapper can be focused and is labelled. With the
wrapper itself focused:

| Key                | Action                                                 |
| ------------------ | ------------------------------------------------------ |
| Left / Right       | Move one column                                        |
| Up / Down          | Move to the next landing position above or below       |
| Shift + Left/Right | Narrow or widen by one column, from the right edge     |

Each press is committed and announced through the CDK `LiveAnnouncer`.

### Scrolling while dragging

Dragging near the top or bottom of the nearest scrolling ancestor scrolls it, and
the dragged widget stays under the pointer.

Apps use `seamOverlayScrollbar` (OverlayScrollbars 1.x) for scrolling elements, so
that is the priority, but native scrolling must work too. One approach covers
both: OverlayScrollbars scrolls an inner `.os-viewport` element that responds to
`scrollBy` like any other. Its computed overflow can be `hidden`, so look for the
`.os-viewport` class as well as `overflow: auto | scroll`.

## Saved layouts

Uses the existing `THESEAM_DASHBOARD_WIDGETS_PREFERENCES_ACCESSOR`, so apps need
no new backend or provider. **(call)**

The existing component saves every dashboard under one hard-coded key,
`datatable-widgets`. The new one saves under `dashboard-grid:<preferencesKey>`, so
two dashboards in an app don't overwrite each other.

```typescript
interface TheSeamDashboardGridPreferences_v1 {
  version: 1
  layouts: Partial<
    Record<
      TheSeamDashboardGridRange,
      { items: { widgetId: string; col: number; span: number }[] }
    >
  >
}
```

Array order is the list order. Only ranges the user has changed are saved.

- **Loading:** show nothing until preferences load, so defaults don't flash first.
  If that isn't possible, show the defaults, and protect what is already saved.
  All ranges share one saved value, so a careless save would erase the others.
  **(call)**
  - **No saved value, or an empty one:** save normally.
  - **Invalid JSON or the wrong shape:** nothing to protect, so save normally.
  - **Newer version** (the app was rolled back): don't save over it.
  - **Loading failed:** load again before the first save. If it works, change only
    the current range and keep the others. If it fails again, don't save, and
    retry on the next change.

  When changes aren't being saved, they still apply on screen, with a warning in
  dev mode. Accessors must return an empty value for a missing key, not an error.
  The existing dashboard already depends on this, because an error there stops its
  widgets from rendering.
- **Out-of-range values:** cap `span` to the range's columns and `minSpan`, then
  shift `col` so the widget fits.
- **Widget missing from the saved layout** (newly released): add it at the end, in
  its default column.
- **Saved widget not in `widgets`** (for example, hidden by permissions): ignore it
  for layout, but keep its entry when saving so its place survives.
- **Saving:** the component's own state is what's shown. Save after each committed
  change and don't re-read afterwards. Saves for one key must not overlap; if
  changes arrive during a save, send only the latest once it finishes. A failed
  save keeps what's on screen.

## Empty widgets in the existing component

A widget that hides its own content can leave its gap behind in
`DashboardWidgetsComponent`. Developers are told to leave such widgets out of
`widgets`, but some still get through, and one app works around it in two ways.

The library's current fix hides items that contain no `seam-widget`. It handles a
`seam-widget` removed by `*ngIf`, but:

- If the `seam-widget` or its host is hidden with CSS, a 15px gap remains.
- A widget whose content isn't a `seam-widget` is hidden even though it has
  something to show.

Replace it with the rule the new grid uses: a widget whose content has zero height
gets no gap. Remove the margin rather than hiding the item, because a hidden item
would never report that its content came back. Apps can then delete their
workarounds, which must do no harm if left in place.

## Testing

- **Jest**, on the layout functions, which should be pure: stacking, moving and
  its tie-break, resizing from each side, fill and restore, zero-height widgets,
  default placement, and reading saved layouts. Include this regression from the
  prototype: shrink a widget, then fill it, and confirm its neighbor doesn't move.
  `jest.config.ts` enables directories one at a time, and the existing dashboard
  spec is commented out, so enable only the new directory.
- **Storybook `play` functions** for dragging, resizing, double-click, keyboard,
  collapsing, range changes, saving and reloading, and confirming component
  instances survive.
- **By hand:** touch dragging on a real device, which the prototype never tested.

## Cleanup

Delete `framework/dashboard/dashboard-grid-spike/` once the component has
equivalent stories. It is throwaway code and not a starting point that has to be
preserved, though its layout functions are a useful reference.

## Left to the builder

File layout, internal structure, exact styling of outlines and handles, touch
target sizes, animation timings, and scroll speed near the edges.
