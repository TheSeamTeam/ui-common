import { DestroyRef, inject, Injectable, Signal, signal } from '@angular/core'

import { TheSeamTabsGroup } from '../tabs/tabs-group'

/** Connects the `seamTabs` and the panel of one layout, in either order. */
@Injectable()
export class TheSeamTabsConnector {
  private readonly _group = signal<TheSeamTabsGroup | undefined>(undefined)
  private readonly _panelId = signal<Signal<string> | undefined>(undefined)

  /** `undefined` when the layout has no `seamTabs`, as with routed tabs. */
  readonly group = this._group.asReadonly()
  readonly panelId = this._panelId.asReadonly()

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

  /** Call from the constructor of the panel. */
  connectPanel(id: Signal<string>): void {
    this._panelId.set(id)
    inject(DestroyRef).onDestroy(() =>
      this._panelId.update((current) => (current === id ? undefined : current)),
    )
  }
}
