import {
  TheSeamDashboardGridItem,
  TheSeamDashboardGridRange,
  TheSeamDashboardGridWidget,
} from './dashboard-grid.models'

export type GridSide = 'left' | 'right'

export interface GridMeasurements {
  /** Widget heights in pixels, by widget id. */
  readonly heights: ReadonlyMap<string, number>
  /** Space between widgets in pixels. */
  readonly gap: number
}

export interface GridLayout {
  /** Each widget's distance from the top of the grid, by widget id. */
  readonly tops: ReadonlyMap<string, number>
  readonly height: number
}

const DEFAULT_SPAN = 4
const DEFAULT_MIN_SPAN = 2

export const GRID_RANGE_COLUMNS: Readonly<
  Record<TheSeamDashboardGridRange, number>
> = { wide: 12, medium: 8, narrow: 4 }

/** A range applies to widths over its value. */
const RANGE_BREAKPOINTS: Readonly<Record<TheSeamDashboardGridRange, number>> = {
  wide: 1300,
  medium: 800,
  narrow: 0,
}

/**
 * How far below its breakpoint a range stays active. It is wider than a
 * scrollbar, because changing range can make one appear or disappear, which
 * would otherwise change the range back.
 */
const RANGE_LEAVE_DISTANCE = 20

export function gridRangeForWidth(
  width: number,
  current?: TheSeamDashboardGridRange,
): TheSeamDashboardGridRange {
  const range =
    width > RANGE_BREAKPOINTS.wide
      ? 'wide'
      : width > RANGE_BREAKPOINTS.medium
        ? 'medium'
        : 'narrow'

  if (
    current &&
    RANGE_BREAKPOINTS[current] > RANGE_BREAKPOINTS[range] &&
    width > RANGE_BREAKPOINTS[current] - RANGE_LEAVE_DISTANCE
  ) {
    return current
  }
  return range
}

/**
 * Places each widget, in order, directly below the lowest earlier widget that
 * shares any of its columns.
 */
export function layoutGrid(
  items: readonly TheSeamDashboardGridItem[],
  { heights, gap }: GridMeasurements,
): GridLayout {
  const tops = new Map<string, number>()
  /** The next free position in each column. */
  const columns: number[] = []
  let height = 0

  for (const { widgetId, col, span } of items) {
    let top = 0
    for (let c = col; c < col + span; c++) {
      top = Math.max(top, columns[c] ?? 0)
    }
    tops.set(widgetId, top)

    const itemHeight = heights.get(widgetId) ?? 0
    if (itemHeight > 0) {
      const bottom = top + itemHeight
      height = Math.max(height, bottom)
      for (let c = col; c < col + span; c++) {
        columns[c] = bottom + gap
      }
    }
  }

  return { tops, height }
}

/**
 * Every way to fit `moved` among the other widgets: above all of them, or after
 * the ones that end above a certain height.
 *
 * Splitting by height keeps the others where they are relative to each other.
 * It also finds every place `moved` could go. Only trying each index in the list
 * would miss some, depending on the order of widgets that are side by side.
 */
function ordersWith(
  items: readonly TheSeamDashboardGridItem[],
  moved: TheSeamDashboardGridItem,
  m: GridMeasurements,
): TheSeamDashboardGridItem[][] {
  const others = items.filter((i) => i.widgetId !== moved.widgetId)
  const { tops } = layoutGrid(others, m)
  const bottomOf = ({ widgetId }: TheSeamDashboardGridItem) =>
    tops.get(widgetId)! + (m.heights.get(widgetId) ?? 0)

  const splits = new Set([-1, ...others.map(bottomOf)])
  return [...splits].map((split) => [
    ...others.filter((i) => bottomOf(i) <= split),
    moved,
    ...others.filter((i) => bottomOf(i) > split),
  ])
}

/**
 * Replaces the item that has the same id as `moved`, and puts it where its top
 * is closest to `targetTop`. If several places are equally close, picks the one
 * that moves the other widgets least.
 */
export function moveItem(
  items: readonly TheSeamDashboardGridItem[],
  moved: TheSeamDashboardGridItem,
  targetTop: number,
  m: GridMeasurements,
): TheSeamDashboardGridItem[] {
  // Must come from the unchanged items. Comparing against a list that already
  // has the new column or span would treat the change itself as normal.
  const before = layoutGrid(items, m).tops

  let best: TheSeamDashboardGridItem[] = []
  let bestDistance = Infinity
  let bestDisturbance = Infinity

  for (const order of ordersWith(items, moved, m)) {
    const { tops } = layoutGrid(order, m)
    const distance = Math.abs(tops.get(moved.widgetId)! - targetTop)
    const disturbance = order
      .filter((i) => i.widgetId !== moved.widgetId)
      .reduce(
        (sum, { widgetId }) =>
          sum + Math.abs(tops.get(widgetId)! - before.get(widgetId)!),
        0,
      )

    if (
      distance < bestDistance ||
      (distance === bestDistance && disturbance < bestDisturbance)
    ) {
      best = order
      bestDistance = distance
      bestDisturbance = disturbance
    }
  }

  return best
}

/**
 * Moves a widget to the next place it could land above or below, or returns
 * null if there isn't one.
 */
export function stepItem(
  items: readonly TheSeamDashboardGridItem[],
  widgetId: string,
  direction: 'up' | 'down',
  m: GridMeasurements,
): TheSeamDashboardGridItem[] | null {
  const item = items.find((i) => i.widgetId === widgetId)
  if (!item) {
    return null
  }

  const current = layoutGrid(items, m).tops.get(widgetId)!
  const candidates = ordersWith(items, item, m)
    .map((order) => layoutGrid(order, m).tops.get(widgetId)!)
    .filter((top) => (direction === 'up' ? top < current : top > current))
  if (candidates.length === 0) {
    return null
  }

  const target =
    direction === 'up' ? Math.max(...candidates) : Math.min(...candidates)
  return moveItem(items, item, target, m)
}

/** Moves one edge of an item, keeping the opposite edge where it is. */
export function resizeItem(
  item: TheSeamDashboardGridItem,
  side: GridSide,
  span: number,
): TheSeamDashboardGridItem {
  return side === 'right'
    ? { ...item, span }
    : { ...item, span, col: item.col + item.span - span }
}

/**
 * The span an item would have if one side grew until it reached the edge of the
 * grid or a widget level with it.
 */
export function filledSpan(
  items: readonly TheSeamDashboardGridItem[],
  widgetId: string,
  side: GridSide,
  cols: number,
  m: GridMeasurements,
): number {
  const item = items.find((i) => i.widgetId === widgetId)
  if (!item) {
    return 0
  }

  const { tops } = layoutGrid(items, m)
  const { heights, gap } = m
  const top = tops.get(widgetId)!
  const bottom = top + (heights.get(widgetId) ?? 0)
  const end = item.col + item.span

  const level = items.filter((other) => {
    const otherHeight = heights.get(other.widgetId) ?? 0
    const otherTop = tops.get(other.widgetId)!
    return (
      other.widgetId !== widgetId &&
      otherHeight > 0 &&
      otherTop < bottom + gap &&
      otherTop + otherHeight + gap > top
    )
  })

  if (side === 'right') {
    const starts = level.map((i) => i.col).filter((col) => col >= end)
    return Math.min(cols, ...starts) - item.col
  }
  const ends = level.map((i) => i.col + i.span).filter((e) => e <= item.col)
  return end - Math.max(0, ...ends)
}

/**
 * The span to use when a handle is double-clicked: fills the space if there is
 * any, otherwise goes back to the default if the widget is wider than that.
 */
export function toggledSpan(
  current: number,
  filled: number,
  base: number,
): number {
  return filled > current ? filled : Math.min(base, current)
}

/** Limits a span to what the widget and range allow. */
export function clampSpan(
  widget: TheSeamDashboardGridWidget,
  span: number,
  range: TheSeamDashboardGridRange,
): number {
  const minSpan = widget.minSpan ?? DEFAULT_MIN_SPAN
  return Math.min(Math.max(span, minSpan), GRID_RANGE_COLUMNS[range])
}

/** Places widgets left to right, starting a new row when one is full. */
export function defaultItems(
  widgets: readonly TheSeamDashboardGridWidget[],
  range: TheSeamDashboardGridRange,
): TheSeamDashboardGridItem[] {
  let nextCol = 0
  return widgets.map((widget) => {
    const wanted =
      typeof widget.span === 'number' ? widget.span : widget.span?.[range]
    const span = clampSpan(widget, wanted ?? DEFAULT_SPAN, range)
    const col = nextCol + span > GRID_RANGE_COLUMNS[range] ? 0 : nextCol
    nextCol = col + span
    return { widgetId: widget.widgetId, col, span }
  })
}
