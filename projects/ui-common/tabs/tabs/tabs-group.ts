import { InjectionToken, Signal } from '@angular/core'

/** What a tab and a panel need to know about the tabs they belong to. */
export interface TheSeamTabsGroup {
  readonly currentTab: Signal<string | undefined>

  /** The element id of the active tab. */
  readonly activeTabId: Signal<string | undefined>

  /** The element id of the panel, when there is one. */
  readonly panelId: Signal<string | undefined>

  /** The name of the only tab in the page's tab order. */
  readonly tabStop: Signal<string | undefined>

  /** Selects a tab for the user. */
  select(name: string): void
}

export const THE_SEAM_TABS_GROUP = new InjectionToken<TheSeamTabsGroup>(
  'THE_SEAM_TABS_GROUP',
)
