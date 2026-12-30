import { InjectionToken, Signal } from '@angular/core'

import { TheSeamTabsDirection } from '../tabs-config'

/** What tabs need to know about the layout that contains them. */
export interface TheSeamTabsLayoutAccessor {
  readonly resolvedDirection: Signal<TheSeamTabsDirection>
}

/**
 * The layout that tabs belong to. It is `null` inside a layout's panel, so tabs
 * nested in the panel's content don't use the outer layout.
 */
export const THE_SEAM_TABS_LAYOUT =
  new InjectionToken<TheSeamTabsLayoutAccessor | null>('THE_SEAM_TABS_LAYOUT')
