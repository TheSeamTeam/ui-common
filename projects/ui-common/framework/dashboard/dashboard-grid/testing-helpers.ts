import { TheSeamDashboardGridItem } from './dashboard-grid.models'
import { GridMeasurements } from './grid-layout'

/** Helpers for this folder's specs. */

export function at(
  widgetId: string,
  col: number,
  span: number,
): TheSeamDashboardGridItem {
  return { widgetId, col, span }
}

export function measure(heights: Record<string, number>): GridMeasurements {
  return { heights: new Map(Object.entries(heights)), gap: 30 }
}
