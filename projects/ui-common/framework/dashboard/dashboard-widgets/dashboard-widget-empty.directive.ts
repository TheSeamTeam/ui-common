import {
  Directive,
  ElementRef,
  inject,
  NgZone,
  OnDestroy,
  OnInit,
} from '@angular/core'

const ITEM_CLASS = 'dashboard-widgets-list-item'
const EMPTY_CLASS = `${ITEM_CLASS}--empty`

/**
 * Marks the closest list item as empty while the host has no height, so the
 * item's margin can be removed.
 *
 * The item isn't hidden, because the host would then always measure zero and
 * never report that its content came back.
 */
@Directive({
  selector: '[seamDashboardWidgetEmpty]',
})
export class DashboardWidgetEmptyDirective implements OnInit, OnDestroy {
  private readonly _element =
    inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  private readonly _ngZone = inject(NgZone)

  private _observer?: ResizeObserver

  ngOnInit() {
    // Not available in jsdom, which apps use for tests.
    if (typeof ResizeObserver === 'undefined') {
      return
    }

    this._ngZone.runOutsideAngular(() => {
      this._observer = new ResizeObserver(() => {
        this._element
          .closest(`.${ITEM_CLASS}`)
          ?.classList.toggle(EMPTY_CLASS, this._element.offsetHeight === 0)
      })
      this._observer.observe(this._element)
    })
  }

  ngOnDestroy() {
    this._observer?.disconnect()
  }
}
