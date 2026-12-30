import {
  EnvironmentProviders,
  InjectionToken,
  makeEnvironmentProviders,
} from '@angular/core'

export type TheSeamTabsDirection = 'horizontal' | 'vertical'

/** How horizontal tabs behave when they don't fit on one line. */
export type TheSeamTabsOverflow = 'scroll' | 'wrap'

/** Defaults for tabs that don't set the matching input. */
export interface TheSeamTabsConfig {
  /** Defaults to `horizontal`. */
  direction?: TheSeamTabsDirection

  /** Defaults to `scroll`. */
  overflow?: TheSeamTabsOverflow
}

export const THE_SEAM_TABS_CONFIG = new InjectionToken<TheSeamTabsConfig>(
  'THE_SEAM_TABS_CONFIG',
  { providedIn: 'root', factory: () => ({}) },
)

/** Sets the defaults for every tabs component in the application or route. */
export function provideTheSeamTabs(
  config: TheSeamTabsConfig = {},
): EnvironmentProviders {
  return makeEnvironmentProviders([
    { provide: THE_SEAM_TABS_CONFIG, useValue: config },
  ])
}
