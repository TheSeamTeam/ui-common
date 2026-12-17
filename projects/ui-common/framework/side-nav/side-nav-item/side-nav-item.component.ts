import {
  BooleanInput,
  coerceBooleanProperty,
  NumberInput,
} from '@angular/cdk/coercion'
import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  HostBinding,
  inject,
  Inject,
  Input,
  OnDestroy,
  ViewEncapsulation,
} from '@angular/core'
import { animate, state, style, transition, trigger } from '@angular/animations'
import { CommonModule } from '@angular/common'
import { RouterModule } from '@angular/router'
import { A11yModule } from '@angular/cdk/a11y'
import { BehaviorSubject, map, Observable, Subject, takeUntil } from 'rxjs'

import { faAngleLeft } from '@fortawesome/free-solid-svg-icons'

import { InputBoolean, InputNumber } from '@theseam/ui-common/core'
import { SeamIcon, TheSeamIconModule } from '@theseam/ui-common/icon'
import type { ThemeTypes } from '@theseam/ui-common/models'
import { notNullOrUndefined } from '@theseam/ui-common/utils'
import { TheSeamTooltipModule } from '@theseam/ui-common/tooltip'

import { SideNavAccessor, THESEAM_SIDE_NAV_ACCESSOR } from '../side-nav-tokens'
import {
  ISideNavItem,
  SideNavItemBadgeTooltip,
  SideNavItemMenuItemTooltipConfig,
} from '../side-nav.models'

const EXPANDED_STATE = 'expanded'
const COLLAPSED_STATE = 'collapsed'

@Component({
  selector: 'seam-side-nav-item',
  templateUrl: './side-nav-item.component.html',
  styleUrls: ['./side-nav-item.component.scss'],
  exportAs: 'seamSideNavItem',
  animations: [
    trigger('childGroupAnim', [
      state(EXPANDED_STATE, style({ height: '*' })),
      state(COLLAPSED_STATE, style({ height: 0, visibility: 'hidden' })),
      transition(
        `${EXPANDED_STATE} <=> ${COLLAPSED_STATE}`,
        animate('0.2s ease-in-out'),
      ),
    ]),
  ],
  imports: [
    CommonModule,
    RouterModule,
    TheSeamIconModule,
    A11yModule,
    TheSeamTooltipModule,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
})
export class SideNavItemComponent implements OnDestroy {
  static ngAcceptInputType_hierLevel: NumberInput
  static ngAcceptInputType_indentSize: NumberInput
  static ngAcceptInputType_expanded: BooleanInput
  static ngAcceptInputType_compact: BooleanInput
  static ngAcceptInputType_active: BooleanInput

  private readonly _cdr = inject(ChangeDetectorRef)

  private readonly _ngUnsubscribe = new Subject<void>()

  readonly faAngleLeft = faAngleLeft

  readonly _linkHistoryState = { seamReload: true, triggeredByNavBar: true }

  /**
   * The nav item being displayed. When set, the side nav manages whether its
   * children are expanded.
   */
  @Input() item: ISideNavItem | undefined | null

  @Input() itemType:
    | 'divider'
    | 'basic'
    | 'link'
    | 'button'
    | 'title'
    | undefined
    | null

  @Input() icon: SeamIcon | undefined | null

  @Input() hideEmptyIcon: boolean | undefined | null

  @Input() label: string | undefined | null

  @Input() @InputBoolean() active = false

  @Input() @InputBoolean() activeNavigatable = false

  @Input()
  set link(value: string | undefined | null) {
    this._link.next(value)
  }
  get link() {
    return this._link.value
  }
  private readonly _link = new BehaviorSubject<string | undefined | null>(
    undefined,
  )
  public readonly link$ = this._link.asObservable()

  @Input() queryParams: { [k: string]: any } | undefined | null

  @Input() children: ISideNavItem[] | undefined | null

  @Input() @InputNumber(0) hierLevel = 0

  @Input() @InputNumber(10) indentSize = 10

  @Input()
  set expanded(value: boolean) {
    this._expanded.next(coerceBooleanProperty(value))
  }
  get expanded() {
    return this._expanded.value
  }
  private readonly _expanded = new BehaviorSubject<boolean>(false)
  public readonly expanded$ = this._expanded.asObservable()

  @Input()
  set compact(value: boolean) {
    this._compact.next(coerceBooleanProperty(value))
  }
  get compact() {
    return this._compact.value
  }
  private readonly _compact = new BehaviorSubject<boolean>(false)
  public readonly compact$ = this._compact.asObservable()

  @Input() isMobile: boolean | undefined | null

  @Input() badgeText: string | undefined | null
  @Input() badgeTheme: ThemeTypes | undefined | null = 'danger'

  /**
   * Content to provide to assistive technology, such as screen readers.
   */
  @Input() badgeSrContent: string | undefined | null

  @Input()
  get badgeTooltip() {
    return this._badgeTooltip
  }
  set badgeTooltip(value: string | SideNavItemBadgeTooltip | undefined | null) {
    if (value !== null && value !== undefined) {
      if (typeof value === 'string') {
        this._badgeTooltip = {
          tooltip: value,
          placement: 'auto',
          container: 'body',
          disabled: false,
        }
      } else {
        this._badgeTooltip = {
          ...value,
          placement: value.placement || 'auto',
          container: value.container || 'body',
          disabled:
            typeof value?.disabled === 'boolean'
              ? value.disabled
              : typeof value.tooltip === 'string',
        }
      }
    } else {
      this._badgeTooltip = undefined
    }
  }
  private _badgeTooltip: SideNavItemBadgeTooltip | undefined | null

  @Input() menuItemTooltipConfig:
    | SideNavItemMenuItemTooltipConfig
    | undefined
    | null

  @Input() menuItemTooltipDisabled: boolean | undefined | null

  @HostBinding('class.seam-side-nav-item--active') get _isActiveCssClass() {
    return this.active
  }
  @HostBinding('class.active-clickable') get _isClickableWhenActiveCssClass() {
    return this.activeNavigatable
  }

  @HostBinding('attr.data-hier-level') get _attrDataHierLevel() {
    return this.hierLevel
  }

  public readonly childGroupAnimState$: Observable<string>

  constructor(
    @Inject(THESEAM_SIDE_NAV_ACCESSOR)
    private readonly _sideNav: SideNavAccessor,
  ) {
    this.childGroupAnimState$ = this.expanded$.pipe(
      map((expanded) => (expanded ? EXPANDED_STATE : COLLAPSED_STATE)),
    )

    // The state of the children is set on the item objects, so it can change
    // without changing any of this component's inputs.
    this._sideNav.itemStateChanged$
      ?.pipe(takeUntil(this._ngUnsubscribe))
      .subscribe(() => this._cdr.markForCheck())
  }

  ngOnDestroy() {
    this._ngUnsubscribe.next(undefined)
    this._ngUnsubscribe.complete()
  }

  get hasChildren() {
    return Array.isArray(this.children) && this.children.length > 0
  }

  public toggleChildren(): void {
    if (this.item && this._sideNav.userToggleGroup) {
      this._sideNav.userToggleGroup(this.item)
      return
    }

    this.expanded = !this.expanded
  }

  _linkClicked() {
    // Close nav when link is clicked while in overlay state
    if (this._sideNav.overlay) {
      this._sideNav.collapse()
    }
  }

  get showIconBlock(): boolean {
    return notNullOrUndefined(this.icon) || this.hideEmptyIcon !== true
  }
}
