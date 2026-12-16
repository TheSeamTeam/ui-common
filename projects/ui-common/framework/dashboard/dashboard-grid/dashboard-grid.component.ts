import { LiveAnnouncer } from '@angular/cdk/a11y'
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
  NgZone,
  output,
  signal,
  TemplateRef,
  Type,
  untracked,
  viewChild,
  viewChildren,
  ViewEncapsulation,
} from '@angular/core'
import { takeUntilDestroyed } from '@angular/core/rxjs-interop'
import { defer } from 'rxjs'

import { faLock, faUnlock } from '@fortawesome/free-solid-svg-icons'

import { TheSeamButtonsModule } from '@theseam/ui-common/buttons'
import { TheSeamDynamicComponentLoader } from '@theseam/ui-common/dynamic-component-loader'
import { TheSeamIconModule } from '@theseam/ui-common/icon'
import { THESEAM_WIDGET_DATA } from '@theseam/ui-common/widget'

import { THESEAM_BASE_LAYOUT_REF } from '../../base-layout/base-layout-tokens'
import { THESEAM_DASHBOARD_WIDGETS_PREFERENCES_ACCESSOR } from '../dashboard-widgets/dashboard-widgets-preferences-accessor-token'
import {
  TheSeamDashboardGridItem,
  TheSeamDashboardGridLayoutChange,
  TheSeamDashboardGridRange,
  TheSeamDashboardGridWidget,
} from './dashboard-grid.models'
import { findScroller, scrollNearEdge } from './grid-auto-scroll'
import {
  clampSpan,
  defaultItems,
  filledSpan,
  GRID_RANGE_COLUMNS,
  GridMeasurements,
  gridRangeForWidth,
  GridSide,
  layoutGrid,
  moveItem,
  resizeItem,
  stepItem,
  toggledSpan,
} from './grid-layout'
import {
  resolveItems,
  TheSeamDashboardGridPreferences,
  withHiddenItems,
} from './grid-preferences'
import { GridPreferencesStore } from './grid-preferences-store'

/** How long to leave transitions on after a change. Longer than they last. */
const SETTLE_TIME = 250

/** Pressing one of these uses it, instead of starting to drag the widget. */
const INTERACTIVE_ELEMENTS = 'button, a, input, select, textarea'

const EDIT_TOGGLE_ACTION_NAME = 'dashboard-grid-edit-toggle'

let nextId = 0

/** A move or resize that the user hasn't finished. */
interface GridGesture {
  readonly type: 'move' | GridSide
  readonly widgetId: string
  readonly pointerId: number
  /**
   * The layout when it started. Every step is worked out from this, because
   * working from the previous step would make widgets flicker.
   */
  readonly startItems: TheSeamDashboardGridItem[]
  /** From the pointer to the corner or side that is being dragged. */
  readonly offsetX: number
  readonly offsetY: number
  /** Where the dragged corner or side is now. */
  readonly x: number
  readonly y: number
  /** The layout if it ended now. */
  readonly items: TheSeamDashboardGridItem[]
}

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
  imports: [NgComponentOutlet, TheSeamButtonsModule, TheSeamIconModule],
})
export class TheSeamDashboardGridComponent {
  private readonly _cdr = inject(ChangeDetectorRef)
  private readonly _destroyRef = inject(DestroyRef)
  private readonly _injector = inject(Injector)
  private readonly _ngZone = inject(NgZone)
  private readonly _liveAnnouncer = inject(LiveAnnouncer)
  private readonly _componentLoader = inject(TheSeamDynamicComponentLoader)
  private readonly _baseLayoutRef = inject(THESEAM_BASE_LAYOUT_REF, {
    optional: true,
  })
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

  /**
   * Whether to add a button to the base layout that turns `editing` on and off.
   * Does nothing outside of a `seam-base-layout`.
   */
  readonly editToggleVisible = input(true)

  /** Emits when the user moves or resizes a widget. */
  readonly layoutChange = output<TheSeamDashboardGridLayoutChange>()

  readonly _faLock = faLock
  readonly _faUnlock = faUnlock
  readonly _keyboardHelpId = `seam-dashboard-grid-help-${nextId++}`

  private readonly _editToggleTpl =
    viewChild.required<TemplateRef<unknown>>('editToggle')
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
  private readonly _items = computed(
    () =>
      resolveItems(
        this._savedLayouts()[this._range()]?.items,
        this._validWidgets(),
        this._range(),
      ),
    { equal: areSameItems },
  )

  readonly _sides: readonly GridSide[] = ['left', 'right']
  readonly _gesture = signal<GridGesture | null>(null)
  readonly _resizing = computed(() => {
    const gesture = this._gesture()
    return gesture && gesture.type !== 'move' ? gesture : null
  })
  private _gestureListeners?: AbortController
  /** Where the pointer last moved to, or null if it hasn't moved. */
  private _gesturePointer: { clientX: number; clientY: number } | null = null

  /** The layout to show, including any change that is still in progress. */
  private readonly _shownItems = computed(() => {
    const items = this._items()
    const gesture = this._gesture()
    return gesture?.startItems === items ? gesture.items : items
  })
  readonly _layout = computed(() =>
    layoutGrid(this._shownItems(), this._measurements()),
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
    const items = new Map(this._shownItems().map((i) => [i.widgetId, i]))
    const gesture = this._gesture()
    return this._renderedWidgets().map(({ widget, component, injector }) => {
      const { widgetId } = widget
      const isMoving = gesture?.type === 'move' && gesture.widgetId === widgetId
      const { left, top, width } = this._boxFor(items.get(widgetId)!)
      return {
        widgetId,
        component,
        injector,
        isMoving,
        label: labelFor(widget),
        isResizable: widget.resizable ?? true,
        left: isMoving ? gesture.x : left,
        top: isMoving ? gesture.y : top,
        width,
      }
    })
  })

  /** Shows where the widget being moved would land. */
  readonly _outline = computed(() => {
    const gesture = this._gesture()
    const item = this._shownItems().find(
      (i) => i.widgetId === gesture?.widgetId,
    )
    return gesture?.type === 'move' && item ? this._boxFor(item) : null
  })

  private readonly _measuredCount = computed(
    () =>
      this._renderedWidgets().filter(({ widget }) =>
        this._heights().has(widget.widgetId),
      ).length,
  )
  /**
   * True once there is enough information to show everything in its place.
   *
   * Adding a widget later doesn't hide the others, but loading the layouts of
   * another dashboard does.
   */
  readonly _isReady = linkedSignal<
    { isLoaded: boolean; isMeasured: boolean },
    boolean
  >({
    source: () => ({
      isLoaded: this._isLoaded(),
      isMeasured:
        this._width() > 0 &&
        this._measuredCount() === this._renderedWidgets().length,
    }),
    computation: ({ isLoaded, isMeasured }, previous) =>
      isLoaded && (isMeasured || !!previous?.value),
  })

  /** Whether widgets are still moving to where a change put them. */
  readonly _isSettling = signal(false)
  private _settleTimer?: ReturnType<typeof setTimeout>
  /** A widget to scroll to once it has settled. */
  private _elementToReveal?: HTMLElement

  constructor() {
    effect((onCleanup) => {
      const store = this._store()
      this._isLoaded.set(false)
      this._savedLayouts.set({})
      // The accessor may read signals, which shouldn't cause another load.
      const subscription = untracked(() =>
        store.load().subscribe(({ layouts }) => {
          this._savedLayouts.set(layouts)
          this._isLoaded.set(true)
        }),
      )
      onCleanup(() => subscription.unsubscribe())
    })

    effect(() => {
      for (const { component } of this._validWidgets()) {
        if (typeof component === 'string') {
          untracked(() => this._loadComponent(component))
        }
      }
    })

    // Not when the layout changes, because that would move elements while the
    // user is changing it. `_settle` covers those.
    effect(() => {
      this._range()
      this._validWidgets()
      this._measuredCount()
      if (this._isReady()) {
        untracked(() => this._updateDomOrder())
      }
    })

    // The layout being changed is gone, such as when the range changes.
    effect(() => {
      const items = this._items()
      const editing = this.editing()
      untracked(() => {
        const gesture = this._gesture()
        if (gesture && (gesture.startItems !== items || !editing)) {
          this._endGesture(false)
        }
      })
    })

    this._observeSizes()
    this._registerEditToggle()

    this._destroyRef.onDestroy(() => {
      clearTimeout(this._settleTimer)
      this._gestureListeners?.abort()
    })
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

  _startMoving(event: PointerEvent, widgetId: string): void {
    const target = event.target as HTMLElement
    const element = event.currentTarget as HTMLElement
    const hasHandle = !!element.querySelector('.cdk-drag-handle')
    if (
      target.closest(INTERACTIVE_ELEMENTS) ||
      (hasHandle && !target.closest('.cdk-drag-handle'))
    ) {
      return
    }
    this._startGesture(event, widgetId, 'move')
  }

  _startResizing(event: PointerEvent, widgetId: string, side: GridSide): void {
    // Otherwise it would also start moving the widget.
    event.stopPropagation()
    this._startGesture(event, widgetId, side)
  }

  private _startGesture(
    event: PointerEvent,
    widgetId: string,
    type: GridGesture['type'],
  ): void {
    if (
      !this.editing() ||
      !this._isReady() ||
      event.button !== 0 ||
      this._gesture()
    ) {
      return
    }
    event.preventDefault()

    const items = this._items()
    const { left, top, width } = this._boxFor(
      items.find((i) => i.widgetId === widgetId)!,
    )
    const origin = this._containerRef().nativeElement.getBoundingClientRect()
    const x = type === 'right' ? left + width : left
    this._gesture.set({
      type,
      widgetId,
      pointerId: event.pointerId,
      startItems: items,
      offsetX: origin.left + x - event.clientX,
      offsetY: origin.top + top - event.clientY,
      x,
      y: top,
      items,
    })
    this._gesturePointer = null
    this._listenToGesture(event.pointerId)
    if (type === 'move') {
      this._scrollDuringGesture()
    }
  }

  /** Scrolls while the pointer is held near an edge, even if it isn't moving. */
  private _scrollDuringGesture(): void {
    const container = this._containerRef().nativeElement
    const scroller = findScroller(container)
    const { signal: abortSignal } = this._gestureListeners!

    let lastScrollTop = scroller.scrollTop

    const onFrame = () => {
      if (abortSignal.aborted) {
        return
      }
      const pointer = this._gesturePointer
      if (pointer) {
        const { top, bottom } = container.getBoundingClientRect()
        scrollNearEdge(
          scroller,
          { top: top - this.gap(), bottom: bottom + this.gap() },
          pointer.clientY,
        )
        // Also true if the user scrolled, such as with the mouse wheel.
        if (scroller.scrollTop !== lastScrollTop) {
          lastScrollTop = scroller.scrollTop
          this._updateGesture(pointer.clientX, pointer.clientY)
          // Otherwise the widget is drawn away from the pointer for a frame.
          this._cdr.detectChanges()
        }
      }
      requestAnimationFrame(onFrame)
    }
    this._ngZone.runOutsideAngular(() => requestAnimationFrame(onFrame))
  }

  private _listenToGesture(pointerId: number): void {
    const listeners = new AbortController()
    const { signal: abortSignal } = listeners
    const onPointer = (
      type: 'pointermove' | 'pointerup' | 'pointercancel',
      listener: (event: PointerEvent) => void,
    ) =>
      window.addEventListener(
        type,
        (event) => {
          if (event.pointerId === pointerId) {
            listener(event)
          }
        },
        { signal: abortSignal },
      )

    this._ngZone.runOutsideAngular(() => {
      onPointer('pointermove', ({ clientX, clientY, pointerType, buttons }) => {
        if (pointerType === 'mouse' && buttons === 0) {
          // It was released where we weren't told, such as over an iframe.
          this._endGesture(true)
        } else {
          this._updateGesture(clientX, clientY)
        }
      })
      onPointer('pointerup', () => this._endGesture(true))
      onPointer('pointercancel', () => this._endGesture(false))
      window.addEventListener(
        'keydown',
        (event) => {
          if (event.key === 'Escape') {
            // Don't also close a modal that the grid is in.
            event.stopPropagation()
            this._endGesture(false)
          }
        },
        { signal: abortSignal, capture: true },
      )
    })
    this._gestureListeners = listeners
  }

  private _updateGesture(clientX: number, clientY: number): void {
    const gesture = this._gesture()
    if (!gesture) {
      return
    }
    this._gesturePointer = { clientX, clientY }
    const origin = this._containerRef().nativeElement.getBoundingClientRect()
    const x = clientX + gesture.offsetX - origin.left
    const y = clientY + gesture.offsetY - origin.top
    const item = gesture.startItems.find(
      (i) => i.widgetId === gesture.widgetId,
    )!

    let items: TheSeamDashboardGridItem[]
    if (gesture.type === 'move') {
      const maxCol = this._cols() - item.span
      const col = Math.round(x / this._colWidth())
      items = moveItem(
        gesture.startItems,
        { ...item, col: Math.min(Math.max(col, 0), maxCol) },
        y,
        this._measurements(),
      )
    } else {
      const side = gesture.type
      const span =
        side === 'right'
          ? Math.round((x + this.gap()) / this._colWidth()) - item.col
          : item.col + item.span - Math.round(x / this._colWidth())
      items = this._resizedItems(gesture.startItems, item, side, span)
    }
    this._gesture.set({ ...gesture, x, y, items })
  }

  private _endGesture(commit: boolean): void {
    const gesture = this._gesture()
    if (!gesture) {
      return
    }
    this._gestureListeners?.abort()
    this._gesture.set(null)

    this._ngZone.run(() => {
      if (
        commit &&
        // Otherwise it was for a layout that isn't shown anymore.
        gesture.startItems === this._items() &&
        !this._looksSame(gesture.startItems, gesture.items)
      ) {
        this._commit(gesture.items)
      } else {
        this._settle()
      }
    })
  }

  /**
   * Fills the space on one side of a widget. If there isn't any, goes back to
   * the default width.
   */
  _toggleFill(widgetId: string, side: GridSide): void {
    const items = this._items()
    const item = items.find((i) => i.widgetId === widgetId)!
    const defaultItem = defaultItems(this._validWidgets(), this._range()).find(
      (i) => i.widgetId === widgetId,
    )!
    const span = toggledSpan(
      item.span,
      filledSpan(items, widgetId, side, this._cols(), this._measurements()),
      defaultItem.span,
    )
    if (span !== item.span) {
      this._commit(this._resizedItems(items, item, side, span))
    }
  }

  _onKeydown(event: KeyboardEvent, widgetId: string): void {
    if (
      !this.editing() ||
      !this._isReady() ||
      this._gesture() ||
      // Keys pressed in the widget's content belong to the content.
      event.target !== event.currentTarget ||
      event.ctrlKey ||
      event.altKey ||
      event.metaKey
    ) {
      return
    }

    const items = this._items()
    const item = items.find((i) => i.widgetId === widgetId)!
    const widget = this._validWidgets().find((w) => w.widgetId === widgetId)!
    const changed = event.shiftKey
      ? this._itemsAfterResizeKey(event.key, items, item, widget)
      : this._itemsAfterMoveKey(event.key, items, item)
    if (changed === undefined) {
      return
    }
    // Even if nothing changes, so the page doesn't scroll at the last position.
    event.preventDefault()
    if (changed === null || this._looksSame(items, changed)) {
      return
    }

    this._commit(changed)
    this._elementToReveal = event.currentTarget as HTMLElement
    const { col, span } = changed.find((i) => i.widgetId === widgetId)!
    const order = this._visualOrder()
    this._liveAnnouncer.announce(
      event.shiftKey
        ? `${labelFor(widget)} is ${span} of ${this._cols()} columns wide`
        : `${labelFor(widget)} moved to column ${col + 1}, position ${
            order.indexOf(widgetId) + 1
          } of ${order.length}`,
    )
  }

  /** Undefined if the key doesn't move widgets, or null if it can't go there. */
  private _itemsAfterMoveKey(
    key: string,
    items: TheSeamDashboardGridItem[],
    item: TheSeamDashboardGridItem,
  ): TheSeamDashboardGridItem[] | null | undefined {
    const m = this._measurements()
    switch (key) {
      case 'ArrowUp':
        return stepItem(items, item.widgetId, 'up', m)
      case 'ArrowDown':
        return stepItem(items, item.widgetId, 'down', m)
      case 'ArrowLeft':
      case 'ArrowRight': {
        const col = item.col + (key === 'ArrowLeft' ? -1 : 1)
        if (col < 0 || col + item.span > this._cols()) {
          return null
        }
        const top = this._layout().tops.get(item.widgetId)!
        return moveItem(items, { ...item, col }, top, m)
      }
      default:
        return undefined
    }
  }

  /** Undefined if the key doesn't resize widgets, or null if it can't. */
  private _itemsAfterResizeKey(
    key: string,
    items: TheSeamDashboardGridItem[],
    item: TheSeamDashboardGridItem,
    widget: TheSeamDashboardGridWidget,
  ): TheSeamDashboardGridItem[] | null | undefined {
    if (key !== 'ArrowLeft' && key !== 'ArrowRight') {
      return undefined
    }
    if (widget.resizable === false) {
      return null
    }
    const span = item.span + (key === 'ArrowLeft' ? -1 : 1)
    return this._resizedItems(items, item, 'right', span)
  }

  /** Keeps the resized widget where it is, and lets others make room for it. */
  private _resizedItems(
    items: TheSeamDashboardGridItem[],
    item: TheSeamDashboardGridItem,
    side: GridSide,
    wantedSpan: number,
  ): TheSeamDashboardGridItem[] {
    const widget = this._validWidgets().find(
      (w) => w.widgetId === item.widgetId,
    )!
    const maxSpan =
      side === 'right' ? this._cols() - item.col : item.col + item.span
    const span = Math.min(clampSpan(widget, wantedSpan, this._range()), maxSpan)
    const top = layoutGrid(items, this._measurements()).tops.get(item.widgetId)!
    return moveItem(
      items,
      resizeItem(item, side, span),
      top,
      this._measurements(),
    )
  }

  /** Whether two layouts put every widget in the same place. */
  private _looksSame(
    a: readonly TheSeamDashboardGridItem[],
    b: readonly TheSeamDashboardGridItem[],
  ): boolean {
    const aTops = layoutGrid(a, this._measurements()).tops
    const bTops = layoutGrid(b, this._measurements()).tops
    return a.every((item) => {
      const other = b.find((i) => i.widgetId === item.widgetId)
      return (
        other?.col === item.col &&
        other.span === item.span &&
        aTops.get(item.widgetId) === bTops.get(item.widgetId)
      )
    })
  }

  private _boxFor({ widgetId, col, span }: TheSeamDashboardGridItem) {
    return {
      left: col * this._colWidth(),
      top: this._layout().tops.get(widgetId)!,
      width: Math.max(span * this._colWidth() - this.gap(), 0),
      height: this._heights().get(widgetId) ?? 0,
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
      this._updateDomOrder()

      const element = this._elementToReveal
      this._elementToReveal = undefined
      if (element) {
        afterNextRender(() => element.scrollIntoView({ block: 'nearest' }), {
          injector: this._injector,
        })
      }
    }, SETTLE_TIME)
  }

  /** Widget ids from top to bottom, then left to right. */
  private _visualOrder(): string[] {
    const { tops } = this._layout()
    return [...this._items()]
      .sort(
        (a, b) =>
          tops.get(a.widgetId)! - tops.get(b.widgetId)! || a.col - b.col,
      )
      .map((i) => i.widgetId)
  }

  private _updateDomOrder(): void {
    if (this._gesture() || this._isSettling()) {
      // Moving an element in the DOM stops its transition. This is called again
      // once everything has settled.
      return
    }
    // Elements lose focus when they are moved.
    const focused = document.activeElement
    this._domOrder.set(this._visualOrder())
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

  private _registerEditToggle(): void {
    const baseLayoutRef = this._baseLayoutRef
    if (!baseLayoutRef) {
      return
    }
    const unregister = () =>
      baseLayoutRef.unregisterAction(EDIT_TOGGLE_ACTION_NAME)

    afterRenderEffect(() => {
      if (this.editToggleVisible()) {
        baseLayoutRef.registerAction({
          type: 'template',
          name: EDIT_TOGGLE_ACTION_NAME,
          label: 'Toggle Dashboard Editing',
          template: this._editToggleTpl(),
        })
      } else {
        unregister()
      }
    })
    this._destroyRef.onDestroy(unregister)
  }

  private _observeSizes(): void {
    // Not available in jsdom, which apps use for tests.
    if (typeof ResizeObserver === 'undefined') {
      return
    }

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
    // `defer` also catches errors that aren't emitted, but thrown.
    defer(() => this._componentLoader.getComponentFactory<unknown>(id))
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

function labelFor({ label, widgetId }: TheSeamDashboardGridWidget): string {
  return label ?? widgetId
}

function areSameItems(
  a: readonly TheSeamDashboardGridItem[],
  b: readonly TheSeamDashboardGridItem[],
): boolean {
  return (
    a.length === b.length &&
    a.every(
      ({ widgetId, col, span }, index) =>
        b[index].widgetId === widgetId &&
        b[index].col === col &&
        b[index].span === span,
    )
  )
}

function warn(message: string, ...details: unknown[]): void {
  if (isDevMode()) {
    // eslint-disable-next-line no-console
    console.warn(`[TheSeamDashboardGridComponent] ${message}`, ...details)
  }
}
