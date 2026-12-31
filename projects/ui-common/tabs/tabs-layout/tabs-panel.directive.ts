import {
  computed,
  Directive,
  HostAttributeToken,
  inject,
  input,
} from '@angular/core'

import { TheSeamTabsConnector } from './tabs-connector'
import { THE_SEAM_TABS_LAYOUT } from './tabs-layout-token'

let nextId = 0

/** The content area of a `seam-tabs-layout`. */
@Directive({
  selector: '[seamTabsPanel]',
  host: {
    class: 'seam-tabs-panel',
    '[attr.id]': '_hostId()',
    '[attr.role]': '_role()',
    '[attr.aria-labelledby]': '_labelledBy()',
  },
  providers: [
    // Routed components inherit the injector of their outlet, so without this,
    // tabs on a page shown in this panel would find the outer layout.
    { provide: THE_SEAM_TABS_LAYOUT, useValue: null },
  ],
})
export class TheSeamTabsPanelDirective {
  private readonly _connector = inject(TheSeamTabsConnector, { optional: true })
  private readonly _ownRole = inject(new HostAttributeToken('role'), {
    optional: true,
  })
  private readonly _ownLabelledBy = inject(
    new HostAttributeToken('aria-labelledby'),
    { optional: true },
  )
  private readonly _generatedId = `seam-tabs-panel-${++nextId}`

  /** Generated when it isn't set and the layout contains `seamTabs`. */
  readonly id = input<string>()

  /** The `seamTabs` that this panel shows the content of. */
  readonly _group = computed(() => this._connector?.group())

  // The panel is only a `tabpanel` for `seamTabs`. Routed tabs are links.
  readonly _hostId = computed(
    () => this.id() ?? (this._group() ? this._generatedId : null),
  )
  readonly _role = computed(() => (this._group() ? 'tabpanel' : this._ownRole))
  readonly _labelledBy = computed(() => {
    const group = this._group()
    return group ? (group.activeTabId() ?? null) : this._ownLabelledBy
  })

  constructor() {
    this._connector?.connectPanel(
      computed(() => this.id() ?? this._generatedId),
    )
  }
}
