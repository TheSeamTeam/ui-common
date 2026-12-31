import { Component, NgZone } from '@angular/core'
import { Router } from '@angular/router'
import { RouterTestingModule } from '@angular/router/testing'

import { SpectatorService } from '@ngneat/spectator/jest'
import { createServiceFactory } from '@ngneat/spectator/jest'

import {
  isHorizontalNavItemExpanded,
  isHorizontalNavItemActive,
} from './nav-utils'
import { INavItem } from './nav.models'
import { TheSeamNavService } from './nav.service'

@Component({ template: `` })
class TestPlacholderComponent {}

describe('TheSeamNavService', () => {
  const createService = createServiceFactory({
    service: TheSeamNavService,
    providers: [TheSeamNavService],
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
      ]),
    ],
  })

  let spectator: SpectatorService<TheSeamNavService>
  let router: Router
  let zone: NgZone

  beforeEach(() => {
    spectator = createService()

    zone = spectator.inject(NgZone)
    router = spectator.inject(Router)

    zone.run(() => router.initialNavigation())
  })

  it('should be created', () => {
    const service = spectator.inject(TheSeamNavService)
    expect(service).toBeTruthy()
  })

  it('should be active at first level', async () => {
    await navigate(['/foo'])

    const activeItem: INavItem = {
      label: '',
      itemType: 'link',
      link: '/foo',
    }

    const notActiveItem: INavItem = {
      label: '',
      itemType: 'link',
      link: '/not',
    }

    const items: INavItem[] = [activeItem, notActiveItem]
    spectator.service.updateItemsStates(items)
    expect(isHorizontalNavItemActive(activeItem)).toBe(true)
    expect(isHorizontalNavItemActive(notActiveItem)).toBe(false)
  })

  it('should be active at second level', async () => {
    await navigate(['/foo'])

    const activeItem: INavItem = {
      label: '',
      itemType: 'link',
      link: '/foo',
    }

    const notActiveItem: INavItem = {
      label: '',
      itemType: 'link',
      link: '/not',
    }

    const items: INavItem[] = [
      {
        label: '',
        itemType: 'basic',
        children: [activeItem, notActiveItem],
      },
    ]
    spectator.service.updateItemsStates(items)
    expect(isHorizontalNavItemActive(activeItem)).toBe(true)
    expect(isHorizontalNavItemActive(notActiveItem)).toBe(false)
  })

  it('should update link items states when navigated', async () => {
    await navigate(['/foo'])

    const items: INavItem[] = [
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

    expect(isHorizontalNavItemActive(items[0])).toBe(true)
    expect(isHorizontalNavItemActive((items[1] as any).children[0])).toBe(false)
    expect(isHorizontalNavItemActive(items[2])).toBe(false)

    await navigate(['/foo/bar'])

    expect(isHorizontalNavItemActive(items[0])).toBe(true)
    expect(isHorizontalNavItemActive((items[1] as any).children[0])).toBe(true)
    expect(isHorizontalNavItemActive(items[2])).toBe(false)

    await navigate(['/'])

    expect(isHorizontalNavItemActive(items[0])).toBe(false)
    expect(isHorizontalNavItemActive((items[1] as any).children[0])).toBe(false)
    expect(isHorizontalNavItemActive(items[2])).toBe(false)
  })

  it('should be expanded with active child', async () => {
    const items: INavItem[] = [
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

    expect(isHorizontalNavItemExpanded(items[0])).toBe(false)
    expect(isHorizontalNavItemExpanded(items[1])).toBe(false)
    expect(isHorizontalNavItemExpanded((items as any)[1].children[0])).toBe(
      false,
    )
    expect(isHorizontalNavItemExpanded(items[2])).toBe(false)
    expect(isHorizontalNavItemExpanded((items as any)[2].children[0])).toBe(
      false,
    )
    expect(isHorizontalNavItemExpanded(items[3])).toBe(false)
    expect(isHorizontalNavItemExpanded((items as any)[3].children[0])).toBe(
      false,
    )
    expect(
      isHorizontalNavItemExpanded((items as any)[3].children[0].children[0]),
    ).toBe(false)

    await navigate(['/foo'])

    expect(isHorizontalNavItemExpanded(items[0])).toBe(false)
    expect(isHorizontalNavItemExpanded(items[1])).toBe(true)
    expect(isHorizontalNavItemExpanded((items as any)[1].children[0])).toBe(
      false,
    )
    expect(isHorizontalNavItemExpanded(items[2])).toBe(false)
    expect(isHorizontalNavItemExpanded((items as any)[2].children[0])).toBe(
      false,
    )
    expect(isHorizontalNavItemExpanded(items[3])).toBe(true)
    expect(isHorizontalNavItemExpanded((items as any)[3].children[0])).toBe(
      true,
    )
    expect(
      isHorizontalNavItemExpanded((items as any)[3].children[0].children[0]),
    ).toBe(false)
  })

  //
  // Test Helpers
  //

  function navigate(commands: any[]): Promise<boolean> {
    return zone.run(() => router.navigate(commands))
  }
})
