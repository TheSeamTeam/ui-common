import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  ViewEncapsulation,
} from '@angular/core'

import { THE_SEAM_TABS_CONFIG, TheSeamTabsDirection } from '../tabs-config'
import { TheSeamTabsConnector } from './tabs-connector'
import {
  THE_SEAM_TABS_LAYOUT,
  TheSeamTabsLayoutAccessor,
} from './tabs-layout-token'

/** Places tabs above or beside a `seamTabsPanel`. */
@Component({
  selector: 'seam-tabs-layout',
  template: '<ng-content />',
  styleUrls: ['./tabs-layout.component.scss'],
  encapsulation: ViewEncapsulation.None,
  host: {
    class: 'seam-tabs-layout',
    '[class.seam-tabs-layout--horizontal]':
      'resolvedDirection() === "horizontal"',
    '[class.seam-tabs-layout--vertical]': 'resolvedDirection() === "vertical"',
  },
  providers: [
    TheSeamTabsConnector,
    { provide: THE_SEAM_TABS_LAYOUT, useExisting: TheSeamTabsLayoutComponent },
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TheSeamTabsLayoutComponent implements TheSeamTabsLayoutAccessor {
  private readonly _config = inject(THE_SEAM_TABS_CONFIG)

  /** Also sets the direction of the tabs, over their own `direction` input. */
  readonly direction = input<TheSeamTabsDirection | undefined | null>()

  readonly resolvedDirection = computed<TheSeamTabsDirection>(
    () => this.direction() ?? this._config.direction ?? 'horizontal',
  )
}
