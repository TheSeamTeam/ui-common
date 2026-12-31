import {
  booleanAttribute,
  computed,
  Directive,
  ElementRef,
  inject,
  input,
  OnInit,
  signal,
} from '@angular/core'

import { THE_SEAM_TABS_GROUP } from './tabs-group'

let nextId = 0

/** A tab in `seamTabs`. */
@Directive({
  selector: 'button[seamTab]',
  exportAs: 'seamTab',
  host: {
    class: 'seam-tabs__tab',
    type: 'button',
    role: 'tab',
    '[class.seam-tabs__tab--active]': 'isActive()',
    '[class.seam-tabs__tab--disabled]': 'disabled()',
    '[disabled]': 'disabled()',
    '[attr.id]': 'id()',
    '[attr.aria-selected]': 'isActive()',
    '[attr.aria-controls]': 'isActive() ? _group.panelId() : null',
    '[attr.tabindex]': '_group.tabStop() === seamTab() ? 0 : -1',
    '(click)': '_group.select(seamTab())',
  },
})
export class TheSeamTabDirective implements OnInit {
  readonly _group = inject(THE_SEAM_TABS_GROUP)

  readonly element: HTMLButtonElement = inject(ElementRef).nativeElement

  /** A name that is unique among its tabs. */
  readonly seamTab = input.required<string>()

  /** Stops the user from picking the tab. The page can still show it. */
  readonly disabled = input(false, { transform: booleanAttribute })

  readonly id = input(`seam-tab-${++nextId}`)

  /** Whether the inputs are set, which is later for a tab in an `@if`. */
  readonly _isReady = signal(false)

  // A template can read this before the name is set, which would throw.
  readonly isActive = computed(
    () => this._isReady() && this._group.currentTab() === this.seamTab(),
  )

  ngOnInit() {
    this._isReady.set(true)
  }
}
