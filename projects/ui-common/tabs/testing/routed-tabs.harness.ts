import {
  BaseHarnessFilters,
  ComponentHarness,
  ComponentHarnessConstructor,
  HarnessPredicate,
} from '@angular/cdk/testing'

import { TheSeamTabsDirection } from '../tabs-config'
import {
  TheSeamRoutedTabHarness,
  TheSeamRoutedTabHarnessFilters,
} from './routed-tab.harness'

export class TheSeamRoutedTabsHarness extends ComponentHarness {
  /** The selector for the host element of a `TheSeamRoutedTabsComponent` instance. */
  static hostSelector = 'nav[seamRoutedTabs]'

  static with<T extends TheSeamRoutedTabsHarness>(
    this: ComponentHarnessConstructor<T>,
    options: BaseHarnessFilters = {},
  ): HarnessPredicate<T> {
    return new HarnessPredicate(this, options)
  }

  /** Gets the tabs in the order they are displayed. */
  async getTabs(
    filter: TheSeamRoutedTabHarnessFilters = {},
  ): Promise<TheSeamRoutedTabHarness[]> {
    return this.locatorForAll(TheSeamRoutedTabHarness.with(filter))()
  }

  async getActiveTab(): Promise<TheSeamRoutedTabHarness | null> {
    return this.locatorForOptional(
      TheSeamRoutedTabHarness.with({ active: true }),
    )()
  }

  async getDirection(): Promise<TheSeamTabsDirection> {
    return (await (await this.host()).hasClass('seam-tabs--vertical'))
      ? 'vertical'
      : 'horizontal'
  }
}
