import {
  computed,
  Directive,
  effect,
  ElementRef,
  inject,
  Renderer2,
} from '@angular/core'

import { TheSeamTabsConnector } from './tabs-connector'
import { THE_SEAM_TABS_LAYOUT } from './tabs-layout-token'

let nextId = 0

/** The content area of a `seam-tabs-layout`. */
@Directive({
  selector: '[seamTabsPanel]',
  host: { class: 'seam-tabs-panel' },
  // Routed components inherit the injector of their outlet, so without this,
  // tabs on a page shown in this panel would find the outer layout.
  providers: [{ provide: THE_SEAM_TABS_LAYOUT, useValue: null }],
})
export class TheSeamTabsPanelDirective {
  private readonly _connector = inject(TheSeamTabsConnector, { optional: true })
  private readonly _element: HTMLElement = inject(ElementRef).nativeElement
  private readonly _renderer = inject(Renderer2)

  /** The `seamTabs` that this panel shows the content of. */
  readonly _group = computed(() => this._connector?.group())

  constructor() {
    // The panel is only a `tabpanel` for `seamTabs`, because routed tabs are
    // links. These aren't host bindings, because those would also remove the
    // attributes that a page binds itself.
    effect((onCleanup) => {
      if (!this._group()) {
        return
      }
      const id = this._element.id || `seam-tabs-panel-${++nextId}`
      const restoreId = this._setAttribute('id', id)
      const restoreRole = this._setAttribute('role', 'tabpanel')
      this._connector?.panelId.set(id)
      onCleanup(() => {
        this._connector?.panelId.set(undefined)
        restoreId()
        restoreRole()
      })
    })
    effect((onCleanup) => {
      const tabId = this._group()?.activeTabId()
      if (tabId) {
        onCleanup(this._setAttribute('aria-labelledby', tabId))
      }
    })
  }

  /** Returns a function that puts the previous value back. */
  private _setAttribute(name: string, value: string): () => void {
    const previous = this._element.getAttribute(name)
    this._renderer.setAttribute(this._element, name, value)
    return () =>
      previous === null
        ? this._renderer.removeAttribute(this._element, name)
        : this._renderer.setAttribute(this._element, name, previous)
  }
}
