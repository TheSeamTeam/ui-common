import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
} from '@angular/core'

import {
  THE_SEAM_TABS_CONFIG,
  TheSeamTabsDirection,
  TheSeamTabsOverflow,
} from '../tabs-config'
import { THE_SEAM_TABS_LAYOUT } from '../tabs-layout/tabs-layout-token'

/**
 * A nav of router links styled as tabs. The URL decides which tab is active, and
 * the page supplies the `<router-outlet>`.
 */
@Component({
  // eslint-disable-next-line @angular-eslint/component-selector
  selector: 'nav[seamRoutedTabs]',
  templateUrl: './routed-tabs.component.html',
  host: {
    class: 'seam-tabs',
    '[class.seam-tabs--horizontal]': 'resolvedDirection() === "horizontal"',
    '[class.seam-tabs--vertical]': 'resolvedDirection() === "vertical"',
    '[class.seam-tabs--scroll]': '_scrollEnabled()',
    '[class.seam-tabs--wrap]': '_wrapEnabled()',
    '[class.seam-tabs--in-layout]': '_inLayout',
  },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TheSeamRoutedTabsComponent {
  private readonly _config = inject(THE_SEAM_TABS_CONFIG)
  private readonly _layout = inject(THE_SEAM_TABS_LAYOUT, { optional: true })

  /** Ignored inside a `seam-tabs-layout`, which sets the direction instead. */
  readonly direction = input<TheSeamTabsDirection | undefined | null>()

  /** What to do when horizontal tabs don't fit on one line. */
  readonly overflow = input<TheSeamTabsOverflow | undefined | null>()

  readonly resolvedDirection = computed<TheSeamTabsDirection>(
    () =>
      this._layout?.resolvedDirection() ??
      this.direction() ??
      this._config.direction ??
      'horizontal',
  )

  readonly resolvedOverflow = computed<TheSeamTabsOverflow>(
    () => this.overflow() ?? this._config.overflow ?? 'scroll',
  )

  readonly _inLayout = !!this._layout

  readonly _scrollEnabled = computed(
    () =>
      this.resolvedDirection() === 'horizontal' &&
      this.resolvedOverflow() === 'scroll',
  )

  readonly _wrapEnabled = computed(
    () =>
      this.resolvedDirection() === 'horizontal' &&
      this.resolvedOverflow() === 'wrap',
  )
}
