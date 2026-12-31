import { DestroyRef, inject, Injectable, signal } from '@angular/core'

import { TheSeamTabsGroup } from '../tabs/tabs-group'

/** Connects the `seamTabs` and the panel of one layout, in either order. */
@Injectable()
export class TheSeamTabsConnector {
  private readonly _group = signal<TheSeamTabsGroup | undefined>(undefined)

  /** `undefined` when the layout has no `seamTabs`, as with routed tabs. */
  readonly group = this._group.asReadonly()

  /** The element id of the panel. Set by the panel. */
  readonly panelId = signal<string | undefined>(undefined)

  /** Call from the constructor of the tabs. */
  connectGroup(group: TheSeamTabsGroup): void {
    this._group.set(group)
    // The replacement can be created before the old one is destroyed.
    inject(DestroyRef).onDestroy(() =>
      this._group.update((current) =>
        current === group ? undefined : current,
      ),
    )
  }
}
