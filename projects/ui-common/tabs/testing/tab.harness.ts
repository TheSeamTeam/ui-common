import {
  BaseHarnessFilters,
  ComponentHarnessConstructor,
  ContentContainerComponentHarness,
  HarnessPredicate,
} from '@angular/cdk/testing'

/** A set of criteria that can be used to filter a list of `TheSeamTabHarness` instances. */
export interface TheSeamTabHarnessFilters extends BaseHarnessFilters {
  /** Only find tabs whose text matches the given value. */
  text?: string | RegExp
  /** Only find tabs that are, or are not, active. */
  active?: boolean
}

export class TheSeamTabHarness extends ContentContainerComponentHarness<string> {
  /** The selector for the host element of a `TheSeamTabDirective` instance. */
  static hostSelector = 'button.seam-tabs__tab'

  static with<T extends TheSeamTabHarness>(
    this: ComponentHarnessConstructor<T>,
    options: TheSeamTabHarnessFilters = {},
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

  async isActive(): Promise<boolean> {
    return (await (await this.host()).getAttribute('aria-selected')) === 'true'
  }

  async isDisabled(): Promise<boolean> {
    return (await this.host()).getProperty<boolean>('disabled')
  }

  async isFocused(): Promise<boolean> {
    return (await this.host()).isFocused()
  }

  async click(): Promise<void> {
    return (await this.host()).click()
  }
}
