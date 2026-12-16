import { NgComponentOutlet } from '@angular/common'
import {
  afterNextRender,
  afterRenderEffect,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  Injector,
  input,
  isDevMode,
  linkedSignal,
  model,
  output,
  signal,
  Type,
  untracked,
  viewChild,
  viewChildren,
  ViewEncapsulation,
} from '@angular/core'
import { takeUntilDestroyed } from '@angular/core/rxjs-interop'

import { TheSeamDynamicComponentLoader } from '@theseam/ui-common/dynamic-component-loader'
import { THESEAM_WIDGET_DATA } from '@theseam/ui-common/widget'

import { THESEAM_DASHBOARD_WIDGETS_PREFERENCES_ACCESSOR } from '../dashboard-widgets/dashboard-widgets-preferences-accessor-token'
import {
  TheSeamDashboardGridItem,
  TheSeamDashboardGridLayoutChange,
  TheSeamDashboardGridRange,
  TheSeamDashboardGridWidget,
} from './dashboard-grid.models'
import {
  GRID_RANGE_COLUMNS,
  GridMeasurements,
  gridRangeForWidth,
  layoutGrid,
} from './grid-layout'
import {
  resolveItems,
  TheSeamDashboardGridPreferences,
  withHiddenItems,
} from './grid-preferences'
import { GridPreferencesStore } from './grid-preferences-store'

/** How long to leave transitions on after a change. Longer than they last. */
const SETTLE_TIME = 250

/**
 * A dashboard where widgets can span several columns, and users can move and
 * resize them.
 *
 * A widget is as tall as its content, and slides up until it reaches the widget
 * above. When a widget's height changes, the ones below follow it.
 *
 * Each range of widths has its own layout. See `TheSeamDashboardGridRange`.
 */
@Component({
  selector: 'seam-dashboard-grid',
  templateUrl: './dashboard-grid.component.html',
  styleUrls: ['./dashboard-grid.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  imports: [NgComponentOutlet],
})
export class TheSeamDashboardGridComponent {
  private readonly _cdr = inject(ChangeDetectorRef)
  private readonly _destroyRef = inject(DestroyRef)
  private readonly _injector = inject(Injector)
  private readonly _componentLoader = inject(TheSeamDynamicComponentLoader)
  private readonly _preferencesAccessor = inject(
    THESEAM_DASHBOARD_WIDGETS_PREFERENCES_ACCESSOR,
    { optional: true },
  )

  /**
   * The widgets to show. Until the user changes the layout, they are placed in
   * this order from left to right.
   *
   * Leave out widgets that are known to have nothing to show. One that renders
   * nothing doesn't leave a vertical gap, but still holds its columns.
   */
  readonly widgets = input.required<TheSeamDashboardGridWidget[]>()

  /**
   * Identifies this dashboard's saved layouts. Without it, changes are lost when
   * the component is destroyed.
   *
   * Saving also needs `THESEAM_DASHBOARD_WIDGETS_PREFERENCES_ACCESSOR`.
   */
  readonly preferencesKey = input<string>()

  /** Space between widgets, and around the grid, in pixels. */
  readonly gap = input(30)

  /** Whether the user can move and resize widgets. */
  readonly editing = model(false)

  /** Emits when the user moves or resizes a widget. */
  readonly layoutChange = output<TheSeamDashboardGridLayoutChange>()

  private readonly _rulerRef =
    viewChild.required<ElementRef<HTMLElement>>('ruler')
  private readonly _containerRef =
    viewChild.required<ElementRef<HTMLElement>>('container')
  private readonly _itemRefs = viewChildren<ElementRef<HTMLElement>>('item')

  private readonly _width = signal(0)
  private readonly _heights = signal<ReadonlyMap<string, number>>(new Map())

  readonly _range = linkedSignal<number, TheSeamDashboardGridRange>({
    source: this._width,
    computation: (width, previous) => gridRangeForWidth(width, previous?.value),
  })
  private readonly _cols = computed(() => GRID_RANGE_COLUMNS[this._range()])
  /** The width of a column and the gap after it. */
  private readonly _colWidth = computed(
    () => (this._width() - this.gap()) / this._cols(),
  )
  private readonly _measurements = computed<GridMeasurements>(() => ({
    heights: this._heights(),
    gap: this.gap(),
  }))

  private readonly _store = computed(
    () =>
      new GridPreferencesStore(
        this._preferencesAccessor,
        this.preferencesKey(),
      ),
  )
  private readonly _isLoaded = signal(false)
  private readonly _savedLayouts = signal<
    TheSeamDashboardGridPreferences['layouts']
  >({})

  private readonly _validWidgets = computed(() => {
    const ids = new Set<string>()
    return this.widgets().filter((widget) => {
      const { widgetId } = widget
      if (!widgetId || ids.has(widgetId)) {
        warn(
          widgetId
            ? `Widget ignored, because '${widgetId}' is already used.`
            : `Widget ignored, because it has no 'widgetId'.`,
        )
        return false
      }
      ids.add(widgetId)
      return true
    })
  })

  /** The current layout, without any change that is still in progress. */
  private readonly _items = computed(() =>
    resolveItems(
      this._savedLayouts()[this._range()]?.items,
      this._validWidgets(),
      this._range(),
    ),
  )
  readonly _layout = computed(() =>
    layoutGrid(this._items(), this._measurements()),
  )

  /** Components that had to be loaded, by the id they were requested with. */
  private readonly _loadedComponents = signal<
    ReadonlyMap<string, Type<unknown>>
  >(new Map())
  private readonly _requestedComponents = new Set<string>()
  private readonly _widgetInjectors = new Map<string, Injector>()

  /**
   * Widget ids in the order their elements are in the DOM, which is what Tab
   * and screen readers follow.
   */
  private readonly _domOrder = signal<readonly string[]>([])

  private readonly _renderedWidgets = computed(() => {
    const order = new Map(this._domOrder().map((id, index) => [id, index]))
    const position = (id: string) => order.get(id) ?? order.size
    return this._validWidgets()
      .flatMap((widget) => {
        const { widgetId, component } = widget
        const type =
          typeof component === 'string'
            ? this._loadedComponents().get(component)
            : component
        return type
          ? [{ widget, component: type, injector: this._injectorFor(widgetId) }]
          : []
      })
      .sort((a, b) => position(a.widget.widgetId) - position(b.widget.widgetId))
  })

  readonly _rendered = computed(() => {
    const items = new Map(this._items().map((i) => [i.widgetId, i]))
    const { tops } = this._layout()
    const colWidth = this._colWidth()
    return this._renderedWidgets().map(({ widget, component, injector }) => {
      const { widgetId } = widget
      const { col, span } = items.get(widgetId)!
      return {
        widgetId,
        component,
        injector,
        left: col * colWidth,
        top: tops.get(widgetId)!,
        width: Math.max(span * colWidth - this.gap(), 0),
      }
    })
  })

  /** True once there is enough information to show everything in its place. */
  private readonly _isMeasured = computed(
    () =>
      this._isLoaded() &&
      this._width() > 0 &&
      this._renderedWidgets().every(({ widget }) =>
        this._heights().has(widget.widgetId),
      ),
  )
  /** Stays true, so that adding a widget later doesn't hide the others. */
  readonly _isReady = linkedSignal<boolean, boolean>({
    source: this._isMeasured,
    computation: (isMeasured, previous) => isMeasured || !!previous?.value,
  })

  /** Whether widgets are still moving to where a change put them. */
  readonly _isSettling = signal(false)
  private _settleTimer?: ReturnType<typeof setTimeout>

  constructor() {
    effect((onCleanup) => {
      const store = this._store()
      this._isLoaded.set(false)
      const subscription = store.load().subscribe(({ layouts }) => {
        this._savedLayouts.set(layouts)
        this._isLoaded.set(true)
      })
      onCleanup(() => subscription.unsubscribe())
    })

    effect(() => {
      for (const { component } of this._validWidgets()) {
        if (typeof component === 'string') {
          this._loadComponent(component)
        }
      }
    })

    // Not when the layout changes, because that would move elements while the
    // user is changing it. `_settle` covers those.
    effect(() => {
      this._range()
      this._validWidgets()
      if (this._isReady()) {
        untracked(() => this._updateDomOrder())
      }
    })

    this._observeSizes()

    this._destroyRef.onDestroy(() => clearTimeout(this._settleTimer))
  }

  /** Puts the current range back to its default layout, and saves that. */
  public resetLayout(): void {
    const range = this._range()
    if (this._savedLayouts()[range]) {
      this._savedLayouts.update(({ [range]: _, ...others }) => others)
      this._store().save(range, null)
      this._settle()
    }
  }

  /** Applies a change made by the user. */
  private _commit(items: TheSeamDashboardGridItem[]): void {
    if (items === this._items()) {
      return
    }
    const range = this._range()
    this._savedLayouts.update((layouts) => ({
      ...layouts,
      [range]: { items: withHiddenItems(items, layouts[range]?.items) },
    }))
    this._store().save(range, items)
    this.layoutChange.emit({ range, items: [...items] })
    this._settle()
  }

  private _settle(): void {
    this._isSettling.set(true)
    clearTimeout(this._settleTimer)
    this._settleTimer = setTimeout(() => {
      this._isSettling.set(false)
      // Moving an element in the DOM would have stopped its transition.
      this._updateDomOrder()
    }, SETTLE_TIME)
  }

  private _updateDomOrder(): void {
    const { tops } = this._layout()
    const order = [...this._items()]
      .sort(
        (a, b) =>
          tops.get(a.widgetId)! - tops.get(b.widgetId)! || a.col - b.col,
      )
      .map((i) => i.widgetId)

    // Elements lose focus when they are moved.
    const focused = document.activeElement
    this._domOrder.set(order)
    if (
      focused instanceof HTMLElement &&
      this._containerRef().nativeElement.contains(focused)
    ) {
      afterNextRender(
        () => {
          if (document.activeElement !== focused) {
            focused.focus({ preventScroll: true })
          }
        },
        { injector: this._injector },
      )
    }
  }

  private _observeSizes(): void {
    const observer = new ResizeObserver((entries) => {
      const ruler = this._rulerRef().nativeElement
      if (ruler.offsetWidth === 0) {
        // Not displayed, such as in an inactive tab.
        return
      }

      const heights = new Map(this._heights())
      let changed = false
      for (const { target, borderBoxSize } of entries) {
        // Unlike `offsetHeight`, these aren't rounded.
        const [{ inlineSize, blockSize }] = borderBoxSize
        const { widgetId } = (target as HTMLElement).dataset
        if (target === ruler) {
          this._width.set(inlineSize)
        } else if (widgetId && heights.get(widgetId) !== blockSize) {
          heights.set(widgetId, blockSize)
          changed = true
        }
      }
      if (changed) {
        this._heights.set(heights)
      }

      // Runs before the browser draws, so widgets never appear to overlap.
      this._cdr.detectChanges()
    })

    afterRenderEffect(() => {
      observer.disconnect()
      observer.observe(this._rulerRef().nativeElement)
      for (const { nativeElement } of this._itemRefs()) {
        observer.observe(nativeElement)
      }
    })
    this._destroyRef.onDestroy(() => observer.disconnect())
  }

  /** The same injector must be used each time, or the widget is recreated. */
  private _injectorFor(widgetId: string): Injector {
    let injector = this._widgetInjectors.get(widgetId)
    if (!injector) {
      injector = Injector.create({
        parent: this._injector,
        providers: [{ provide: THESEAM_WIDGET_DATA, useValue: { widgetId } }],
      })
      this._widgetInjectors.set(widgetId, injector)
    }
    return injector
  }

  private _loadComponent(id: string): void {
    if (this._requestedComponents.has(id)) {
      return
    }
    this._requestedComponents.add(id)
    this._componentLoader
      .getComponentFactory<unknown>(id)
      .pipe(takeUntilDestroyed(this._destroyRef))
      .subscribe({
        next: ({ componentType }) =>
          this._loadedComponents.update((components) =>
            new Map(components).set(id, componentType),
          ),
        error: (error) => warn(`Component '${id}' could not be loaded.`, error),
      })
  }
}

function warn(message: string, ...details: unknown[]): void {
  if (isDevMode()) {
    // eslint-disable-next-line no-console
    console.warn(`[TheSeamDashboardGridComponent] ${message}`, ...details)
  }
}
