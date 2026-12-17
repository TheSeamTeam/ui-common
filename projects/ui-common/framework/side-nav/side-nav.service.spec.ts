import { Component, NgZone } from '@angular/core'
import { Router } from '@angular/router'
import { RouterTestingModule } from '@angular/router/testing'

import { SpectatorService } from '@ngneat/spectator/jest'
import { createServiceFactory } from '@ngneat/spectator/jest'

import { isExpanded, isNavItemActive } from './side-nav-utils'
import {
  ISideNavItem,
  TheSeamSideNavGroupExpandedChange,
} from './side-nav.models'
import { TheSeamSideNavService } from './side-nav.service'

@Component({ template: `` })
class TestPlacholderComponent {}

describe('TheSeamSideNavService', () => {
  const createService = createServiceFactory({
    service: TheSeamSideNavService,
    imports: [
      RouterTestingModule.withRoutes([
        {
          path: '',
          component: TestPlacholderComponent,
        },
        {
          path: 'foo',
          component: TestPlacholderComponent,
          children: [
            {
              path: 'bar',
              component: TestPlacholderComponent,
            },
          ],
        },
        {
          path: 'baz',
          component: TestPlacholderComponent,
        },
      ]),
    ],
  })

  let spectator: SpectatorService<TheSeamSideNavService>
  let router: Router
  let zone: NgZone

  beforeEach(() => {
    spectator = createService()

    zone = spectator.inject(NgZone)
    router = spectator.inject(Router)

    zone.run(() => router.initialNavigation())
  })

  it('should be created', () => {
    const service = spectator.inject(TheSeamSideNavService)
    expect(service).toBeTruthy()
  })

  it('should be active at first level', async () => {
    await navigate(['/foo'])

    const activeItem: ISideNavItem = {
      label: '',
      itemType: 'link',
      link: '/foo',
    }

    const notActiveItem: ISideNavItem = {
      label: '',
      itemType: 'link',
      link: '/not',
    }

    const items: ISideNavItem[] = [activeItem, notActiveItem]
    spectator.service.updateItemsStates(items)
    expect(isNavItemActive(activeItem)).toBe(true)
    expect(isNavItemActive(notActiveItem)).toBe(false)
  })

  it('should be active at second level', async () => {
    await navigate(['/foo'])

    const activeItem: ISideNavItem = {
      label: '',
      itemType: 'link',
      link: '/foo',
    }

    const notActiveItem: ISideNavItem = {
      label: '',
      itemType: 'link',
      link: '/not',
    }

    const items: ISideNavItem[] = [
      {
        label: '',
        itemType: 'basic',
        children: [activeItem, notActiveItem],
      },
    ]
    spectator.service.updateItemsStates(items)
    expect(isNavItemActive(activeItem)).toBe(true)
    expect(isNavItemActive(notActiveItem)).toBe(false)
  })

  it('should update link items states when navigated', async () => {
    await navigate(['/foo'])

    const items: ISideNavItem[] = [
      {
        label: '',
        itemType: 'link',
        link: '/foo',
      },
      {
        label: '',
        itemType: 'basic',
        children: [
          {
            label: '',
            itemType: 'link',
            link: '/foo/bar',
          },
        ],
      },
      {
        label: '',
        itemType: 'link',
        link: '/not',
      },
    ]

    spectator.service.createItemsObservable(items).subscribe()

    expect(isNavItemActive(items[0])).toBe(true)
    expect(isNavItemActive((items[1] as any).children[0])).toBe(false)
    expect(isNavItemActive(items[2])).toBe(false)

    await navigate(['/foo/bar'])

    expect(isNavItemActive(items[0])).toBe(true)
    expect(isNavItemActive((items[1] as any).children[0])).toBe(true)
    expect(isNavItemActive(items[2])).toBe(false)

    await navigate(['/'])

    expect(isNavItemActive(items[0])).toBe(false)
    expect(isNavItemActive((items[1] as any).children[0])).toBe(false)
    expect(isNavItemActive(items[2])).toBe(false)
  })

  it('should be expanded with active child', async () => {
    const items: ISideNavItem[] = [
      {
        label: '',
        itemType: 'link',
        link: '',
      },
      {
        label: '',
        itemType: 'basic',
        children: [
          {
            label: '',
            itemType: 'link',
            link: '/foo',
          },
        ],
      },
      {
        label: '',
        itemType: 'link',
        link: '/not',
        children: [
          {
            label: '',
            itemType: 'link',
            link: '/bar',
          },
        ],
      },
      {
        label: '',
        itemType: 'basic',
        children: [
          {
            label: '',
            itemType: 'basic',
            children: [
              {
                label: '',
                itemType: 'link',
                link: '/foo',
              },
            ],
          },
        ],
      },
    ]

    spectator.service.createItemsObservable(items).subscribe()

    expect(isExpanded(items[0])).toBe(false)
    expect(isExpanded(items[1])).toBe(false)
    expect(isExpanded((items as any)[1].children[0])).toBe(false)
    expect(isExpanded(items[2])).toBe(false)
    expect(isExpanded((items as any)[2].children[0])).toBe(false)
    expect(isExpanded(items[3])).toBe(false)
    expect(isExpanded((items as any)[3].children[0])).toBe(false)
    expect(isExpanded((items as any)[3].children[0].children[0])).toBe(false)

    await navigate(['/foo'])

    expect(isExpanded(items[0])).toBe(false)
    expect(isExpanded(items[1])).toBe(true)
    expect(isExpanded((items as any)[1].children[0])).toBe(false)
    expect(isExpanded(items[2])).toBe(false)
    expect(isExpanded((items as any)[2].children[0])).toBe(false)
    expect(isExpanded(items[3])).toBe(true)
    expect(isExpanded((items as any)[3].children[0])).toBe(true)
    expect(isExpanded((items as any)[3].children[0].children[0])).toBe(false)
  })

  describe('group state', () => {
    let changes: TheSeamSideNavGroupExpandedChange[]
    let choices: TheSeamSideNavGroupExpandedChange[]

    const link = (url: string): ISideNavItem => ({
      itemType: 'link',
      label: url,
      link: url,
    })

    const group = (
      id: string | undefined,
      ...children: ISideNavItem[]
    ): ISideNavItem => ({ id, itemType: 'basic', label: 'G', children })

    const fooGroup = (id: string | undefined = 'g') =>
      group(id, link('/foo'), link('/foo/bar'))

    const expanded = (ref: string | ISideNavItem) =>
      spectator.service.isGroupExpanded(ref)

    function setItems(...items: ISideNavItem[]): ISideNavItem[] {
      spectator.service.createItemsObservable(items).subscribe()
      return items
    }

    beforeEach(() => {
      changes = []
      choices = []
      spectator.service.groupExpandedChange.subscribe((c) => changes.push(c))
      spectator.service.groupChosen.subscribe((c) => choices.push(c))
    })

    it('opens a group when the route enters it and closes it on leave', async () => {
      const [g] = setItems(fooGroup(), link('/baz'))
      expect(expanded('g')).toBe(false)

      await navigate(['/foo'])
      expect(expanded('g')).toBe(true)
      expect(isExpanded(g)).toBe(true)

      await navigate(['/baz'])
      expect(expanded('g')).toBe(false)
      expect(changes).toEqual([
        { item: g, expanded: true, source: 'route' },
        { item: g, expanded: false, source: 'route' },
      ])
      expect(choices).toEqual([])
    })

    it('keeps a user-opened group open after visiting a page in it and leaving', async () => {
      setItems(fooGroup(), link('/baz'))
      spectator.service.toggleGroup('g', 'user')
      await navigate(['/foo'])
      await navigate(['/baz'])
      expect(expanded('g')).toBe(true)
    })

    it('keeps a hand-closed active group closed while navigating inside it', async () => {
      setItems(fooGroup(), link('/baz'))
      await navigate(['/foo'])
      spectator.service.toggleGroup('g', 'user')
      await navigate(['/foo/bar'])
      expect(expanded('g')).toBe(false)
    })

    it('reopens a hand-closed group when re-entered from outside', async () => {
      setItems(fooGroup(), link('/baz'))
      await navigate(['/foo'])
      spectator.service.toggleGroup('g', 'user')
      await navigate(['/baz'])
      await navigate(['/foo'])
      expect(expanded('g')).toBe(true)
    })

    it('keeps a route-opened group open when the app also asks for it', async () => {
      const [g] = setItems(fooGroup(), link('/baz'))
      await navigate(['/foo'])
      changes.length = 0

      spectator.service.setGroupExpanded('g', true, 'app')
      expect(changes).toEqual([])
      expect(choices).toEqual([{ item: g, expanded: true, source: 'app' }])

      await navigate(['/baz'])
      expect(expanded('g')).toBe(true)
    })

    it('emits one change per group with its source', () => {
      const [g] = setItems(fooGroup())
      spectator.service.toggleGroup(g, 'user')
      expect(changes).toEqual([{ item: g, expanded: true, source: 'user' }])
    })

    it('does not emit for state worked out while setting items', async () => {
      await navigate(['/foo'])
      setItems(fooGroup())
      expect(expanded('g')).toBe(true)
      expect(changes).toEqual([])
    })

    it('changes only the given group', () => {
      setItems(group('p', group('n', link('/foo'))))
      spectator.service.setGroupExpanded('n', true, 'app')
      expect(expanded('n')).toBe(true)
      expect(expanded('p')).toBe(false)
    })

    it('keeps state by id when items are replaced by new objects', () => {
      setItems(fooGroup())
      spectator.service.toggleGroup('g', 'user')
      changes.length = 0
      const [g] = setItems(fooGroup())
      expect(expanded('g')).toBe(true)
      expect(isExpanded(g)).toBe(true)
      expect(changes).toEqual([])
    })

    it('keeps state by identity for items without an id', () => {
      const g = group(undefined, link('/foo'))
      setItems(g)
      spectator.service.toggleGroup(g, 'user')
      setItems(g, link('/baz'))
      expect(expanded(g)).toBe(true)
    })

    it('ignores __state left by another nav', () => {
      const g = fooGroup() as any
      g.__state = { active: false, expanded: true }
      setItems(g)
      expect(isExpanded(g)).toBe(false)
    })

    it('warns and uses the first item for duplicate ids', () => {
      const warn = jest.spyOn(console, 'warn').mockImplementation()
      const [a, b] = setItems(fooGroup(), fooGroup())
      expect(warn).toHaveBeenCalledTimes(1)
      spectator.service.setGroupExpanded('g', true, 'app')
      expect(isExpanded(a)).toBe(true)
      expect(isExpanded(b)).toBe(false)
      spectator.service.setGroupExpanded(b, true, 'app')
      spectator.service.setGroupExpanded('g', false, 'app')
      expect(isExpanded(a)).toBe(false)
      expect(isExpanded(b)).toBe(true)
      warn.mockRestore()
    })

    it('finds a group added to existing items by its id, and keeps it through navigation', async () => {
      const items = setItems(link('/baz'))
      items.push(fooGroup('late'))
      spectator.service.setGroupExpanded('late', true, 'app')
      expect(expanded('late')).toBe(true)

      const [p] = setItems(group('p', link('/baz')))
      ;(p as any).children.push(fooGroup('n'))
      await navigate(['/foo'])
      expect(expanded('n')).toBe(true)
      expect(expanded('p')).toBe(true)
    })

    it('warns about a duplicate id only once', async () => {
      const warn = jest.spyOn(console, 'warn').mockImplementation()
      setItems(fooGroup(), fooGroup())
      await navigate(['/foo'])
      await navigate(['/baz'])
      expect(warn).toHaveBeenCalledTimes(1)
      warn.mockRestore()
    })

    it('warns and does nothing for an unknown id or an item without children', () => {
      const warn = jest.spyOn(console, 'warn').mockImplementation()
      const [l] = setItems(link('/foo'))
      spectator.service.setGroupExpanded('nope', true, 'app')
      spectator.service.toggleGroup(l, 'app')
      expect(warn).toHaveBeenCalledTimes(2)
      expect(expanded('nope')).toBe(false)
      expect(expanded(l)).toBe(false)
      expect(choices).toEqual([])
      warn.mockRestore()
    })

    it('restores saved groups, including ids that arrive later', () => {
      setItems(fooGroup('a'))
      spectator.service.restoreGroups({ a: true, b: true })
      expect(expanded('a')).toBe(true)
      setItems(fooGroup('a'), fooGroup('b'))
      expect(expanded('b')).toBe(true)
    })

    it('opens a group restored as closed when it contains the active page', async () => {
      await navigate(['/foo'])
      spectator.service.restoreGroups({ g: false, late: false })
      setItems(fooGroup())
      expect(expanded('g')).toBe(true)
      spectator.service.restoreGroups({ g: false })
      expect(expanded('g')).toBe(true)
    })

    it('keeps a group restored as open when the route leaves it', async () => {
      setItems(fooGroup(), link('/baz'))
      await navigate(['/foo'])
      spectator.service.restoreGroups({ g: true })
      await navigate(['/baz'])
      expect(expanded('g')).toBe(true)
    })

    it('emits restored changes with source preferences', () => {
      const [g] = setItems(fooGroup())
      spectator.service.restoreGroups({ g: true })
      expect(changes).toEqual([
        { item: g, expanded: true, source: 'preferences' },
      ])
      expect(choices).toEqual([])
    })
  })

  //
  // Test Helpers
  //

  function navigate(commands: any[]): Promise<boolean> {
    return zone.run(() => router.navigate(commands))
  }
})
