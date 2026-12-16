import { defaultItems } from './grid-layout'
import {
  parseGridPreferences,
  resolveItems,
  withHiddenItems,
} from './grid-preferences'
import { at } from './testing-helpers'

const widgets = ['a', 'b', 'c'].map((widgetId) => ({
  widgetId,
  component: 'x',
}))

describe('parseGridPreferences', () => {
  const status = (value: string | null | undefined) =>
    parseGridPreferences(value).status

  it('treats missing values as empty', () => {
    expect([null, undefined, '', '{}'].map(status)).toEqual(
      Array(4).fill('empty'),
    )
  })

  it.each([
    ['broken JSON', '{oops'],
    ['an array', '[]'],
    ['null', 'null'],
    ['no layouts', '{"version":1}'],
    ['a layout without items', '{"version":1,"layouts":{"wide":{}}}'],
    [
      'an item with the wrong type',
      '{"version":1,"layouts":{"wide":{"items":[{"widgetId":"a","col":"0","span":4}]}}}',
    ],
  ])('rejects %s', (_, value) => {
    expect(status(value)).toBe('invalid')
  })

  it('recognizes a newer version', () => {
    expect(status('{"version":2}')).toBe('newer')
  })

  it('returns valid preferences', () => {
    const preferences = {
      version: 1,
      layouts: { wide: { items: [at('a', 0, 4)] } },
    }
    expect(parseGridPreferences(JSON.stringify(preferences))).toEqual({
      status: 'ok',
      preferences,
    })
    expect(status('{"version":1,"layouts":{}}')).toBe('ok')
  })
})

describe('resolveItems', () => {
  it('uses the defaults without a saved layout', () => {
    expect(resolveItems(undefined, widgets, 'wide')).toEqual(
      defaultItems(widgets, 'wide'),
    )
  })

  it('adds new widgets at the end, in their default column', () => {
    const saved = [at('b', 0, 6), at('a', 6, 6)]
    expect(resolveItems(saved, widgets, 'wide')).toEqual([
      at('b', 0, 6),
      at('a', 6, 6),
      at('c', 8, 4),
    ])
  })

  it('repairs values that do not fit', () => {
    const saved = [at('a', 11, 4), at('b', -2, 99)]
    expect(resolveItems(saved, widgets.slice(0, 2), 'wide')).toEqual([
      at('a', 8, 4),
      at('b', 0, 12),
    ])
  })

  it('ignores unknown and repeated widgets', () => {
    const saved = [at('gone', 0, 4), at('a', 4, 4), at('a', 0, 4)]
    expect(resolveItems(saved, widgets.slice(0, 1), 'wide')).toEqual([
      at('a', 4, 4),
    ])
  })
})

describe('withHiddenItems', () => {
  it('keeps the place of saved widgets that are not shown', () => {
    const saved = [at('h0', 0, 4), at('a', 4, 4), at('h1', 8, 4), at('b', 0, 4)]
    const merged = withHiddenItems([at('b', 0, 4), at('a', 4, 4)], saved)
    expect(merged.map((i) => i.widgetId)).toEqual(['h0', 'b', 'a', 'h1'])
  })

  it('keeps several hidden widgets in their saved order', () => {
    const saved = [at('a', 0, 4), at('h0', 0, 4), at('h1', 0, 4)]
    const merged = withHiddenItems([at('a', 4, 4)], saved)
    expect(merged.map((i) => i.widgetId)).toEqual(['a', 'h0', 'h1'])
  })

  it('returns the visible items when nothing was saved', () => {
    expect(withHiddenItems([at('a', 0, 4)], undefined)).toEqual([at('a', 0, 4)])
  })
})
