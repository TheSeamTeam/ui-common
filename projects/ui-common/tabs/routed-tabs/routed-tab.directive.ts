import { Directive, ElementRef, inject, signal } from '@angular/core'
import { takeUntilDestroyed } from '@angular/core/rxjs-interop'
import { RouterLink, RouterLinkActive } from '@angular/router'

/**
 * A tab that is a router link. It is active while its link matches the URL.
 *
 * Don't add `routerLinkActive` to the same link, because this directive already
 * applies it.
 */
@Directive({
  selector: 'a[seamRoutedTab]',
  exportAs: 'seamRoutedTab',
  hostDirectives: [
    { directive: RouterLinkActive, inputs: ['routerLinkActiveOptions'] },
  ],
  host: {
    class: 'seam-tabs__tab',
    '[class.seam-tabs__tab--active]': 'isActive()',
    '[class.seam-tabs__tab--disabled]': '_isDisabled',
    '[attr.aria-disabled]': '_isDisabled || null',
  },
})
export class TheSeamRoutedTabDirective {
  // Required, so a page that doesn't import `RouterLink` gets an error instead
  // of a link that does nothing.
  private readonly _routerLink = inject(RouterLink, { self: true })
  private readonly _routerLinkActive = inject(RouterLinkActive, { self: true })

  readonly element: HTMLAnchorElement = inject(ElementRef).nativeElement

  private readonly _isActive = signal(false)
  readonly isActive = this._isActive.asReadonly()

  /** Whether the link has nowhere to go, as with `[routerLink]="null"`. */
  get _isDisabled(): boolean {
    return this._routerLink.urlTree === null
  }

  constructor() {
    this._routerLinkActive.ariaCurrentWhenActive = 'page'
    this._routerLinkActive.isActiveChange
      .pipe(takeUntilDestroyed())
      .subscribe((isActive) => this._isActive.set(isActive))
  }
}
