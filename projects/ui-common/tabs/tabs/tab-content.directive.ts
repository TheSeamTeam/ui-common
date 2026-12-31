import {
  Directive,
  effect,
  inject,
  input,
  TemplateRef,
  untracked,
  ViewContainerRef,
} from '@angular/core'

import { TheSeamTabsPanelDirective } from '../tabs-layout/tabs-panel.directive'

/**
 * The content of a `seamTab`, inside a `seamTabsPanel`. It is created when its
 * tab becomes active, and destroyed when another tab does.
 */
@Directive({ selector: '[seamTabContent]' })
export class TheSeamTabContentDirective {
  private readonly _panel = inject(TheSeamTabsPanelDirective)
  private readonly _template = inject(TemplateRef)
  private readonly _viewContainer = inject(ViewContainerRef)

  /** The name of the tab. */
  readonly seamTabContent = input.required<string>()

  constructor() {
    effect(() => {
      const isShown =
        this._panel._group()?.currentTab() === this.seamTabContent()
      untracked(() => {
        if (!isShown) {
          this._viewContainer.clear()
        } else if (this._viewContainer.length === 0) {
          this._viewContainer.createEmbeddedView(this._template)
        }
      })
    })
  }
}
