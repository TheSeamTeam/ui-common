import {
  TheSeamDashboardGridItem,
  TheSeamDashboardGridRange,
} from './dashboard-grid.models'
import {
  clampSpan,
  defaultItems,
  filledSpan,
  GridMeasurements,
  gridRangeForWidth,
  layoutGrid,
  moveItem,
  resizeItem,
  stepItem,
  toggledSpan,
} from './grid-layout'
import { at, measure } from './testing-helpers'

const tops = (
  items: readonly TheSeamDashboardGridItem[],
  m: GridMeasurements,
) => Object.fromEntries(layoutGrid(items, m).tops)

const ids = (items: readonly TheSeamDashboardGridItem[] | null) =>
  items?.map((i) => i.widgetId)

describe('gridRangeForWidth', () => {
  it('picks the range from the width', () => {
    expect([1301, 1300, 801, 800].map((w) => gridRangeForWidth(w))).toEqual([
      'wide',
      'medium',
      'medium',
      'narrow',
    ])
  })

  it('only leaves a range 20px past its breakpoint', () => {
    expect(gridRangeForWidth(1290, 'wide')).toBe('wide')
    expect(gridRangeForWidth(1280, 'wide')).toBe('medium')
    expect(gridRangeForWidth(790, 'medium')).toBe('medium')
    expect(gridRangeForWidth(780, 'medium')).toBe('narrow')
    expect(gridRangeForWidth(1301, 'medium')).toBe('wide')
  })

  it('can skip a range', () => {
    expect(gridRangeForWidth(500, 'wide')).toBe('narrow')
    expect(gridRangeForWidth(790, 'wide')).toBe('narrow')
    expect(gridRangeForWidth(1400, 'narrow')).toBe('wide')
  })
})

describe('layoutGrid', () => {
  it('stacks under the lowest widget sharing a column', () => {
    const items = [at('a', 0, 4), at('b', 4, 4), at('c', 0, 8)]
    const m = measure({ a: 100, b: 50, c: 40 })
    expect(tops(items, m)).toEqual({ a: 0, b: 0, c: 130 })
    expect(layoutGrid(items, m).height).toBe(170)
  })

  it('slides widgets up when one above is collapsed', () => {
    const items = [at('a', 0, 4), at('b', 4, 4), at('c', 0, 8)]
    expect(tops(items, measure({ a: 45, b: 50, c: 40 }))['c']).toBe(80)
  })

  it('does not move a widget up into a hole above a wider one', () => {
    const items = [at('a', 0, 4), at('b', 4, 8), at('c', 0, 8), at('d', 0, 4)]
    const m = measure({ a: 45, b: 200, c: 50, d: 20 })
    expect(tops(items, m)['d']).toBe(310)
  })

  it('gives a zero-height widget no space and no gap', () => {
    const items = [at('a', 0, 4), at('z', 0, 4), at('b', 0, 4)]
    expect(tops(items, measure({ a: 100, z: 0, b: 50 }))['b']).toBe(130)
  })

  it('has no height without widgets', () => {
    expect(layoutGrid([], measure({})).height).toBe(0)
  })
})

describe('moveItem', () => {
  it('lands at the closest possible top', () => {
    const items = [at('a', 0, 4), at('b', 4, 4), at('c', 8, 4), at('d', 0, 4)]
    const m = measure({ a: 100, b: 100, c: 100, d: 100 })
    expect(tops(moveItem(items, at('d', 4, 4), 60, m), m)).toEqual({
      a: 0,
      b: 130,
      c: 0,
      d: 0,
    })
    expect(tops(moveItem(items, at('d', 4, 4), 70, m), m)).toEqual({
      a: 0,
      b: 0,
      c: 0,
      d: 130,
    })
  })

  it('breaks ties by moving the others least', () => {
    // Widened over both columns, 'd' lands at 248 before or after 'b'.
    const items = [at('a', 0, 4), at('d', 0, 2), at('b', 4, 4)]
    const m = measure({ a: 218, b: 151, d: 173 })
    expect(tops(moveItem(items, at('d', 0, 8), 248, m), m)).toEqual({
      a: 0,
      b: 0,
      d: 248,
    })
  })

  it('lands under any widget, whatever order the list is in', () => {
    const m = measure({ a: 150, b: 80, d: 50 })
    const a = at('a', 0, 4)
    const b = at('b', 4, 4)
    const d = at('d', 0, 4)
    for (const items of [
      [a, b, d],
      [b, a, d],
    ]) {
      // Covers columns of both 'a' and 'b', and goes between them.
      expect(tops(moveItem(items, at('d', 1, 4), 110, m), m)).toEqual({
        a: 190,
        b: 0,
        d: 110,
      })
    }
  })

  it('does not change its input', () => {
    const items = [at('a', 0, 4), at('b', 0, 4)]
    moveItem(items, at('b', 4, 4), 0, measure({ a: 100, b: 100 }))
    expect(items).toEqual([at('a', 0, 4), at('b', 0, 4)])
  })
})

describe('stepItem', () => {
  const items = [at('a', 0, 4), at('b', 0, 4)]
  const m = measure({ a: 100, b: 100 })

  it('moves to the next landing position', () => {
    expect(ids(stepItem(items, 'b', 'up', m))).toEqual(['b', 'a'])
    expect(ids(stepItem(items, 'a', 'down', m))).toEqual(['b', 'a'])
  })

  it('returns null when there is none', () => {
    expect(stepItem(items, 'a', 'up', m)).toBeNull()
    expect(stepItem(items, 'b', 'down', m)).toBeNull()
  })
})

describe('resizing', () => {
  it('keeps the opposite edge', () => {
    expect(resizeItem(at('a', 4, 4), 'right', 6)).toEqual(at('a', 4, 6))
    expect(resizeItem(at('a', 4, 4), 'left', 6)).toEqual(at('a', 2, 6))
  })

  it('fills up to the nearest widget level with it', () => {
    const m = measure({ a: 218, b: 151, c: 286, d: 173 })
    const row = [at('a', 0, 4), at('b', 4, 4)]
    const withD = [...row, at('c', 8, 4), at('d', 0, 2)]
    expect(filledSpan(withD, 'd', 'right', 12, m)).toBe(8)
    expect(filledSpan([...row, at('c', 10, 2)], 'c', 'left', 12, m)).toBe(4)
    expect(filledSpan(row, 'b', 'right', 12, m)).toBe(8)
  })

  it('ignores zero-height widgets when filling', () => {
    const items = [at('a', 0, 4), at('z', 4, 4)]
    const m = measure({ a: 100, z: 0 })
    expect(filledSpan(items, 'a', 'right', 12, m)).toBe(12)
  })

  it('fills first, then returns to the default width', () => {
    expect(toggledSpan(2, 8, 4)).toBe(8)
    expect(toggledSpan(8, 8, 4)).toBe(4)
    expect(toggledSpan(4, 4, 4)).toBe(4)
    expect(toggledSpan(2, 2, 4)).toBe(2)
  })
})

describe('defaults', () => {
  it('places widgets left to right, capped to the range', () => {
    const tile = (widgetId: string) => ({
      widgetId,
      component: 'x',
      span: { wide: 3, narrow: 2 },
    })
    const widgets = [
      ...['t1', 't2', 't3', 't4'].map(tile),
      { widgetId: 'chart', component: 'x', span: 8 },
      { widgetId: 'a', component: 'x' },
    ]
    const places = (range: TheSeamDashboardGridRange) =>
      defaultItems(widgets, range).map((i) => `${i.col}+${i.span}`)

    expect(places('wide')).toEqual(['0+3', '3+3', '6+3', '9+3', '0+8', '8+4'])
    expect(places('medium')).toEqual(['0+4', '4+4', '0+4', '4+4', '0+8', '0+4'])
    expect(places('narrow')).toEqual(['0+2', '2+2', '0+2', '2+2', '0+4', '0+4'])
  })

  it('keeps spans between minSpan and the number of columns', () => {
    const a = { widgetId: 'a', component: 'x' }
    expect(clampSpan(a, 1, 'wide')).toBe(2)
    expect(clampSpan({ ...a, minSpan: 6 }, 3, 'wide')).toBe(6)
    expect(clampSpan({ ...a, minSpan: 6 }, 3, 'narrow')).toBe(4)
  })
})
