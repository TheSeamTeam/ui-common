import { InjectionToken } from '@angular/core'
import type { Observable } from 'rxjs'

import type { ISideNavItem } from './side-nav.models'

export interface SideNavAccessor {
  overlay: boolean
  collapse(): void
  /**
   * Toggles an item's group, as a user action. When missing, an item toggles
   * only itself.
   */
  userToggleGroup?(item: ISideNavItem): void
  /**
   * Emits when the state of any item changes.
   */
  itemStateChanged$?: Observable<unknown>
}

export const THESEAM_SIDE_NAV_ACCESSOR = new InjectionToken<SideNavAccessor>(
  'THESEAM_SIDE_NAV_ACCESSOR',
)

export interface SideNavConfig {
  /**
   * Default: false
   */
  activeNavigatable: boolean
}

export const THESEAM_SIDE_NAV_CONFIG = new InjectionToken<SideNavConfig>(
  'THESEAM_SIDE_NAV_CONFIG',
)

export const DEFAULT_SIDE_NAV_CONFIG: SideNavConfig = {
  activeNavigatable: false,
}
