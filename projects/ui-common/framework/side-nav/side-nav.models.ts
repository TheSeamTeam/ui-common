import { IsActiveMatchOptions, UrlCreationOptions } from '@angular/router'
import { SeamIcon } from '@theseam/ui-common/icon'
import type { ThemeTypes } from '@theseam/ui-common/models'

export interface ISideNavItemState {
  // parent?: ISideNavItem
  active: boolean
  expanded: boolean
}

export interface SideNavItemCanHaveState {
  /**
   * This prop is managed by the SideNav. If manually set it will be overwritten.
   *
   * @ignore
   */
  __state?: ISideNavItemState
}

export interface SideNavItemCanBeActive {
  /**
   * Can navigate, when active.
   *
   * Enable if you need to receive events when the item is already active, such
   * as observing `NavigationSkipped` router events.
   *
   * Default: false
   */
  activeNavigatable?: boolean
}

export interface SideNavItemCanHaveChildren {
  /**
   * Identifies the item's group, when controlling it from code, in group events
   * and when persisting its expanded state. Must be unique within a side nav.
   */
  id?: string

  children?: ISideNavItem[]
}

export interface ISideNavItemBase<T extends string>
  extends SideNavItemCanHaveState {
  /**
   * default: 'route'
   */
  itemType?: T

  badge?: ISideNavBadge
}

export interface ISideNavTitle extends ISideNavItemBase<'title'> {
  label?: string
}

export interface ISideNavDivider extends ISideNavItemBase<'divider'> {
  label?: string
}

export interface ISideNavBadge {
  text?: string

  theme?: ThemeTypes

  /**
   * Content to provide to assistive technology, such as screen readers.
   */
  srContent?: string

  tooltip?: string | SideNavItemBadgeTooltip
}

export interface ISideNavBasic
  extends ISideNavItemBase<'basic'>,
    SideNavItemCanHaveChildren {
  icon?: SeamIcon
  label: string
}

export interface ISideNavLink
  extends ISideNavItemBase<'link'>,
    Partial<
      Pick<
        UrlCreationOptions,
        'queryParams' | 'fragment' | 'queryParamsHandling' | 'preserveFragment'
      >
    >,
    SideNavItemCanHaveChildren,
    SideNavItemCanBeActive {
  icon?: SeamIcon
  label: string

  link?: any[] | string

  /**
   * Default: { paths: 'subset', queryParams: 'subset', fragment: 'ignored', matrixParams: 'ignored' }
   */
  matchOptions?: Partial<IsActiveMatchOptions>
}

export interface ISideNavButton
  extends ISideNavItemBase<'button'>,
    SideNavItemCanBeActive {
  onClick: (event: MouseEvent) => void
}

export type ISideNavItem =
  | ISideNavTitle
  | ISideNavDivider
  | ISideNavBasic
  | ISideNavLink
  | ISideNavButton

export interface SideNavItemStateChanged {
  item: ISideNavItem
  prop: string
  prevValue: any
  newValue: any
}

/**
 * An item with children, or its `id`.
 */
export type TheSeamSideNavGroupRef = string | ISideNavItem

/**
 * - `user`: The group's toggle was clicked.
 * - `app`: A method, such as `toggleGroup`, was called.
 * - `route`: The active page moved into or out of the group.
 * - `preferences`: Saved state was applied.
 */
export type TheSeamSideNavGroupChangeSource =
  | 'user'
  | 'app'
  | 'route'
  | 'preferences'

export interface TheSeamSideNavGroupExpandedChange {
  item: ISideNavItem
  expanded: boolean
  source: TheSeamSideNavGroupChangeSource
}

export interface SideNavItemBadgeTooltip {
  tooltip?: string
  class?: string
  placement?: string
  container?: string
  disabled?: boolean
}

/**
 * When `never`, menu item tooltip is always disabled.
 * When `always`, menu item tooltip is always enabled.
 * When `collapseOnly`, menu item tooltip is enabled only when the sidenav is collapsed.
 */
export type SideNavItemMenuItemTooltipBehavior =
  | 'never'
  | 'always'
  | 'collapseOnly'

export interface SideNavItemMenuItemTooltipConfig {
  class?: string
  placement?: string
  container?: string
  behavior?: SideNavItemMenuItemTooltipBehavior
}
