import { ComponentType } from '@angular/cdk/portal'

/**
 * A group of container widths that share a layout:
 *
 * - `wide`: over 1300px, 12 columns
 * - `medium`: over 800px, 8 columns
 * - `narrow`: 800px or less, 4 columns
 */
export type TheSeamDashboardGridRange = 'wide' | 'medium' | 'narrow'

/**
 * Where a widget is in a layout. Its distance from the top isn't stored,
 * because it depends on the heights of the widgets before it in the list.
 */
export interface TheSeamDashboardGridItem {
  readonly widgetId: string
  /** The first column the widget covers, starting at 0. */
  readonly col: number
  /** How many columns the widget covers. */
  readonly span: number
}

export interface TheSeamDashboardGridWidget {
  /** Identifies the widget in saved layouts. Must be unique in the grid. */
  widgetId: string

  /** A component, or the id of one to load with `TheSeamDynamicComponentLoader`. */
  component: ComponentType<unknown> | string

  /** Name used for screen readers. Defaults to `widgetId`. */
  label?: string

  /**
   * How many columns the widget covers by default. A number applies to every
   * range, up to its number of columns. Defaults to 4, which is a third of the
   * `wide` range, half of `medium` and all of `narrow`.
   */
  span?: number | Partial<Record<TheSeamDashboardGridRange, number>>

  /** The fewest columns a user can shrink the widget to. Defaults to 2. */
  minSpan?: number

  /**
   * Whether users can change the widget's width. Defaults to true. Turn it off
   * for widgets such as full-width headings.
   */
  resizable?: boolean
}

export interface TheSeamDashboardGridLayoutChange {
  /** The range that was changed. Other ranges keep their own layout. */
  range: TheSeamDashboardGridRange
  items: TheSeamDashboardGridItem[]
}
