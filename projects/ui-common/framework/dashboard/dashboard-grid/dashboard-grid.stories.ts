import { applicationConfig, Meta, StoryObj } from '@storybook/angular'

import { Component, Provider, Type } from '@angular/core'
import { provideAnimations } from '@angular/platform-browser/animations'
import { Observable, of, throwError, timer } from 'rxjs'
import { switchMap } from 'rxjs/operators'
import { expect, fn, waitFor } from 'storybook/test'

import { faChartLine, faWrench } from '@fortawesome/free-solid-svg-icons'

import { TheSeamWidgetModule } from '@theseam/ui-common/widget'

import { ITheSeamDashboardWidgetsPreferencesAccessor } from '../dashboard-widgets/dashboard-widgets-preferences-accessor'
import { THESEAM_DASHBOARD_WIDGETS_PREFERENCES_ACCESSOR } from '../dashboard-widgets/dashboard-widgets-preferences-accessor-token'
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
  layoutChange: (...args: unknown[]) => void
}

/** Finds and measures the parts of a grid. Positions are from its top left. */
function gridIn(canvasElement: HTMLElement) {
  const container = () =>
    canvasElement.querySelector<HTMLElement>('.seam-dashboard-grid')!
  const item = (id: string) =>
    canvasElement.querySelector<HTMLElement>(`[data-widget-id="${id}"]`)!
  const box = (id: string) => {
    const origin = container().getBoundingClientRect()
    const { left, top, width, height } = item(id).getBoundingClientRect()
    return {
      left: left - origin.left,
      top: top - origin.top,
      right: left - origin.left + width,
      bottom: top - origin.top + height,
      width,
      height,
    }
  }
  const ids = () =>
    Array.from(
      canvasElement.querySelectorAll<HTMLElement>('[data-widget-id]'),
    ).map((el) => el.dataset['widgetId']!)
  const colWidth = () => {
    const columns = { wide: 12, medium: 8, narrow: 4 }
    const range = container().dataset['range'] as keyof typeof columns
    return (container().getBoundingClientRect().width + 30) / columns[range]
  }

  return {
    container,
    item,
    box,
    ids,
    isVisible: () =>
      !!container() && getComputedStyle(container()).visibility === 'visible',
    /** An item's column and span, such as `4+8`. */
    place: (id: string) => {
      const { left, width } = box(id)
      const col = Math.round((left / colWidth()) * 100) / 100
      const span = Math.round(((width + 30) / colWidth()) * 100) / 100
      return `${col}+${span}`
    },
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
  args: { width: 1410, gap: 30, editing: false, layoutChange: fn() },
  render: (args) => ({
    props: args,
    template: `
      <div data-testid="wrapper" [style.width.px]="width">
        <seam-dashboard-grid
          [widgets]="widgets"
          [gap]="gap"
          [preferencesKey]="preferencesKey"
          [(editing)]="editing"
          (layoutChange)="layoutChange($event)"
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
