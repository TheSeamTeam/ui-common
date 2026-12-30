import { createServiceFactory, SpectatorService } from '@ngneat/spectator/jest'
import { of, Subject } from 'rxjs'

import type { TheSeamPreferencesAccessor } from '@theseam/ui-common/services'

import { TheSeamSideNavPreferences } from './side-nav-preferences'
import { SideNavPreferencesService } from './side-nav-preferences.service'
import { THESEAM_SIDE_NAV_PREFERENCES_ACCESSOR } from './side-nav-tokens'

describe('SideNavPreferencesService', () => {
  let spectator: SpectatorService<SideNavPreferencesService>
  let loads: { [key: string]: Subject<string> }
  let updates: [key: string, value: any][]
  let accessor: TheSeamPreferencesAccessor
  let emitted: TheSeamSideNavPreferences[]

  const createService = createServiceFactory(SideNavPreferencesService)

  beforeEach(() => jest.spyOn(console, 'error').mockImplementation())
  afterEach(() => jest.restoreAllMocks())

  function setup(overrides: Partial<TheSeamPreferencesAccessor> = {}) {
    loads = {}
    updates = []
    emitted = []
    accessor = {
      get: (key) => (loads[key] = new Subject<string>()),
      update: (key, value) => {
        updates.push([key, JSON.parse(value)])
        return of(value)
      },
      delete: () => of(true),
      ...overrides,
    }
    spectator = createService({
      providers: [
        { provide: THESEAM_SIDE_NAV_PREFERENCES_ACCESSOR, useValue: accessor },
      ],
    })
  }

  const connect = (key = 'k') =>
    spectator.service.connect(key).subscribe((p) => emitted.push(p))

  const load = (value: unknown, key = 'k') =>
    loads[key].next(typeof value === 'string' ? value : JSON.stringify(value))

  it('emits saved preferences once, and not again after a save', () => {
    setup()
    connect()
    load({ version: 1, navExpanded: false, groups: { a: true } })
    spectator.service.saveNavExpanded(true)
    expect(emitted).toEqual([
      { version: 1, navExpanded: false, groups: { a: true } },
    ])
    expect(updates).toEqual([
      ['k', { version: 1, navExpanded: true, groups: { a: true } }],
    ])
  })

  it('merges choices made while loading and saves once when loaded', () => {
    setup()
    connect()
    spectator.service.saveGroupExpanded('a', false)
    expect(updates).toEqual([])

    load({ version: 1, navExpanded: true, groups: { a: true, b: true } })
    expect(emitted).toEqual([
      { version: 1, navExpanded: true, groups: { b: true } },
    ])
    expect(updates).toEqual([
      ['k', { version: 1, navExpanded: true, groups: { a: false, b: true } }],
    ])
  })

  it('does not restore the nav when it was changed while loading', () => {
    setup()
    connect()
    spectator.service.saveNavExpanded(true)
    load({ version: 1, navExpanded: false })
    expect(emitted[0].navExpanded).toBeUndefined()
    expect(updates[0][1].navExpanded).toBe(true)
  })

  it('keeps saved values it was not asked to change', () => {
    setup()
    connect()
    load({ version: 1, navExpanded: false, groups: { missing: true } })
    spectator.service.saveGroupExpanded('a', true)
    expect(updates).toEqual([
      [
        'k',
        { version: 1, navExpanded: false, groups: { missing: true, a: true } },
      ],
    ])
  })

  it('does not save after a failed load', () => {
    setup()
    const complete = jest.fn()
    spectator.service.connect('k').subscribe({ complete })
    spectator.service.saveNavExpanded(false)
    loads['k'].error(new Error('offline'))
    spectator.service.saveNavExpanded(true)
    expect(complete).toHaveBeenCalled()
    expect(updates).toEqual([])
  })

  it('starts again when connected with a new key', () => {
    setup()
    connect('k')
    loads['k'].error(new Error('offline'))
    connect('k2')
    load({ version: 1 }, 'k2')
    spectator.service.saveNavExpanded(false)
    expect(updates).toEqual([['k2', { version: 1, navExpanded: false }]])
  })

  it('does not save once disconnected', () => {
    setup()
    connect()
    load({ version: 1 })
    spectator.service.disconnect()
    spectator.service.saveNavExpanded(false)
    expect(updates).toEqual([])
  })

  it('does not throw when getting throws', () => {
    setup({
      get: () => {
        throw new Error('get')
      },
    })
    expect(() => connect()).not.toThrow()
  })

  it('does not throw when updating throws', () => {
    setup({
      get: () => of('{}'),
      update: () => {
        throw new Error('update')
      },
    })
    connect()
    expect(() => spectator.service.saveNavExpanded(false)).not.toThrow()
  })

  it.each(['not json', '{"version":99,"navExpanded":false}', '', '{}'])(
    'treats %p as empty and replaces it on the next save',
    (stored) => {
      setup()
      connect()
      load(stored)
      expect(emitted).toEqual([{ version: 1 }])
      spectator.service.saveGroupExpanded('a', true)
      expect(updates).toEqual([['k', { version: 1, groups: { a: true } }]])
    },
  )

  it.each([
    [{ version: 1, groups: null }, { version: 1 }],
    [{ version: 1, groups: ['a'] }, { version: 1 }],
    [{ version: 1, navExpanded: 'yes' }, { version: 1 }],
    [
      { version: 1, groups: { a: 'yes', b: true } },
      { version: 1, groups: { b: true } },
    ],
  ])('ignores the bad parts of %j', (stored, expected) => {
    setup()
    connect()
    load(stored)
    expect(emitted).toEqual([expected])
  })

  it('does nothing without an accessor', () => {
    emitted = []
    const complete = jest.fn()
    spectator = createService()
    spectator.service.connect('k').subscribe({
      next: (p) => emitted.push(p),
      complete,
    })
    spectator.service.saveNavExpanded(false)
    expect(emitted).toEqual([])
    expect(complete).toHaveBeenCalled()
  })
})
