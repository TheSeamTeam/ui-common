import {
  BaseHarnessFilters,
  ComponentHarness,
  ComponentHarnessConstructor,
  HarnessPredicate,
} from '@angular/cdk/testing'

import { TheSeamTabsDirection } from '../tabs-config'
import { TheSeamTabHarness, TheSeamTabHarnessFilters } from './tab.harness'

export class TheSeamTabsHarness extends ComponentHarness {
  /** The selector for the host element of a `TheSeamTabsComponent` instance. */
  static hostSelector = '.seam-tabs[role="tablist"]'

  static with<T extends TheSeamTabsHarness>(
    this: ComponentHarnessConstructor<T>,
    options: BaseHarnessFilters = {},
  ): HarnessPredicate<T> {
    return new HarnessPredicate(this, options)
  }

  /** Gets the tabs in the order they are displayed. */
  async getTabs(
    filter: TheSeamTabHarnessFilters = {},
  ): Promise<TheSeamTabHarness[]> {
    return this.locatorForAll(TheSeamTabHarness.with(filter))()
  }

  async getActiveTab(): Promise<TheSeamTabHarness | null> {
    return this.locatorForOptional(TheSeamTabHarness.with({ active: true }))()
  }

  async getDirection(): Promise<TheSeamTabsDirection> {
    return (await (await this.host()).hasClass('seam-tabs--vertical'))
      ? 'vertical'
      : 'horizontal'
  }
}
