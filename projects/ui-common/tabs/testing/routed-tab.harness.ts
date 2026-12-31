import {
  BaseHarnessFilters,
  ComponentHarnessConstructor,
  ContentContainerComponentHarness,
  HarnessPredicate,
} from '@angular/cdk/testing'

/** A set of criteria that can be used to filter a list of `TheSeamRoutedTabHarness` instances. */
export interface TheSeamRoutedTabHarnessFilters extends BaseHarnessFilters {
  /** Only find tabs whose text matches the given value. */
  text?: string | RegExp
  /** Only find tabs that are, or are not, active. */
  active?: boolean
}

export class TheSeamRoutedTabHarness extends ContentContainerComponentHarness<string> {
  /** The selector for the host element of a `TheSeamRoutedTabDirective` instance. */
  static hostSelector = 'a[seamRoutedTab]'

  static with<T extends TheSeamRoutedTabHarness>(
    this: ComponentHarnessConstructor<T>,
    options: TheSeamRoutedTabHarnessFilters = {},
  ): HarnessPredicate<T> {
    return new HarnessPredicate(this, options)
      .addOption('text', options.text, (harness, text) =>
        HarnessPredicate.stringMatches(harness.getText(), text),
      )
      .addOption(
        'active',
        options.active,
        async (harness, active) => (await harness.isActive()) === active,
      )
  }

  async getText(): Promise<string> {
    return (await this.host()).text()
  }

  /** Gets the link's URL, or `null` when the tab is disabled. */
  async getHref(): Promise<string | null> {
    return (await this.host()).getAttribute('href')
  }

  async isActive(): Promise<boolean> {
    return (await (await this.host()).getAttribute('aria-current')) === 'page'
  }

  async isDisabled(): Promise<boolean> {
    return (await (await this.host()).getAttribute('aria-disabled')) === 'true'
  }

  async click(): Promise<void> {
    return (await this.host()).click()
  }
}
