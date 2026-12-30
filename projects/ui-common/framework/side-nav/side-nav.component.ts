import { BooleanInput, coerceBooleanProperty } from '@angular/cdk/coercion'
import { PortalModule, TemplatePortal } from '@angular/cdk/portal'
import {
  afterNextRender,
  ANIMATION_MODULE_TYPE,
  ChangeDetectionStrategy,
  Component,
  ContentChild,
  ElementRef,
  EventEmitter,
  HostBinding,
  inject,
  Inject,
  Injector,
  Input,
  NgZone,
  OnDestroy,
  OnInit,
  Optional,
  Output,
  TemplateRef,
  ViewContainerRef,
  ViewEncapsulation,
} from '@angular/core'
import { CommonModule } from '@angular/common'
import { A11yModule } from '@angular/cdk/a11y'
import {
  BehaviorSubject,
  combineLatest,
  EMPTY,
  Observable,
  Subject,
} from 'rxjs'
import {
  distinctUntilChanged,
  map,
  shareReplay,
  switchMap,
  takeUntil,
} from 'rxjs/operators'

import { faBars } from '@fortawesome/free-solid-svg-icons'
import { InputBoolean, InputNumber } from '@theseam/ui-common/core'
import { TheSeamLayoutService } from '@theseam/ui-common/layout'
import { SeamIcon } from '@theseam/ui-common/icon'
import { TheSeamOverlayScrollbarDirective } from '@theseam/ui-common/scrollbar'

import {
  TheSeamBaseLayoutNav,
  TheSeamBaseLayoutRef,
  THESEAM_BASE_LAYOUT_REF,
} from '../base-layout/index'

import { BaseLayoutSideBarFooterDirective } from '../base-layout/directives/base-layout-side-bar-footer.directive'
import { BaseLayoutSideBarHeaderDirective } from '../base-layout/directives/base-layout-side-bar-header.directive'
import {
  DEFAULT_SIDE_NAV_CONFIG,
  SideNavAccessor,
  SideNavConfig,
  THESEAM_SIDE_NAV_ACCESSOR,
  THESEAM_SIDE_NAV_CONFIG,
  TheSeamSideNavPersistState,
} from './side-nav-tokens'
import {
  ISideNavItem,
  SideNavItemMenuItemTooltipConfig,
  TheSeamSideNavGroupExpandedChange,
  TheSeamSideNavGroupRef,
} from './side-nav.models'
import { TheSeamSideNavPreferences } from './side-nav-preferences'
import { SideNavPreferencesService } from './side-nav-preferences.service'
import { TheSeamSideNavService } from './side-nav.service'
import { SideNavToggleComponent } from './side-nav-toggle/side-nav-toggle.component'
import { SideNavItemComponent } from './side-nav-item/side-nav-item.component'
import { coerceSideNavCssLength } from './side-nav-css-length'
import { applyItemConfig } from './side-nav-utils'

const EXPANDED_STATE = 'expanded'
const COLLAPSED_STATE = 'collapsed'

const EXPANDED_OVERLAY_STATE = 'expanded-overlay'
const COLLAPSED_OVERLAY_STATE = 'collapsed-overlay'

const EXPANDED_STATES = [EXPANDED_STATE, EXPANDED_OVERLAY_STATE]
const COLLAPSED_STATES = [COLLAPSED_STATE, COLLAPSED_OVERLAY_STATE]

const DEFAULT_WIDTH = '260px'
const DEFAULT_COLLAPSED_WIDTH = '50px'

const NO_TRANSITION_CLASS = 'side-nav--no-transition'

/**
 * @deprecated Not used since the side nav moved to CSS transitions. Will be
 * removed in the next major version.
 */
export function sideNavExpandStateChangeFn(fromState: string, toState: string) {
  return (
    fromState !== toState &&
    ((EXPANDED_STATES.indexOf(fromState) !== -1 &&
      COLLAPSED_STATES.indexOf(toState) !== -1) ||
      (EXPANDED_STATES.indexOf(toState) !== -1 &&
        COLLAPSED_STATES.indexOf(fromState) !== -1))
  )
}

@Component({
  selector: 'seam-side-nav',
  templateUrl: './side-nav.component.html',
  styleUrls: ['./side-nav.component.scss'],
  providers: [
    TheSeamSideNavService,
    SideNavPreferencesService,
    {
      provide: THESEAM_SIDE_NAV_ACCESSOR,
      useExisting: SideNavComponent,
    },
  ],
  imports: [
    CommonModule,
    A11yModule,
    TheSeamOverlayScrollbarDirective,
    PortalModule,
    SideNavItemComponent,
    SideNavToggleComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  standalone: true,
})
export class SideNavComponent
  implements OnInit, OnDestroy, TheSeamBaseLayoutNav, SideNavAccessor
{
  static ngAcceptInputType_hasHeaderToggle: BooleanInput

  private readonly _elementRef = inject<ElementRef<HTMLElement>>(ElementRef)
  private readonly _injector = inject(Injector)
  private readonly _preferences = inject(SideNavPreferencesService)
  private readonly _ngZone = inject(NgZone)
  private readonly _animationsDisabled =
    inject(ANIMATION_MODULE_TYPE, { optional: true }) === 'NoopAnimations'

  private readonly _ngUnsubscribe = new Subject<void>()

  private _transitionSkips = 0

  faBars = faBars

  _sideNavExpand = 'initial'

  @Input() @InputBoolean() hasHeaderToggle = true

  @Input() toggleIcon: SeamIcon | null | undefined = faBars

  @Input() toggleTpl: TemplateRef<any> | undefined | null

  @Input()
  get items(): ISideNavItem[] {
    return this._items.value
  }
  set items(value: ISideNavItem[]) {
    this._items.next(value)
  }
  private _items = new BehaviorSubject<ISideNavItem[]>([])
  public readonly items$: Observable<ISideNavItem[]>

  @Input() hideEmptyIcon: boolean | null | undefined

  @Input() @InputNumber(10) indentSize = 10

  @Input()
  get expanded(): boolean {
    return this._expanded.value
  }
  set expanded(value: boolean) {
    this._setExpanded(coerceBooleanProperty(value))
  }
  private _expanded = new BehaviorSubject<boolean>(true)
  public readonly expanded$ = this._expanded.asObservable()

  /**
   * The last expanded state while not an overlay. Restored when leaving mobile.
   */
  private _desktopExpanded = true

  /**
   * Width of the expanded side nav, when it is not an overlay. A number is
   * pixels.
   *
   * Default: 260px
   */
  @Input() navWidth: string | number | undefined | null

  /**
   * Width of the collapsed side nav, when it is not an overlay. A number is
   * pixels. Icons stay centered in this width, and stay in the same place when
   * the side nav expands.
   *
   * Default: 50px
   */
  @Input() navCollapsedWidth: string | number | undefined | null

  @HostBinding('style.--seam-side-nav-width') get _navWidthCssValue() {
    return coerceSideNavCssLength(this.navWidth, DEFAULT_WIDTH)
  }

  @HostBinding('style.--seam-side-nav-collapsed-width')
  get _navCollapsedWidthCssValue() {
    return coerceSideNavCssLength(
      this.navCollapsedWidth,
      DEFAULT_COLLAPSED_WIDTH,
    )
  }

  /**
   * The edge that the side nav expands from, when it is an overlay.
   */
  @Input() expandOrigin: 'left' | 'right' | 'top' | 'bottom' = 'left'

  /**
   * Height of the side nav, when it is an overlay.
   */
  @Input() expandHeight = '100%'

  /**
   * Width of the side nav, when it is an overlay. Use `navWidth` for the width
   * when it isn't.
   */
  @Input() expandWidth = 'calc(100vw - 50px)'

  @Input()
  get overlay(): boolean {
    return this._overlay.value
  }
  set overlay(value: boolean) {
    this._overlay.next(coerceBooleanProperty(value))
  }
  private _overlay = new BehaviorSubject<boolean>(false)
  public readonly overlay$ = this._overlay.asObservable()

  /**
   * Saves the expanded state of the side nav and its item groups under this key,
   * using the provided `THESEAM_SIDE_NAV_PREFERENCES_ACCESSOR`. Only groups with
   * an `id` are saved.
   */
  @Input()
  get preferencesKey(): string | undefined | null {
    return this._preferencesKey.value
  }
  set preferencesKey(value: string | undefined | null) {
    this._preferencesKey.next(value)
  }
  private readonly _preferencesKey = new BehaviorSubject<
    string | undefined | null
  >(undefined)

  /**
   * Which expanded states are saved, when `preferencesKey` is set.
   *
   * Default: 'both', unless set in `THESEAM_SIDE_NAV_CONFIG`.
   */
  @Input() persistState: TheSeamSideNavPersistState | undefined | null

  private _menuItemTooltipConfig: SideNavItemMenuItemTooltipConfig = {
    placement: 'right',
    container: 'body',
    behavior: 'always',
  }

  @Input()
  get menuItemTooltipConfig() {
    return this._menuItemTooltipConfig
  }
  set menuItemTooltipConfig(
    value: SideNavItemMenuItemTooltipConfig | undefined | null,
  ) {
    this._menuItemTooltipConfig = {
      class: value?.class,
      placement: value?.placement || this._menuItemTooltipConfig.placement,
      container: value?.container || this._menuItemTooltipConfig.container,
      behavior: value?.behavior || this._menuItemTooltipConfig.behavior,
    }
  }

  public menuItemTooltipDisabled$: Observable<boolean> | undefined | null

  @Output() toggleExpand = new EventEmitter<boolean>()

  /**
   * Emits when a displayed group is expanded or collapsed. Doesn't emit for the
   * state groups have when `items` is set.
   */
  @Output() groupExpandedChange =
    new EventEmitter<TheSeamSideNavGroupExpandedChange>()

  /** @ignore */
  public readonly itemStateChanged$: Observable<unknown>

  public readonly isMobile$: Observable<boolean>
  public readonly sideNavExpandedState$: Observable<string>

  @ContentChild(BaseLayoutSideBarHeaderDirective, {
    static: true,
    read: TemplateRef,
  })
  _sideBarHeaderTpl?: TemplateRef<any> | null
  _sideBarHeaderPortal?: TemplatePortal

  @ContentChild(BaseLayoutSideBarFooterDirective, {
    static: true,
    read: TemplateRef,
  })
  _sideBarFooterTpl?: TemplateRef<any> | null
  _sideBarFooterPortal?: TemplatePortal

  constructor(
    private readonly _viewContainerRef: ViewContainerRef,
    private readonly _layout: TheSeamLayoutService,
    private readonly _sideNav: TheSeamSideNavService,
    @Optional()
    @Inject(THESEAM_SIDE_NAV_CONFIG)
    private readonly _config?: SideNavConfig,
    @Optional()
    @Inject(THESEAM_BASE_LAYOUT_REF)
    private readonly _baseLayoutRef?: TheSeamBaseLayoutRef,
  ) {
    if (this._animationsDisabled) {
      this._elementRef.nativeElement.classList.add(NO_TRANSITION_CLASS)
    }

    const config: SideNavConfig = {
      ...DEFAULT_SIDE_NAV_CONFIG,
      ...(this._config || {}),
    }

    this.itemStateChanged$ = this._sideNav.itemChanged

    this.items$ = this._items.asObservable().pipe(
      map((items) =>
        items && config ? items.map((itm) => applyItemConfig(itm, config)) : [],
      ),
      switchMap((items) =>
        items ? this._sideNav.createItemsObservable(items) : [],
      ),
      shareReplay({ bufferSize: 1, refCount: true }),
    )

    this.isMobile$ = this._layout.isMobile$.pipe(distinctUntilChanged())

    this.sideNavExpandedState$ = combineLatest([
      this.expanded$,
      this.overlay$,
    ]).pipe(
      map(([expanded, overlay]) =>
        expanded
          ? overlay
            ? EXPANDED_OVERLAY_STATE
            : EXPANDED_STATE
          : overlay
            ? COLLAPSED_OVERLAY_STATE
            : COLLAPSED_STATE,
      ),
      distinctUntilChanged(),
    )

    this.menuItemTooltipDisabled$ = combineLatest([
      this.expanded$,
      this.overlay$,
    ]).pipe(
      map(([expanded, overlay]) => {
        // never display tooltip on mobile, it breaks the layout
        if (overlay) {
          return true
        }

        return this.menuItemTooltipConfig?.behavior === 'always'
          ? false
          : this.menuItemTooltipConfig?.behavior === 'never'
            ? true
            : this.menuItemTooltipConfig?.behavior === 'collapseOnly'
              ? expanded
              : true
      }),
      distinctUntilChanged(),
    )
  }

  ngOnInit() {
    if (this._baseLayoutRef) {
      this._baseLayoutRef.registerNav(this)
    }

    this.isMobile$
      .pipe(takeUntil(this._ngUnsubscribe))
      .subscribe((isMobile) => this._setMobile(isMobile))

    this._sideNav.groupExpandedChange
      .pipe(takeUntil(this._ngUnsubscribe))
      .subscribe((change) => {
        if (change.source === 'preferences') {
          // See `_restore`.
          queueMicrotask(() => this.groupExpandedChange.emit(change))
        } else {
          this.groupExpandedChange.emit(change)
        }
      })

    this._sideNav.groupChosen
      .pipe(takeUntil(this._ngUnsubscribe))
      .subscribe(({ item, expanded }) => {
        const id = this._sideNav.getGroupId(item)
        if (id !== undefined && this._persists('groups')) {
          this._preferences.saveGroupExpanded(id, expanded)
        }
      })

    this._preferencesKey
      .pipe(
        distinctUntilChanged(),
        switchMap((key) => {
          this._preferences.disconnect()
          return key ? this._preferences.connect(key) : EMPTY
        }),
        takeUntil(this._ngUnsubscribe),
      )
      .subscribe((preferences) => this._restore(preferences))

    this.sideNavExpandedState$
      .pipe(takeUntil(this._ngUnsubscribe))
      .subscribe((v) => (this._sideNavExpand = v))

    if (this._sideBarHeaderTpl) {
      this._sideBarHeaderPortal = new TemplatePortal(
        this._sideBarHeaderTpl,
        this._viewContainerRef,
      )
    }

    if (this._sideBarFooterTpl) {
      this._sideBarFooterPortal = new TemplatePortal(
        this._sideBarFooterTpl,
        this._viewContainerRef,
      )
    }
  }

  ngOnDestroy() {
    this._ngUnsubscribe.next(undefined)
    this._ngUnsubscribe.complete()
    if (this._baseLayoutRef) {
      this._baseLayoutRef.unregisterNav(this)
    }
  }

  private _setExpanded(expanded: boolean): void {
    if (!this.overlay) {
      this._desktopExpanded = expanded
    }

    if (expanded !== this.expanded) {
      this._expanded.next(expanded)
      this.toggleExpand.emit(expanded)
    }
  }

  /**
   * Sets the expanded state as an explicit choice, which is saved.
   */
  private _chooseExpanded(expanded: boolean): void {
    this._setExpanded(expanded)
    // Mobile collapses on its own, so its state isn't worth remembering.
    if (!this.overlay && this._persists('nav')) {
      this._preferences.saveNavExpanded(expanded)
    }
  }

  private _persists(state: 'nav' | 'groups'): boolean {
    const persistState =
      this.persistState ?? this._config?.persistState ?? 'both'
    return persistState === 'both' || persistState === state
  }

  /**
   * An accessor can respond synchronously, while the parent is being checked, so
   * outputs emit in a microtask to avoid changing the parent during its check.
   */
  private _restore({ navExpanded, groups }: TheSeamSideNavPreferences): void {
    this._skipTransitions()

    if (navExpanded !== undefined && this._persists('nav')) {
      this._desktopExpanded = navExpanded
      if (!this.overlay && navExpanded !== this.expanded) {
        this._expanded.next(navExpanded)
        queueMicrotask(() => this.toggleExpand.emit(navExpanded))
      }
    }

    if (groups && this._persists('groups')) {
      this._sideNav.restoreGroups(groups)
    }
  }

  private _setMobile(isMobile: boolean): void {
    if (isMobile !== this.overlay) {
      this._skipTransitions()
    }

    this.overlay = isMobile
    this._setExpanded(isMobile ? false : this._desktopExpanded)
  }

  public expand() {
    this._chooseExpanded(true)
  }

  public collapse() {
    this._chooseExpanded(false)
  }

  public toggle() {
    this._chooseExpanded(!this.expanded)
  }

  /**
   * Makes the changes in the next render apply without transitions.
   */
  private _skipTransitions(): void {
    if (this._animationsDisabled) {
      return
    }

    const host = this._elementRef.nativeElement
    const skip = ++this._transitionSkips
    host.classList.add(NO_TRANSITION_CLASS)

    afterNextRender(
      () =>
        this._ngZone.runOutsideAngular(() =>
          requestAnimationFrame(() => {
            // A newer skip may still be waiting on its render.
            if (skip !== this._transitionSkips) {
              return
            }
            // Without a reflow, the browser would see the change and the class
            // removal as one update and run the transition.
            void host.offsetWidth
            host.classList.remove(NO_TRANSITION_CLASS)
          }),
        ),
      { injector: this._injector },
    )
  }

  /**
   * Expands an item's group. Doesn't affect its parent or child groups.
   *
   * @param group The item or its `id`.
   */
  public expandGroup(group: TheSeamSideNavGroupRef): void {
    this._sideNav.setGroupExpanded(group, true, 'app')
  }

  /**
   * Collapses an item's group. Doesn't affect its parent or child groups.
   *
   * @param group The item or its `id`.
   */
  public collapseGroup(group: TheSeamSideNavGroupRef): void {
    this._sideNav.setGroupExpanded(group, false, 'app')
  }

  /**
   * Toggles an item's group. Doesn't affect its parent or child groups.
   *
   * @param group The item or its `id`.
   */
  public toggleGroup(group: TheSeamSideNavGroupRef): void {
    this._sideNav.toggleGroup(group, 'app')
  }

  /**
   * @param group The item or its `id`.
   */
  public isGroupExpanded(group: TheSeamSideNavGroupRef): boolean {
    return this._sideNav.isGroupExpanded(group)
  }

  /** @ignore */
  public userToggleGroup(item: ISideNavItem): void {
    this._sideNav.toggleGroup(item, 'user')
  }

  /**
   * @deprecated Not used since the side nav moved to CSS transitions. Will be
   * removed in the next major version.
   */
  public animateStart() {}

  /**
   * @deprecated Not used since the side nav moved to CSS transitions. Will be
   * removed in the next major version.
   */
  public animateEnd() {}

  get expandOriginTransform(): string | null {
    switch (this.expandOrigin) {
      case 'right':
        return this._sideNavExpand === EXPANDED_OVERLAY_STATE
          ? 'translateX(100vw) translateX(-100%)'
          : this._sideNavExpand === COLLAPSED_OVERLAY_STATE
            ? 'translateX(100vw)'
            : null
      case 'top':
        return this._sideNavExpand === EXPANDED_OVERLAY_STATE
          ? 'translateY(0)'
          : this._sideNavExpand === COLLAPSED_OVERLAY_STATE
            ? 'translateY(-100%)'
            : null
      case 'bottom':
        return this._sideNavExpand === EXPANDED_OVERLAY_STATE
          ? 'translateY(100vh) translateY(-100%)'
          : this._sideNavExpand === COLLAPSED_OVERLAY_STATE
            ? 'translateY(100vh)'
            : null
      case 'left':
      default:
        return this._sideNavExpand === EXPANDED_OVERLAY_STATE
          ? 'translateX(0)'
          : this._sideNavExpand === COLLAPSED_OVERLAY_STATE
            ? 'translateX(-100%)'
            : null
    }
  }
}
