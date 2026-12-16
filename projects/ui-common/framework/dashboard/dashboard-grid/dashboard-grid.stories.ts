import {
  applicationConfig,
  Meta,
  moduleMetadata,
  StoryObj,
} from '@storybook/angular'

import { Component, Provider, signal, Type } from '@angular/core'
import { provideAnimations } from '@angular/platform-browser/animations'
import { Observable, of, throwError, timer } from 'rxjs'
import { map, switchMap } from 'rxjs/operators'
import { expect, fireEvent, fn, waitFor } from 'storybook/test'

import { faChartLine, faWrench } from '@fortawesome/free-solid-svg-icons'

import { TheSeamDynamicComponentLoader } from '@theseam/ui-common/dynamic-component-loader'
import { TheSeamOverlayScrollbarDirective } from '@theseam/ui-common/scrollbar'
import { TheSeamWidgetModule } from '@theseam/ui-common/widget'

import { ITheSeamDashboardWidgetsPreferencesAccessor } from '../dashboard-widgets/dashboard-widgets-preferences-accessor'
import { THESEAM_DASHBOARD_WIDGETS_PREFERENCES_ACCESSOR } from '../dashboard-widgets/dashboard-widgets-preferences-accessor-token'
import { TheSeamBaseLayoutModule } from '../../base-layout'
import { TheSeamDashboardGridComponent } from './dashboard-grid.component'
import { TheSeamDashboardGridWidget } from './dashboard-grid.models'

//
// Example widgets
//

/** How many times each example widget was created, by title. */
const created = new Map<string, number>()

function exampleWidget(title: string, height: number): Type<unknown> {
  @Component({
    selector: 'story-grid-widget',
    template: `
      <seam-widget [icon]="icon" [titleText]="title" [canCollapse]="true">
        <div [style.height.px]="height">Example content</div>
      </seam-widget>
    `,
    imports: [TheSeamWidgetModule],
  })
  class StoryGridWidgetComponent {
    readonly icon = faWrench
    readonly title = title
    readonly height = height

    constructor() {
      created.set(title, (created.get(title) ?? 0) + 1)
    }
  }
  return StoryGridWidgetComponent
}

@Component({
  selector: 'story-grid-chart',
  template: `
    <seam-widget [icon]="icon" titleText="Chart" [canCollapse]="true">
      <svg
        viewBox="0 0 100 30"
        preserveAspectRatio="none"
        style="display: block; width: 100%; height: 260px"
      >
        <polyline
          points="0,25 12,18 25,21 37,9 50,13 62,5 75,11 87,4 100,8"
          fill="none"
          stroke="#357ebd"
          stroke-width="2"
          vector-effect="non-scaling-stroke"
        />
      </svg>
    </seam-widget>
  `,
  imports: [TheSeamWidgetModule],
})
class StoryGridChartComponent {
  readonly icon = faChartLine
}

@Component({ selector: 'story-grid-nothing', template: `` })
class StoryGridNothingComponent {}

@Component({
  selector: 'story-grid-css-hidden',
  template: `<seam-widget style="display: none">Hidden</seam-widget>`,
  imports: [TheSeamWidgetModule],
})
class StoryGridCssHiddenComponent {}

@Component({
  selector: 'story-grid-headerless',
  template: `
    <seam-widget [hasHeader]="false">
      <div class="text-center" style="height: 80px">
        <button type="button">Button</button>
      </div>
    </seam-widget>
  `,
  imports: [TheSeamWidgetModule],
})
class StoryGridHeaderlessComponent {}

@Component({
  selector: 'story-grid-input',
  template: `
    <seam-widget titleText="Has an Input">
      <input type="text" aria-label="Example input" />
    </seam-widget>
  `,
  imports: [TheSeamWidgetModule],
})
class StoryGridInputComponent {}

@Component({
  selector: 'story-grid-tiles',
  template: `
    <div
      style="display: grid; gap: 15px; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr))"
    >
      @for (tile of tiles; track tile.label) {
        <seam-widget [hasHeader]="false">
          <div class="text-center">
            <div class="h4 mb-0">{{ tile.value }}</div>
            {{ tile.label }}
          </div>
        </seam-widget>
      }
    </div>
  `,
  imports: [TheSeamWidgetModule],
})
class StoryGridTilesComponent {
  readonly tiles = [
    { label: 'Open', value: 12 },
    { label: 'Pending', value: 7 },
    { label: 'Approved', value: 31 },
    { label: 'Rejected', value: 2 },
    { label: 'Archived', value: 85 },
  ]
}

@Component({
  selector: 'story-grid-heading',
  template: `<h5 class="mb-0 pb-1 border-bottom">Status</h5>`,
})
class StoryGridHeadingComponent {}

const widgetA = { widgetId: 'a', component: exampleWidget('Widget A', 150) }
const widgetB = { widgetId: 'b', component: exampleWidget('Widget B', 80) }
const widgetC = { widgetId: 'c', component: exampleWidget('Widget C', 220) }
const widgetD = { widgetId: 'd', component: exampleWidget('Widget D', 100) }
const chart = { widgetId: 'chart', span: 8, component: StoryGridChartComponent }

//
// Helpers
//

/** Keeps preferences in memory, so stories don't affect each other. */
class StoryAccessor implements ITheSeamDashboardWidgetsPreferencesAccessor {
  readonly values = new Map<string, string>()

  constructor(private readonly _loadDelay?: number) {}

  get(name: string): Observable<string> {
    const value = () => of(this.values.get(name) ?? '')
    return this._loadDelay
      ? timer(this._loadDelay).pipe(switchMap(value))
      : value()
  }

  update(name: string, value: string): Observable<string> {
    this.values.set(name, value)
    return of(value)
  }

  delete(name: string): Observable<boolean> {
    return of(this.values.delete(name))
  }
}

function provideAccessor(
  create: () => ITheSeamDashboardWidgetsPreferencesAccessor,
): Provider {
  return {
    provide: THESEAM_DASHBOARD_WIDGETS_PREFERENCES_ACCESSOR,
    useFactory: create,
  }
}

interface Args {
  widgets: TheSeamDashboardGridWidget[]
  width: number
  gap: number
  editing: boolean
  preferencesKey?: string
  onLayoutChange: (...args: unknown[]) => void
}

/** Finds and measures the parts of a grid. Positions are from its top left. */
function gridIn(canvasElement: HTMLElement) {
  const container = () =>
    canvasElement.querySelector<HTMLElement>('.seam-dashboard-grid')!
  const item = (id: string) =>
    canvasElement.querySelector<HTMLElement>(`[data-widget-id="${id}"]`)!
  const boxOf = (element: HTMLElement) => {
    const origin = container().getBoundingClientRect()
    const { left, top, width, height } = element.getBoundingClientRect()
    return {
      left: left - origin.left,
      top: top - origin.top,
      right: left - origin.left + width,
      bottom: top - origin.top + height,
      width,
      height,
    }
  }
  const box = (id: string) => boxOf(item(id))
  const ids = () =>
    Array.from(
      canvasElement.querySelectorAll<HTMLElement>('[data-widget-id]'),
    ).map((el) => el.dataset['widgetId']!)
  const colWidth = () => {
    const columns = { wide: 12, medium: 8, narrow: 4 }
    const range = container().dataset['range'] as keyof typeof columns
    return (container().getBoundingClientRect().width + 30) / columns[range]
  }
  /** An element's column and span, such as `4+8`. */
  const placeOf = (element: HTMLElement) => {
    const { left, width } = boxOf(element)
    const col = Math.round((left / colWidth()) * 100) / 100
    const span = Math.round(((width + 30) / colWidth()) * 100) / 100
    return `${col}+${span}`
  }
  const header = (id: string) =>
    item(id).querySelector<HTMLElement>('.widget-header')!
  const handle = (id: string, side: 'left' | 'right') =>
    item(id).querySelector<HTMLElement>(`.seam-dashboard-grid-handle--${side}`)!
  const outline = () =>
    canvasElement.querySelector<HTMLElement>('.seam-dashboard-grid-outline')

  /** Presses on the middle of an element. Distances are from there. */
  const press = (element: Element) => {
    const { left, top, width, height } = element.getBoundingClientRect()
    const x = left + width / 2
    const y = top + height / 2
    const at = (dx: number, dy: number) => ({
      clientX: x + dx,
      clientY: y + dy,
      pointerId: 1,
      button: 0,
    })
    fireEvent.pointerDown(element, at(0, 0))
    return {
      move: (dx: number, dy: number) =>
        fireEvent.pointerMove(document.body, at(dx, dy)),
      release: () => fireEvent.pointerUp(document.body, at(0, 0)),
    }
  }

  return {
    container,
    item,
    box,
    ids,
    colWidth,
    header,
    handle,
    outline,
    press,
    /** Drags a widget by its header so its top left corner is at a position. */
    dragTo: (id: string, col: number, top: number) => {
      const start = box(id)
      const pointer = press(header(id))
      pointer.move(col * colWidth() - start.left, top - start.top)
      return pointer
    },
    doubleClick: (element: Element) => {
      press(element).release()
      press(element).release()
      fireEvent.dblClick(element)
    },
    /** Waits for widgets to stop moving and their elements to be reordered. */
    settled: async () => {
      await nextPaint()
      await waitFor(() =>
        expect(container()).not.toHaveClass('seam-dashboard-grid--animate'),
      )
    },
    placeOf,
    isVisible: () =>
      !!container() && getComputedStyle(container()).visibility === 'visible',
    place: (id: string) => placeOf(item(id)),
    setWidth: (width: number) => {
      canvasElement.querySelector<HTMLElement>(
        '[data-testid="wrapper"]',
      )!.style.width = `${width}px`
    },
    overlaps: () => {
      const boxes = ids().map((id) => ({ id, ...box(id) }))
      return boxes.flatMap((a, index) =>
        boxes
          .slice(index + 1)
          .filter(
            (b) =>
              a.left < b.right &&
              b.left < a.right &&
              a.top < b.bottom &&
              b.top < a.bottom,
          )
          .map((b) => `${a.id}/${b.id}`),
      )
    },
    ready: () =>
      waitFor(() =>
        expect(getComputedStyle(container()).visibility).toBe('visible'),
      ),
  }
}

/** Resolves after the next frame has been drawn. */
function nextPaint(): Promise<void> {
  return new Promise((resolve) =>
    requestAnimationFrame(() => setTimeout(resolve)),
  )
}

const meta: Meta<Args> = {
  title: 'Framework/Dashboard/Grid',
  component: TheSeamDashboardGridComponent,
  decorators: [applicationConfig({ providers: [provideAnimations()] })],
  parameters: { layout: 'fullscreen' },
  // Storybook removes function args that don't have an arg type.
  argTypes: { onLayoutChange: { action: 'layoutChange' } },
  args: { width: 1410, gap: 30, editing: false, onLayoutChange: fn() },
  render: (args) => ({
    props: args,
    template: `
      <div data-testid="wrapper" [style.width.px]="width">
        <seam-dashboard-grid
          [widgets]="widgets"
          [gap]="gap"
          [preferencesKey]="preferencesKey"
          [(editing)]="editing"
          (layoutChange)="onLayoutChange($event)"
        ></seam-dashboard-grid>
      </div>
    `,
  }),
}

export default meta
type Story = StoryObj<Args>

//
// Layout
//

export const Basic: Story = {
  args: { widgets: [chart, widgetA, widgetB, widgetC, widgetD] },
  play: async ({ canvasElement }) => {
    const grid = gridIn(canvasElement)
    await grid.ready()

    expect(grid.box('chart').width).toBeCloseTo(grid.box('a').width * 2 + 30, 1)
    expect(['chart', 'a', 'b', 'c', 'd'].map(grid.place)).toEqual([
      '0+8',
      '8+4',
      '0+4',
      '4+4',
      '8+4',
    ])
    expect(grid.overlaps()).toEqual([])
    // Nothing overflows the grid.
    const bottoms = grid.ids().map((id) => grid.box(id).bottom)
    expect(grid.container().getBoundingClientRect().height).toBeCloseTo(
      Math.max(...bottoms),
      1,
    )
  },
}

/** Each range of widths has its own number of columns and layout. */
export const Ranges: Story = {
  args: { widgets: [chart, widgetA, widgetB] },
  play: async ({ canvasElement }) => {
    const grid = gridIn(canvasElement)
    await grid.ready()
    const createdBefore = new Map(created)
    const places = () => ['chart', 'a', 'b'].map(grid.place)

    grid.setWidth(1000)
    await waitFor(() => expect(places()).toEqual(['0+8', '0+4', '4+4']))
    expect(grid.box('a').width).toBeCloseTo(455, 1)

    grid.setWidth(400)
    await waitFor(() => expect(places()).toEqual(['0+4', '0+4', '0+4']))
    expect(grid.box('a').width).toBeCloseTo(340, 1)

    grid.setWidth(1410)
    await waitFor(() => expect(places()).toEqual(['0+8', '8+4', '0+4']))
    expect(grid.box('a').width).toBeCloseTo(430, 1)

    expect(created).toEqual(createdBefore)
  },
}

/** Widgets below follow a collapsing widget without lagging behind it. */
export const Collapse: Story = {
  args: {
    widgets: [
      { widgetId: 'tall', component: exampleWidget('Tall', 1200), span: 12 },
      { widgetId: 'below', component: exampleWidget('Below', 80), span: 12 },
    ],
  },
  play: async ({ canvasElement }) => {
    const grid = gridIn(canvasElement)
    await grid.ready()
    const toggle = () =>
      grid
        .item('tall')
        .querySelector<HTMLElement>('.widget-header-btn-collapse')!
        .click()
    const gaps = async () => {
      const seen: number[] = []
      const end = performance.now() + 500
      while (performance.now() < end) {
        await nextPaint()
        seen.push(grid.box('below').top - grid.box('tall').bottom)
      }
      return seen
    }

    toggle()
    for (const gap of await gaps()) {
      expect(Math.abs(gap - 30)).toBeLessThanOrEqual(1)
    }
    expect(grid.box('tall').height).toBeLessThan(60)

    toggle()
    for (const gap of await gaps()) {
      expect(Math.abs(gap - 30)).toBeLessThanOrEqual(1)
    }
    expect(grid.box('tall').height).toBeGreaterThan(1200)
  },
}

/** Widgets that show nothing don't leave a gap. */
export const Empty: Story = {
  args: {
    widgets: [
      { ...widgetA, span: 12 },
      { widgetId: 'nothing', component: StoryGridNothingComponent, span: 12 },
      { widgetId: 'hidden', component: StoryGridCssHiddenComponent, span: 12 },
      { ...widgetB, span: 12 },
    ],
  },
  play: async ({ canvasElement }) => {
    const grid = gridIn(canvasElement)
    await grid.ready()
    expect(grid.box('b').top - grid.box('a').bottom).toBeCloseTo(30, 1)

    // It takes its place once it has something to show.
    grid
      .item('hidden')
      .querySelector<HTMLElement>('seam-widget')!.style.display = ''
    await waitFor(() => {
      expect(grid.box('hidden').height).toBeGreaterThan(0)
      expect(grid.box('b').top - grid.box('hidden').bottom).toBeCloseTo(30, 1)
    })
  },
}

/** Two widgets share an id, one has no id, and one can't be loaded. */
export const InvalidWidgets: Story = {
  args: {
    widgets: [
      widgetA,
      { ...widgetB, widgetId: 'a' },
      { ...widgetC, widgetId: '' },
      { widgetId: 'unknown', component: 'story-unknown-component' },
      widgetD,
    ],
  },
  play: async ({ canvasElement }) => {
    const grid = gridIn(canvasElement)
    await grid.ready()
    expect(grid.ids()).toEqual(['a', 'd'])
    expect(grid.item('a')).toHaveTextContent('Widget A')
    expect(grid.item('d')).toHaveTextContent('Widget D')
  },
}

/** It fills the width of a flex column, like other block elements do. */
export const InFlexColumn: Story = {
  args: { widgets: [widgetA, widgetB, widgetC] },
  render: (args) => ({
    props: args,
    template: `
      <div class="d-flex flex-column" style="width: 1410px">
        <seam-dashboard-grid [widgets]="widgets"></seam-dashboard-grid>
      </div>
    `,
  }),
  play: async ({ canvasElement }) => {
    const grid = gridIn(canvasElement)
    await grid.ready()
    expect(grid.box('a').width).toBeCloseTo(430, 1)
  },
}

/** Widgets that load later still end up in the right order for Tab. */
export const LazyWidgets: Story = {
  args: {
    widgets: ['L1', 'L2', 'L3', 'L4', 'L5', 'L6'].map((id) => ({
      widgetId: id,
      component: `story-${id}`,
    })),
  },
  decorators: [
    applicationConfig({
      providers: [
        {
          provide: TheSeamDynamicComponentLoader,
          useValue: {
            getComponentFactory: (id: string) =>
              timer(200).pipe(
                map(() => ({ componentType: exampleWidget(id, 100) })),
              ),
          },
        },
      ],
    }),
  ],
  play: async ({ canvasElement }) => {
    const grid = gridIn(canvasElement)
    await waitFor(() => expect(grid.ids()).toHaveLength(6))
    await waitFor(() =>
      expect(grid.ids()).toEqual(['L1', 'L2', 'L3', 'L4', 'L5', 'L6']),
    )
  },
}

//
// Saved layouts
//

/** Nothing shows until the saved layout has loaded. */
export const SavedLayout: Story = {
  args: { widgets: [widgetA, widgetB], preferencesKey: 'story' },
  decorators: [
    applicationConfig({
      providers: [
        provideAccessor(() => {
          const accessor = new StoryAccessor(1000)
          accessor.values.set(
            'dashboard-grid:story',
            JSON.stringify({
              version: 1,
              layouts: {
                wide: {
                  items: [
                    { widgetId: 'b', col: 6, span: 6 },
                    { widgetId: 'a', col: 1, span: 5 },
                  ],
                },
              },
            }),
          )
          return accessor
        }),
      ],
    }),
  ],
  play: async ({ canvasElement }) => {
    const grid = gridIn(canvasElement)
    expect(grid.isVisible()).toBe(false)

    while (!grid.isVisible()) {
      await nextPaint()
    }
    expect(['a', 'b'].map(grid.place)).toEqual(['1+5', '6+6'])
  },
}

export const FailedToLoad: Story = {
  args: { widgets: [widgetA, widgetB], preferencesKey: 'story' },
  decorators: [
    applicationConfig({
      providers: [
        provideAccessor(() => {
          const accessor = new StoryAccessor()
          accessor.get = () => throwError(() => new Error('offline'))
          return accessor
        }),
      ],
    }),
  ],
  play: async ({ canvasElement }) => {
    const grid = gridIn(canvasElement)
    await grid.ready()
    expect(['a', 'b'].map(grid.place)).toEqual(['0+4', '4+4'])
  },
}

//
// Full-width widgets
//

const fullWidth = { wide: 12, medium: 8, narrow: 4 }

/** Several small elements can be one widget that adapts to its width. */
export const FullWidthTiles: Story = {
  args: {
    widgets: [
      {
        widgetId: 'tiles',
        component: StoryGridTilesComponent,
        span: fullWidth,
      },
      widgetA,
      widgetB,
      widgetC,
    ],
    editing: true,
  },
}

/** A full-width heading starts a straight line across the grid. */
export const SectionHeading: Story = {
  args: {
    widgets: [
      widgetA,
      widgetB,
      widgetC,
      {
        widgetId: 'heading',
        component: StoryGridHeadingComponent,
        span: fullWidth,
        resizable: false,
      },
      ...['Open', 'Pending', 'Approved', 'Rejected'].map((title) => ({
        widgetId: title.toLowerCase(),
        component: exampleWidget(title, 40),
        span: { wide: 3, medium: 2, narrow: 2 },
      })),
    ],
    editing: true,
  },
  play: async ({ canvasElement }) => {
    const grid = gridIn(canvasElement)
    await grid.ready()
    const tops = ['open', 'pending', 'approved', 'rejected'].map(
      (id) => grid.box(id).top,
    )
    expect(new Set(tops).size).toBe(1)
  },
}

//
// Moving
//

const editable = {
  widgets: [widgetA, widgetB, widgetC, widgetD],
  editing: true,
}

/** Drag a widget by its header. */
export const Moving: Story = {
  args: editable,
  play: async ({ canvasElement, args }) => {
    const grid = gridIn(canvasElement)
    await grid.ready()
    const createdBefore = new Map(created)

    const pointer = grid.dragTo('d', 4, 10)
    await waitFor(() => {
      expect(grid.placeOf(grid.outline()!)).toBe('4+4')
      // The dragged widget follows the pointer instead of the outline.
      expect(grid.box('d').top).toBeCloseTo(10, 0)
    })
    expect(args.onLayoutChange).not.toHaveBeenCalled()

    pointer.release()
    await grid.settled()
    expect(grid.outline()).toBeNull()
    expect(grid.place('d')).toBe('4+4')
    expect(grid.box('d').top).toBe(0)
    expect(grid.box('b').top).toBeCloseTo(grid.box('d').bottom + 30, 1)
    expect(grid.overlaps()).toEqual([])
    expect(args.onLayoutChange).toHaveBeenCalledTimes(1)
    expect(args.onLayoutChange).toHaveBeenCalledWith(
      expect.objectContaining({ range: 'wide' }),
    )
    expect(created).toEqual(createdBefore)
  },
}

/** A widget can go in any column, not only multiples of its width. */
export const MovingToAnyColumn: Story = {
  args: editable,
  play: async ({ canvasElement }) => {
    const grid = gridIn(canvasElement)
    await grid.ready()
    grid.dragTo('d', 2, grid.box('d').top).release()
    await grid.settled()
    expect(grid.place('d')).toBe('2+4')

    // It can't go past the edge.
    grid.dragTo('d', 11, grid.box('d').top).release()
    await grid.settled()
    expect(grid.place('d')).toBe('8+4')
  },
}

export const CancelMoving: Story = {
  args: editable,
  play: async ({ canvasElement, args }) => {
    const grid = gridIn(canvasElement)
    await grid.ready()
    const before = grid.ids().map((id) => grid.box(id))

    const pointer = grid.dragTo('d', 4, 0)
    await waitFor(() => expect(grid.outline()).not.toBeNull())
    fireEvent.keyDown(document.body, { key: 'Escape' })
    await waitFor(() => expect(grid.outline()).toBeNull())
    await grid.settled()
    pointer.release()

    // Putting a widget back where it was isn't a change either.
    grid.dragTo('d', 0, grid.box('d').top).release()
    await grid.settled()

    expect(grid.ids().map((id) => grid.box(id))).toEqual(before)
    expect(args.onLayoutChange).not.toHaveBeenCalled()
  },
}

/** Nothing can be dragged until editing is turned on. */
export const Locked: Story = {
  args: { ...editable, editing: false },
  play: async ({ canvasElement }) => {
    const grid = gridIn(canvasElement)
    await grid.ready()
    grid.dragTo('d', 4, 0)
    await nextPaint()
    expect(grid.outline()).toBeNull()
    expect(grid.place('d')).toBe('0+4')
    expect(grid.handle('d', 'right')).toBeNull()
  },
}

/** Buttons in a header still work while editing. */
export const HeaderButtons: Story = {
  args: editable,
  play: async ({ canvasElement }) => {
    const grid = gridIn(canvasElement)
    await grid.ready()
    const button = grid.item('d').querySelector('.widget-header-btn-collapse')!
    const pointer = grid.press(button)
    pointer.move(300, 0)
    await nextPaint()
    expect(grid.outline()).toBeNull()
    pointer.release()
  },
}

/** A widget without a header can be dragged from anywhere. */
export const MovingHeaderless: Story = {
  args: {
    widgets: [
      { widgetId: 'h', component: StoryGridHeaderlessComponent },
      widgetB,
    ],
    editing: true,
  },
  play: async ({ canvasElement }) => {
    const grid = gridIn(canvasElement)
    await grid.ready()
    const { left, top, width, height } = grid
      .item('h')
      .querySelector('button')!
      .getBoundingClientRect()
    const hit = document.elementFromPoint(left + width / 2, top + height / 2)!
    // The button is covered, so it can't be clicked by accident.
    expect(hit).toBe(grid.item('h'))

    const pointer = grid.press(hit)
    pointer.move(6 * grid.colWidth(), 0)
    pointer.release()
    await grid.settled()
    expect(grid.place('h')).toBe('6+4')
  },
}

//
// Resizing
//

/** Drag either side of a widget. The opposite side stays where it is. */
export const Resizing: Story = {
  args: editable,
  play: async ({ canvasElement, args }) => {
    const grid = gridIn(canvasElement)
    await grid.ready()

    const pointer = grid.press(grid.handle('c', 'left'))
    pointer.move(-4 * grid.colWidth(), 0)
    await waitFor(() => expect(grid.place('c')).toBe('4+8'))
    pointer.release()
    await grid.settled()
    expect(grid.place('c')).toBe('4+8')
    expect(grid.box('c').top).toBe(0)
    expect(grid.box('b').top).toBeCloseTo(grid.box('c').bottom + 30, 1)
    expect(args.onLayoutChange).toHaveBeenCalledTimes(1)

    const right = grid.press(grid.handle('a', 'right'))
    right.move(-1 * grid.colWidth(), 0)
    right.release()
    await grid.settled()
    expect(grid.place('a')).toBe('0+3')
  },
}

export const ResizeLimits: Story = {
  args: {
    widgets: [
      { ...widgetA, minSpan: 3 },
      { ...widgetB, resizable: false },
      widgetC,
    ],
    editing: true,
  },
  play: async ({ canvasElement }) => {
    const grid = gridIn(canvasElement)
    await grid.ready()
    expect(grid.handle('b', 'left')).toBeNull()
    expect(grid.handle('b', 'right')).toBeNull()

    const resize = async (id: string, side: 'left' | 'right', cols: number) => {
      const pointer = grid.press(grid.handle(id, side))
      pointer.move(cols * grid.colWidth(), 0)
      pointer.release()
      await grid.settled()
    }
    await resize('a', 'right', -4)
    expect(grid.place('a')).toBe('0+3')
    await resize('c', 'right', 4)
    expect(grid.place('c')).toBe('8+4')
    await resize('c', 'left', 4)
    expect(grid.place('c')).toBe('10+2')
    await resize('c', 'left', -20)
    expect(grid.place('c')).toBe('0+12')
  },
}

/** The handle in use stays highlighted wherever the pointer goes. */
export const ResizeFeedback: Story = {
  args: editable,
  play: async ({ canvasElement }) => {
    const grid = gridIn(canvasElement)
    await grid.ready()
    const active = () =>
      canvasElement.querySelectorAll('.seam-dashboard-grid-handle--active')

    const pointer = grid.press(grid.handle('d', 'right'))
    pointer.move(50, 0)
    await waitFor(() => expect(active()).toHaveLength(1))
    expect(active()[0]).toBe(grid.handle('d', 'right'))
    for (const element of [grid.header('b'), grid.item('a'), document.body]) {
      expect(getComputedStyle(element).cursor).toBe('ew-resize')
    }

    pointer.release()
    await waitFor(() => expect(active()).toHaveLength(0))
    expect(getComputedStyle(document.body).cursor).not.toBe('ew-resize')
  },
}

/** Double-click a side to fill the space next to it, or to undo that. */
export const FillSpace: Story = {
  args: editable,
  play: async ({ canvasElement }) => {
    const grid = gridIn(canvasElement)
    await grid.ready()
    const fill = async () => {
      grid.doubleClick(grid.handle('d', 'right'))
      await grid.settled()
    }

    await fill()
    expect(grid.place('d')).toBe('0+8')
    await fill()
    expect(grid.place('d')).toBe('0+4')

    const pointer = grid.press(grid.handle('d', 'right'))
    pointer.move(-2 * grid.colWidth(), 0)
    pointer.release()
    await grid.settled()
    expect(grid.place('d')).toBe('0+2')

    await fill()
    expect(grid.place('d')).toBe('0+8')
    expect(grid.box('b').top).toBe(0)
    await fill()
    expect(grid.place('d')).toBe('0+4')
  },
}

//
// Interruptions
//

/** A widget's data can finish loading while another is being dragged. */
export const GrowingWhileMoving: Story = {
  args: editable,
  play: async ({ canvasElement }) => {
    const grid = gridIn(canvasElement)
    await grid.ready()
    const pointer = grid.dragTo('d', 4, 200)
    await waitFor(() => expect(grid.outline()).not.toBeNull())

    const content = grid
      .item('b')
      .querySelector<HTMLElement>('[style*=height]')!
    const { height } = content.getBoundingClientRect()
    content.style.height = `${height + 200}px`
    await waitFor(() =>
      expect(
        grid.outline()!.getBoundingClientRect().top -
          grid.item('b').getBoundingClientRect().bottom,
      ).toBeCloseTo(30, 0),
    )

    pointer.release()
    await grid.settled()
    expect(grid.place('d')).toBe('4+4')
    expect(grid.overlaps()).toEqual([])
  },
}

/** Changing to another range cancels what the user was doing. */
export const RangeChangeWhileMoving: Story = {
  args: editable,
  play: async ({ canvasElement, args }) => {
    const grid = gridIn(canvasElement)
    await grid.ready()
    const pointer = grid.dragTo('d', 4, 0)
    await waitFor(() => expect(grid.outline()).not.toBeNull())

    grid.setWidth(1000)
    await waitFor(() => expect(grid.outline()).toBeNull())
    pointer.move(0, 0)
    pointer.release()
    await grid.settled()
    expect(['a', 'b', 'c', 'd'].map(grid.place)).toEqual([
      '0+4',
      '4+4',
      '0+4',
      '4+4',
    ])

    grid.setWidth(1410)
    await waitFor(() => expect(grid.place('d')).toBe('0+4'))
    expect(grid.place('c')).toBe('8+4')
    expect(args.onLayoutChange).not.toHaveBeenCalled()
  },
}

/** Changes are saved, and come back when the grid is shown again. */
export const SavingChanges: Story = {
  args: editable,
  decorators: [
    applicationConfig({
      providers: [provideAccessor(() => new StoryAccessor())],
    }),
  ],
  render: (args) => ({
    props: { ...args, shown: true },
    template: `
      <button type="button" (click)="shown = !shown">Show or hide</button>
      <div [style.width.px]="width">
        @if (shown) {
          <seam-dashboard-grid
            #ref
            [widgets]="widgets"
            [editing]="editing"
            preferencesKey="story"
          ></seam-dashboard-grid>
          <button type="button" (click)="ref.resetLayout()">Reset layout</button>
        }
      </div>
    `,
  }),
  play: async ({ canvas, canvasElement }) => {
    const grid = gridIn(canvasElement)
    const click = (name: string) =>
      fireEvent.click(canvas.getByRole('button', { name }))
    await grid.ready()
    grid.dragTo('d', 4, 0).release()
    await grid.settled()

    click('Show or hide')
    await waitFor(() => expect(grid.container()).toBeNull())
    click('Show or hide')
    await waitFor(() => expect(grid.container()).not.toBeNull())
    await grid.ready()
    expect(grid.place('d')).toBe('4+4')
    expect(grid.box('d').top).toBe(0)

    click('Reset layout')
    await waitFor(() => expect(grid.place('d')).toBe('0+4'))
    await grid.settled()
    expect(grid.box('b').top).toBe(0)
  },
}

/** Pressing on a widget right after a drop, while others are still moving. */
export const MovingAgainRightAway: Story = {
  args: editable,
  play: async ({ canvasElement }) => {
    const grid = gridIn(canvasElement)
    await grid.ready()
    grid.dragTo('d', 4, 0).release()
    const order = grid.ids()

    const pointer = grid.press(grid.header('a'))
    pointer.move(5, 5)
    await new Promise((resolve) => setTimeout(resolve, 400))
    // Reordering elements would interrupt the drag's animations.
    expect(grid.ids()).toEqual(order)

    pointer.release()
    await grid.settled()
    expect(grid.ids()).toEqual(['a', 'd', 'c', 'b'])
  },
}

/** The grid isn't told when the mouse is released over an iframe. */
export const MissedRelease: Story = {
  args: editable,
  play: async ({ canvasElement, args }) => {
    const grid = gridIn(canvasElement)
    await grid.ready()
    grid.dragTo('d', 4, 0)
    await waitFor(() => expect(grid.outline()).not.toBeNull())

    fireEvent.pointerMove(document.body, {
      pointerId: 1,
      pointerType: 'mouse',
      buttons: 0,
      clientX: 5,
      clientY: 5,
    })
    await grid.settled()
    expect(grid.outline()).toBeNull()
    expect(grid.place('d')).toBe('4+4')
    expect(args.onLayoutChange).toHaveBeenCalledTimes(1)
  },
}

/** How many times `SignalAccessor` loaded its layout. */
let loads = 0

/** An accessor that reads signals doesn't make the grid load again. */
export const SignalAccessor: Story = {
  args: { ...editable, preferencesKey: 'story' },
  decorators: [
    applicationConfig({
      providers: [
        provideAccessor(() => {
          const cache = signal('')
          const accessor = new StoryAccessor()
          accessor.get = () => {
            loads++
            return of(cache())
          }
          accessor.update = (_, value) => {
            cache.set(value)
            return of(value)
          }
          return accessor
        }),
      ],
    }),
  ],
  play: async ({ canvasElement }) => {
    const grid = gridIn(canvasElement)
    await grid.ready()
    const before = loads
    grid.dragTo('d', 4, 0).release()
    await grid.settled()
    expect(grid.place('d')).toBe('4+4')
    expect(loads).toBe(before)
  },
}

/** Changing to another dashboard doesn't show or save the previous layout. */
export const ChangingKey: Story = {
  args: { ...editable, preferencesKey: 'one' },
  decorators: [
    applicationConfig({
      providers: [provideAccessor(() => new StoryAccessor(500))],
    }),
  ],
  render: (args) => ({
    props: args,
    template: `
      <button type="button" (click)="preferencesKey = 'two'">Change key</button>
      <div [style.width.px]="width">
        <seam-dashboard-grid
          [widgets]="widgets"
          [editing]="editing"
          [preferencesKey]="preferencesKey"
          (layoutChange)="onLayoutChange($event)"
        ></seam-dashboard-grid>
      </div>
    `,
  }),
  play: async ({ canvas, canvasElement, args }) => {
    const grid = gridIn(canvasElement)
    await grid.ready()
    grid.dragTo('d', 4, 0).release()
    await grid.settled()
    expect(args.onLayoutChange).toHaveBeenCalledTimes(1)

    fireEvent.click(canvas.getByRole('button', { name: 'Change key' }))
    await waitFor(() => expect(grid.isVisible()).toBe(false))
    grid.dragTo('a', 8, 0).release()
    await grid.ready()
    expect(['a', 'd'].map(grid.place)).toEqual(['0+4', '0+4'])
    expect(args.onLayoutChange).toHaveBeenCalledTimes(1)
  },
}

//
// Scrolling
//

const manyWidgets: Partial<Args> = {
  widgets: Array.from({ length: 10 }, (_, index) => ({
    widgetId: `w${index}`,
    component: exampleWidget(`Widget ${index + 1}`, 120),
    span: 12,
  })),
  editing: true,
}

/** Holds a widget near the bottom edge until everything has scrolled by. */
async function testScrolling(
  canvasElement: HTMLElement,
  findScroller: () => Element,
) {
  const grid = gridIn(canvasElement)
  await grid.ready()
  await nextPaint()
  const scroller = findScroller()
  const bottomEdge =
    scroller === document.scrollingElement
      ? window.innerHeight
      : scroller.getBoundingClientRect().bottom
  expect(scroller.scrollTop).toBe(0)

  const { top, height } = grid.header('w0').getBoundingClientRect()
  const pointer = grid.press(grid.header('w0'))
  pointer.move(0, bottomEdge - 10 - (top + height / 2))
  await nextPaint()

  // It scrolls without the pointer moving, and the widget stays with the pointer.
  const start = grid.item('w0').getBoundingClientRect().top
  let previous = scroller.scrollTop
  for (let i = 0; i < 10; i++) {
    await nextPaint()
    await nextPaint()
    expect(scroller.scrollTop).toBeGreaterThan(previous)
    previous = scroller.scrollTop
    expect(
      Math.abs(grid.item('w0').getBoundingClientRect().top - start),
    ).toBeLessThanOrEqual(2)
  }

  // It stops at the end of the grid, not when there's nothing left to scroll,
  // because the widget being dragged can stick out past the end.
  await waitFor(
    async () => {
      const before = scroller.scrollTop
      await nextPaint()
      await nextPaint()
      expect(scroller.scrollTop).toBe(before)
    },
    { timeout: 5000 },
  )
  const gridBottom = grid.container().getBoundingClientRect().bottom
  expect(Math.abs(gridBottom + 30 - bottomEdge)).toBeLessThanOrEqual(2)

  pointer.release()
  await grid.settled()
  const tops = grid.ids().map((id) => grid.box(id).top)
  expect(grid.box('w0').top).toBeGreaterThan(tops[4])
  const end = scroller.scrollTop
  await nextPaint()
  await nextPaint()
  expect(scroller.scrollTop).toBe(end)
}

/** Dragging near an edge scrolls `seamOverlayScrollbar`, which apps use. */
export const ScrollingOverlay: Story = {
  args: manyWidgets,
  decorators: [moduleMetadata({ imports: [TheSeamOverlayScrollbarDirective] })],
  render: (args) => ({
    props: args,
    template: `
      <div seamOverlayScrollbar style="height: 500px; width: 1200px">
        <seam-dashboard-grid
          [widgets]="widgets"
          [editing]="editing"
        ></seam-dashboard-grid>
      </div>
    `,
  }),
  play: ({ canvasElement }) =>
    testScrolling(
      canvasElement,
      () => canvasElement.querySelector('.os-viewport')!,
    ),
}

export const ScrollingNative: Story = {
  args: manyWidgets,
  render: (args) => ({
    props: args,
    template: `
      <div data-testid="scroller" style="height: 500px; width: 1200px; overflow: auto">
        <seam-dashboard-grid
          [widgets]="widgets"
          [editing]="editing"
        ></seam-dashboard-grid>
      </div>
    `,
  }),
  play: ({ canvas, canvasElement }) =>
    testScrolling(canvasElement, () => canvas.getByTestId('scroller')),
}

/** Using the wheel during a drag keeps the widget with the pointer. */
export const WheelWhileMoving: Story = {
  ...ScrollingNative,
  play: async ({ canvas, canvasElement }) => {
    const grid = gridIn(canvasElement)
    await grid.ready()
    const pointer = grid.press(grid.header('w1'))
    pointer.move(0, 20)
    await nextPaint()
    const before = grid.item('w1').getBoundingClientRect().top

    canvas.getByTestId('scroller').scrollTop = 150
    await nextPaint()
    await nextPaint()
    expect(
      Math.abs(grid.item('w1').getBoundingClientRect().top - before),
    ).toBeLessThanOrEqual(1)
    pointer.release()
  },
}

export const ScrollingPage: Story = {
  args: { ...manyWidgets, width: 1200 },
  play: ({ canvasElement }) =>
    testScrolling(canvasElement, () => document.scrollingElement!),
}

//
// Keyboard
//

const keyboardWidgets: Partial<Args> = {
  widgets: [widgetA, widgetB, widgetC, { ...widgetD, label: 'Widget D' }],
  editing: true,
}

/** With a widget focused, arrow keys move it, and Shift changes its width. */
export const Keyboard: Story = {
  args: keyboardWidgets,
  play: async ({ canvasElement, args }) => {
    const grid = gridIn(canvasElement)
    await grid.ready()
    const item = grid.item('d')
    expect(item).toHaveAttribute('tabindex', '0')
    expect(item).toHaveAttribute('role', 'group')
    expect(item).toHaveAttribute('aria-label', 'Widget D')
    expect(item).toHaveAccessibleDescription(/arrow keys/i)
    expect(grid.item('a')).toHaveAttribute('aria-label', 'a')

    const press = async (key: string, shiftKey = false) => {
      const isUnhandled = fireEvent.keyDown(item, { key, shiftKey })
      await grid.settled()
      return !isUnhandled
    }
    const announced = (text: string) =>
      waitFor(() =>
        expect(
          document.querySelector('.cdk-live-announcer-element'),
        ).toHaveTextContent(text),
      )

    item.focus()
    expect(await press('ArrowRight')).toBe(true)
    expect(grid.place('d')).toBe('1+4')
    expect(args.onLayoutChange).toHaveBeenCalledTimes(1)
    await announced('Widget D moved to column 2, position 4 of 4')
    // Only for screen readers.
    const announcer = document.querySelector<HTMLElement>(
      '.cdk-live-announcer-element',
    )!
    expect(announcer.offsetHeight).toBeLessThanOrEqual(1)

    // Above A, but still below B, which is shorter.
    await press('ArrowUp')
    expect(grid.box('d').top).toBeCloseTo(grid.box('b').bottom + 30, 1)
    expect(grid.box('a').top).toBeCloseTo(grid.box('d').bottom + 30, 1)
    expect(args.onLayoutChange).toHaveBeenCalledTimes(2)
    await announced('Widget D moved to column 2, position 3 of 4')

    await press('ArrowRight', true)
    expect(grid.place('d')).toBe('1+5')
    await announced('Widget D is 5 of 12 columns wide')
    for (let i = 0; i < 5; i++) {
      await press('ArrowLeft', true)
    }
    expect(grid.place('d')).toBe('1+2')

    // Focus survives its element being moved to match its new position.
    expect(document.activeElement).toBe(item)
    const positions = grid.ids().map((id) => {
      const { left, top } = grid.box(id)
      return top * 10000 + left
    })
    expect(positions).toEqual([...positions].sort((a, b) => a - b))
  },
}

/** A widget moved out of view is scrolled back into view. */
export const KeyboardScrolling: Story = {
  ...ScrollingNative,
  play: async ({ canvas, canvasElement }) => {
    const grid = gridIn(canvasElement)
    await grid.ready()
    const scroller = canvas.getByTestId('scroller').getBoundingClientRect()
    const item = grid.item('w0')
    item.focus()
    for (let i = 0; i < 6; i++) {
      fireEvent.keyDown(item, { key: 'ArrowDown' })
    }
    await grid.settled()
    await waitFor(() => {
      const { top, bottom } = item.getBoundingClientRect()
      expect(top).toBeGreaterThanOrEqual(scroller.top)
      expect(bottom).toBeLessThanOrEqual(scroller.bottom)
    })
    expect(grid.box('w0').top).toBeGreaterThan(scroller.height)
  },
}

/** Keys that can't do anything don't count as changes. */
export const KeyboardLimits: Story = {
  args: {
    widgets: [
      { ...widgetA, resizable: false },
      { widgetId: 'input', component: StoryGridInputComponent },
    ],
    editing: true,
  },
  play: async ({ canvas, canvasElement, args }) => {
    const grid = gridIn(canvasElement)
    await grid.ready()

    for (const key of ['ArrowLeft', 'ArrowUp', 'ArrowDown']) {
      fireEvent.keyDown(grid.item('a'), { key })
    }
    for (const key of ['ArrowLeft', 'ArrowRight']) {
      fireEvent.keyDown(grid.item('a'), { key, shiftKey: true })
    }
    fireEvent.keyDown(grid.item('a'), { key: 'ArrowRight', ctrlKey: true })

    const input = canvas.getByRole('textbox')
    expect(fireEvent.keyDown(input, { key: 'ArrowRight' })).toBe(true)

    await grid.settled()
    expect(args.onLayoutChange).not.toHaveBeenCalled()
  },
}

/** Widgets are only in the tab order while editing. */
export const KeyboardLocked: Story = {
  args: { ...keyboardWidgets, editing: false },
  play: async ({ canvasElement, args }) => {
    const grid = gridIn(canvasElement)
    await grid.ready()
    for (const name of ['tabindex', 'role', 'aria-label', 'aria-describedby']) {
      expect(grid.item('d')).not.toHaveAttribute(name)
    }
    fireEvent.keyDown(grid.item('d'), { key: 'ArrowRight' })
    expect(args.onLayoutChange).not.toHaveBeenCalled()
  },
}

//
// Base layout
//

/** The base layout gets a button that turns editing on and off. */
export const InBaseLayout: Story = {
  args: manyWidgets,
  decorators: [moduleMetadata({ imports: [TheSeamBaseLayoutModule] })],
  render: (args) => ({
    props: { ...args, editing: false, shown: true, toggleVisible: true },
    template: `
      <button type="button" (click)="toggleVisible = !toggleVisible">Show or hide toggle</button>
      <button type="button" (click)="shown = !shown">Show or hide grid</button>
      <div style="height: 600px; width: 1200px">
        <seam-base-layout [showSidebar]="false">
          <ng-container *seamBaseLayoutContent>
            @if (shown) {
              <seam-dashboard-grid
                [widgets]="widgets"
                [(editing)]="editing"
                [editToggleVisible]="toggleVisible"
              ></seam-dashboard-grid>
            }
          </ng-container>
        </seam-base-layout>
      </div>
    `,
  }),
  play: async ({ canvas, canvasElement }) => {
    const grid = gridIn(canvasElement)
    await grid.ready()
    const click = (name: string) =>
      fireEvent.click(canvas.getByRole('button', { name }))
    const toggle = () => canvas.queryByTitle(/^(Modify|Lock the) Dashboard$/)

    await waitFor(() => expect(toggle()).not.toBeNull())
    expect(toggle()).toHaveAttribute('title', 'Modify Dashboard')
    expect(grid.container()).not.toHaveClass('seam-dashboard-grid--editing')

    fireEvent.click(toggle()!)
    await waitFor(() => {
      expect(toggle()).toHaveAttribute('title', 'Lock the Dashboard')
      expect(grid.container()).toHaveClass('seam-dashboard-grid--editing')
    })

    await testScrolling(
      canvasElement,
      () => grid.container().closest('.os-viewport')!,
    )

    click('Show or hide toggle')
    await waitFor(() => expect(toggle()).toBeNull())
    click('Show or hide toggle')
    await waitFor(() => expect(toggle()).not.toBeNull())
    click('Show or hide grid')
    await waitFor(() => expect(toggle()).toBeNull())
  },
}
