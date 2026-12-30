import {
  afterRenderEffect,
  ChangeDetectionStrategy,
  Component,
  computed,
  contentChildren,
  ElementRef,
  inject,
  input,
  viewChild,
  ViewEncapsulation,
} from '@angular/core'

import {
  TheSeamOverlayScrollbarDirective,
  TheSeamOverlayScrollbarsConfig,
  TheSeamOverlayScrollbarsService,
} from '@theseam/ui-common/scrollbar'

import {
  THE_SEAM_TABS_CONFIG,
  TheSeamTabsDirection,
  TheSeamTabsOverflow,
} from '../tabs-config'
import { THE_SEAM_TABS_LAYOUT } from '../tabs-layout/tabs-layout-token'
import { TheSeamRoutedTabDirective } from './routed-tab.directive'

/**
 * A nav of router links styled as tabs. The URL decides which tab is active, and
 * the page supplies the `<router-outlet>`.
 */
@Component({
  // eslint-disable-next-line @angular-eslint/component-selector
  selector: 'nav[seamRoutedTabs]',
  imports: [TheSeamOverlayScrollbarDirective],
  templateUrl: './routed-tabs.component.html',
  styleUrls: ['./routed-tabs.component.scss'],
  encapsulation: ViewEncapsulation.None,
  host: {
    class: 'seam-tabs',
    '[class.seam-tabs--horizontal]': 'resolvedDirection() === "horizontal"',
    '[class.seam-tabs--vertical]': 'resolvedDirection() === "vertical"',
    '[class.seam-tabs--scroll]': '_scrollEnabled()',
    '[class.seam-tabs--wrap]': '_wrapEnabled()',
    '[class.seam-tabs--in-layout]': '_inLayout',
  },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TheSeamRoutedTabsComponent {
  private readonly _config = inject(THE_SEAM_TABS_CONFIG)
  private readonly _scrollbars = inject(TheSeamOverlayScrollbarsService)
  private readonly _layout = inject(THE_SEAM_TABS_LAYOUT, { optional: true })

  /** Ignored inside a `seam-tabs-layout`, which sets the direction instead. */
  readonly direction = input<TheSeamTabsDirection | undefined | null>()

  /** What to do when horizontal tabs don't fit on one line. */
  readonly overflow = input<TheSeamTabsOverflow | undefined | null>()

  readonly resolvedDirection = computed<TheSeamTabsDirection>(
    () =>
      this._layout?.resolvedDirection() ??
      this.direction() ??
      this._config.direction ??
      'horizontal',
  )

  readonly resolvedOverflow = computed<TheSeamTabsOverflow>(
    () => this.overflow() ?? this._config.overflow ?? 'scroll',
  )

  readonly _inLayout = !!this._layout

  readonly _scrollEnabled = computed(
    () =>
      this.resolvedDirection() === 'horizontal' &&
      this.resolvedOverflow() === 'scroll',
  )

  readonly _wrapEnabled = computed(
    () =>
      this.resolvedDirection() === 'horizontal' &&
      this.resolvedOverflow() === 'wrap',
  )

  // The library default for `sizeAutoCapable` is `false`, which is for hosts
  // with a fixed height. The nav's height comes from its tabs.
  readonly _scrollbarOptions: TheSeamOverlayScrollbarsConfig = {
    sizeAutoCapable: true,
    overflowBehavior: { x: 'scroll', y: 'hidden' },
    scrollbars: { autoHide: 'leave' },
  }

  private readonly _scrollHost =
    viewChild.required<ElementRef<HTMLElement>>('scrollHost')
  private readonly _tabs = contentChildren(TheSeamRoutedTabDirective, {
    descendants: true,
  })
  private readonly _activeTab = computed(() =>
    this._tabs().find((tab) => tab.isActive()),
  )

  constructor() {
    afterRenderEffect(() => {
      const activeTab = this._activeTab()
      if (this._scrollEnabled() && activeTab) {
        this._scrollIntoView(activeTab.element)
      }
    })
  }

  /** Scrolls only the nav. `Element.scrollIntoView` would also scroll the page. */
  private _scrollIntoView(element: HTMLElement): void {
    this._scrollbars.getInstance(this._scrollHost().nativeElement)?.scroll({
      el: element,
      scroll: { x: 'ifneeded', y: 'never' },
      block: 'nearest',
    })
  }
}
