import {
  TheSeamDashboardGridItem,
  TheSeamDashboardGridRange,
  TheSeamDashboardGridWidget,
} from './dashboard-grid.models'
import { clampSpan, defaultItems, GRID_RANGE_COLUMNS } from './grid-layout'

export interface TheSeamDashboardGridPreferences_v1 {
  version: 1
  /** Only has the ranges that the user changed. */
  layouts: Partial<
    Record<TheSeamDashboardGridRange, { items: TheSeamDashboardGridItem[] }>
  >
}

export type TheSeamDashboardGridPreferences = TheSeamDashboardGridPreferences_v1

const CURRENT_VERSION = 1

export type ParsedGridPreferences =
  | { status: 'ok'; preferences: TheSeamDashboardGridPreferences }
  | { status: 'empty' | 'invalid' | 'newer' }

export function emptyGridPreferences(): TheSeamDashboardGridPreferences {
  return { version: CURRENT_VERSION, layouts: {} }
}

export function parseGridPreferences(
  value: string | null | undefined,
): ParsedGridPreferences {
  if (!value) {
    return { status: 'empty' }
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(value)
  } catch {
    return { status: 'invalid' }
  }

  if (!isRecord(parsed)) {
    return { status: 'invalid' }
  }
  // Accessors commonly return an empty object for a missing preference.
  if (Object.keys(parsed).length === 0) {
    return { status: 'empty' }
  }
  const version = parsed['version']
  if (typeof version === 'number' && version > CURRENT_VERSION) {
    return { status: 'newer' }
  }
  return isCurrentPreferences(parsed)
    ? { status: 'ok', preferences: parsed }
    : { status: 'invalid' }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isCurrentPreferences(
  value: unknown,
): value is TheSeamDashboardGridPreferences {
  return (
    isRecord(value) &&
    value['version'] === CURRENT_VERSION &&
    isRecord(value['layouts']) &&
    Object.values(value['layouts']).every(
      (layout) =>
        isRecord(layout) &&
        Array.isArray(layout['items']) &&
        layout['items'].every(isItem),
    )
  )
}

function isItem(value: unknown): value is TheSeamDashboardGridItem {
  return (
    isRecord(value) &&
    typeof value['widgetId'] === 'string' &&
    Number.isInteger(value['col']) &&
    Number.isInteger(value['span'])
  )
}

/**
 * Applies a saved layout to the widgets that are available now. Widgets that
 * weren't saved go at the end, in their default column.
 */
export function resolveItems(
  saved: readonly TheSeamDashboardGridItem[] | undefined,
  widgets: readonly TheSeamDashboardGridWidget[],
  range: TheSeamDashboardGridRange,
): TheSeamDashboardGridItem[] {
  const defaults = defaultItems(widgets, range)
  if (!saved) {
    return defaults
  }

  const remaining = new Map(widgets.map((w) => [w.widgetId, w]))
  const items: TheSeamDashboardGridItem[] = []
  for (const { widgetId, col, span: savedSpan } of saved) {
    const widget = remaining.get(widgetId)
    if (widget) {
      remaining.delete(widgetId)
      const span = clampSpan(widget, savedSpan, range)
      const maxCol = GRID_RANGE_COLUMNS[range] - span
      items.push({
        widgetId,
        col: Math.min(Math.max(col, 0), maxCol),
        span,
      })
    }
  }
  return [...items, ...defaults.filter((i) => remaining.has(i.widgetId))]
}

/**
 * Adds back saved widgets that aren't shown now, such as ones hidden by
 * permissions, so that they keep their place. Each goes after the widget it
 * followed in the saved layout.
 */
export function withHiddenItems(
  visible: readonly TheSeamDashboardGridItem[],
  saved: readonly TheSeamDashboardGridItem[] | undefined,
): TheSeamDashboardGridItem[] {
  const merged = [...visible]
  const visibleIds = new Set(visible.map((i) => i.widgetId))

  saved?.forEach((item, index) => {
    if (!visibleIds.has(item.widgetId)) {
      const previous = saved[index - 1]?.widgetId
      const previousIndex = merged.findIndex((i) => i.widgetId === previous)
      merged.splice(previousIndex + 1, 0, item)
    }
  })
  return merged
}
