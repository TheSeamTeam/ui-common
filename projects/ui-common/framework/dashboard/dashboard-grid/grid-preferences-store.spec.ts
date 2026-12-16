import { NEVER, Observable, Subject } from 'rxjs'

import { GridPreferencesStore } from './grid-preferences-store'
import { TheSeamDashboardGridPreferences } from './grid-preferences'
import { at } from './testing-helpers'

/** An accessor whose responses the test controls. */
class FakeAccessor {
  readonly gets: { key: string; response: Subject<string> }[] = []
  readonly updates: {
    key: string
    value: TheSeamDashboardGridPreferences
    response: Subject<string>
  }[] = []

  get(key: string): Observable<string> {
    const response = new Subject<string>()
    this.gets.push({ key, response })
    return response
  }

  update(key: string, value: string): Observable<string> {
    const response = new Subject<string>()
    this.updates.push({ key, value: JSON.parse(value), response })
    return response
  }

  delete(): Observable<boolean> {
    return NEVER
  }

  respondToGet(index: number, value: string) {
    this.gets[index].response.next(value)
    this.gets[index].response.complete()
  }

  finishUpdate(index: number) {
    this.updates[index].response.next('')
    this.updates[index].response.complete()
  }
}

const saved = (layouts: TheSeamDashboardGridPreferences['layouts']) =>
  JSON.stringify({ version: 1, layouts })

const a = [at('a', 0, 4)]
const a2 = [at('a', 4, 4)]
const a3 = [at('a', 8, 4)]

describe('GridPreferencesStore', () => {
  let accessor: FakeAccessor
  let store: GridPreferencesStore
  let loaded: TheSeamDashboardGridPreferences | undefined
  let warn: jest.SpyInstance

  function load() {
    store.load().subscribe((v) => (loaded = v))
  }

  function loadWith(value: string) {
    load()
    accessor.respondToGet(0, value)
  }

  beforeEach(() => {
    accessor = new FakeAccessor()
    store = new GridPreferencesStore(accessor, 'main')
    loaded = undefined
    warn = jest.spyOn(console, 'warn').mockImplementation()
  })

  afterEach(() => warn.mockRestore())

  it('reads and writes its own key', () => {
    loadWith('')
    store.save('wide', a)
    expect(accessor.gets[0].key).toBe('dashboard-grid:main')
    expect(accessor.updates[0].key).toBe('dashboard-grid:main')
  })

  it.each([
    ['accessor', () => new GridPreferencesStore(null, 'main')],
    ['key', () => new GridPreferencesStore(accessor, undefined)],
  ])('only keeps changes in memory without an %s', (_, create) => {
    store = create()
    load()
    store.save('wide', a)
    expect(loaded).toEqual({ version: 1, layouts: {} })
    expect(accessor.gets).toHaveLength(0)
    expect(accessor.updates).toHaveLength(0)
  })

  it('keeps the other ranges when saving one', () => {
    loadWith(saved({ medium: { items: a } }))
    store.save('wide', a2)
    expect(accessor.updates[0].value).toEqual({
      version: 1,
      layouts: { medium: { items: a }, wide: { items: a2 } },
    })
  })

  it('removes a range', () => {
    loadWith(saved({ medium: { items: a }, wide: { items: a } }))
    store.save('wide', null)
    expect(accessor.updates[0].value.layouts).toEqual({ medium: { items: a } })
  })

  it('keeps saved widgets that are not currently shown', () => {
    loadWith(saved({ wide: { items: [at('hidden', 8, 4), ...a] } }))
    store.save('wide', a2)
    expect(accessor.updates[0].value.layouts.wide?.items).toEqual([
      at('hidden', 8, 4),
      ...a2,
    ])
  })

  it('sends one save at a time, and only the latest of those waiting', () => {
    loadWith('')
    store.save('wide', a)
    store.save('wide', a2)
    store.save('wide', a3)
    expect(accessor.updates).toHaveLength(1)

    accessor.finishUpdate(0)
    expect(accessor.updates).toHaveLength(2)
    expect(accessor.updates[1].value.layouts.wide?.items).toEqual(a3)

    accessor.finishUpdate(1)
    expect(accessor.updates).toHaveLength(2)
  })

  it('sends a failed save again with the next one', () => {
    loadWith('')
    store.save('wide', a)
    accessor.updates[0].response.error(new Error('offline'))
    expect(accessor.updates).toHaveLength(1)

    store.save('medium', a2)
    expect(accessor.updates[1].value.layouts).toEqual({
      wide: { items: a },
      medium: { items: a2 },
    })
  })

  it('replaces an invalid value', () => {
    loadWith('{oops')
    store.save('wide', a)
    expect(loaded).toEqual({ version: 1, layouts: {} })
    expect(accessor.updates).toHaveLength(1)
  })

  it('never replaces a newer version', () => {
    loadWith('{"version":2}')
    store.save('wide', a)
    expect(loaded).toEqual({ version: 1, layouts: {} })
    expect(accessor.updates).toHaveLength(0)
    expect(warn).toHaveBeenCalled()
  })

  describe('after loading failed', () => {
    beforeEach(() => {
      load()
      accessor.gets[0].response.error(new Error('offline'))
    })

    it('shows an empty layout', () => {
      expect(loaded).toEqual({ version: 1, layouts: {} })
    })

    it('loads again before saving, and keeps what was stored', () => {
      store.save('wide', a)
      expect(accessor.updates).toHaveLength(0)

      accessor.respondToGet(1, saved({ medium: { items: a2 } }))
      expect(accessor.updates[0].value.layouts).toEqual({
        medium: { items: a2 },
        wide: { items: a },
      })
    })

    it('tries again with the next change if that fails too', () => {
      store.save('wide', a)
      accessor.gets[1].response.error(new Error('offline'))
      expect(accessor.updates).toHaveLength(0)

      store.save('medium', a2)
      accessor.respondToGet(2, '')
      expect(accessor.updates[0].value.layouts).toEqual({
        wide: { items: a },
        medium: { items: a2 },
      })
    })
  })

  it('waits for loading to finish before saving', () => {
    load()
    store.save('wide', a)
    expect(accessor.updates).toHaveLength(0)

    accessor.respondToGet(0, saved({ medium: { items: a2 } }))
    expect(accessor.gets).toHaveLength(1)
    expect(accessor.updates[0].value.layouts).toEqual({
      medium: { items: a2 },
      wide: { items: a },
    })
  })

  it('finishes saving after everything unsubscribed', () => {
    const subscription = store.load().subscribe()
    accessor.respondToGet(0, '')
    store.save('wide', a)
    store.save('wide', a2)
    subscription.unsubscribe()

    accessor.finishUpdate(0)
    expect(accessor.updates[1].value.layouts.wide?.items).toEqual(a2)
  })

  it('treats an error thrown by the accessor like a failed load', () => {
    const get = jest.spyOn(accessor, 'get').mockImplementationOnce(() => {
      throw new Error('no user')
    })
    load()
    expect(loaded).toEqual({ version: 1, layouts: {} })

    get.mockRestore()
    store.save('wide', a)
    accessor.respondToGet(0, '')
    expect(accessor.updates).toHaveLength(1)
  })

  it('keeps saving after the accessor throws an error', () => {
    loadWith('')
    jest.spyOn(accessor, 'update').mockImplementationOnce(() => {
      throw new Error('no user')
    })
    store.save('wide', a)
    store.save('wide', a2)
    expect(accessor.updates[0].value.layouts.wide?.items).toEqual(a2)
  })

  it('treats an accessor that completes without a value as empty', () => {
    load()
    accessor.gets[0].response.complete()
    expect(loaded).toEqual({ version: 1, layouts: {} })

    store.save('wide', a)
    expect(accessor.updates).toHaveLength(1)
    accessor.updates[0].response.complete()
    store.save('wide', a2)
    expect(accessor.updates).toHaveLength(2)
  })
})
