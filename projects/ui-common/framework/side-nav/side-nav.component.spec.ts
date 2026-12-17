import { Component } from '@angular/core'
import { fakeAsync } from '@angular/core/testing'
import { BehaviorSubject, of } from 'rxjs'

import {
  createRoutingFactory,
  mockProvider,
  SpectatorRouting,
} from '@ngneat/spectator/jest'

import { TheSeamLayoutService } from '@theseam/ui-common/layout'

import {
  TheSeamBaseLayoutNav,
  TheSeamBaseLayoutRef,
  THESEAM_BASE_LAYOUT_REF,
} from './../base-layout/index'
import { SideNavComponent } from './side-nav.component'
import { TheSeamSideNavModule } from './side-nav.module'

@Component({ template: `` })
class TestPlacholderComponent {}

class MockITheSeamBaseLayoutRef implements Partial<TheSeamBaseLayoutRef> {
  registerNav(nav: TheSeamBaseLayoutNav): void {}
  unregisterNav(nav: TheSeamBaseLayoutNav): void {}
}

describe('SideNavComponent', () => {
  let spectator: SpectatorRouting<SideNavComponent>
  const createComponent = createRoutingFactory({
    component: SideNavComponent,
    imports: [TheSeamSideNavModule],
    providers: [
      { provide: THESEAM_BASE_LAYOUT_REF, useClass: MockITheSeamBaseLayoutRef },
    ],
    stubsEnabled: false,
    routes: [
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
    ],
  })

  describe('Desktop and Mobile', () => {
    beforeEach(
      () =>
        (spectator = createComponent({
          providers: [
            mockProvider(TheSeamLayoutService, {
              isMobile$: of(false),
            }),
          ],
          props: {
            items: [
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
                  {
                    label: '',
                    itemType: 'basic',
                    children: [
                      {
                        label: '',
                        itemType: 'link',
                        link: '/foo/bar/foo',
                      },
                    ],
                  },
                ],
              },
              {
                label: '',
                itemType: 'link',
                link: '/not',
              },
            ],
          },
        })),
    )

    it('should render items', fakeAsync(() => {
      expect(spectator.queryAll('seam-side-nav-item').length).toBe(6)
      expect(
        spectator.queryAll('seam-side-nav-item[data-hier-level="0"]').length,
      ).toBe(3)
      expect(
        spectator.queryAll('seam-side-nav-item[data-hier-level="1"]').length,
      ).toBe(2)
      expect(
        spectator.queryAll('seam-side-nav-item[data-hier-level="2"]').length,
      ).toBe(1)
    }))
  })

  describe('Desktop', () => {
    beforeEach(
      () =>
        (spectator = createComponent({
          providers: [
            mockProvider(TheSeamLayoutService, {
              isMobile$: of(false),
            }),
          ],
        })),
    )

    it('should be expanded initially', () => {
      expect(spectator.component.expanded).toBe(true)
    })
  })

  describe('Expansion', () => {
    let isMobile: BehaviorSubject<boolean>

    function create(mobile: boolean, expanded?: boolean) {
      isMobile = new BehaviorSubject(mobile)
      spectator = createComponent({
        providers: [
          mockProvider(TheSeamLayoutService, { isMobile$: isMobile }),
        ],
        props: expanded === undefined ? {} : { expanded },
      })
    }

    it('respects expanded=false on desktop load', () => {
      create(false, false)
      expect(spectator.component.expanded).toBe(false)
    })

    it('starts collapsed on mobile even when expanded', () => {
      create(true, true)
      expect(spectator.component.expanded).toBe(false)
    })

    it('restores a collapsed desktop nav after mobile', () => {
      create(false)
      spectator.component.collapse()
      isMobile.next(true)
      isMobile.next(false)
      expect(spectator.component.expanded).toBe(false)
    })

    it('restores an expanded desktop nav after mobile', () => {
      create(false)
      isMobile.next(true)
      expect(spectator.component.expanded).toBe(false)
      isMobile.next(false)
      expect(spectator.component.expanded).toBe(true)
    })

    it('keeps the desktop value when expanded on mobile', () => {
      create(false)
      spectator.component.collapse()
      isMobile.next(true)
      spectator.component.expand()
      expect(spectator.component.expanded).toBe(true)
      isMobile.next(false)
      expect(spectator.component.expanded).toBe(false)
    })

    it('restores the expanded input when the first load was on mobile', () => {
      create(true, true)
      isMobile.next(false)
      expect(spectator.component.expanded).toBe(true)
    })

    it('emits toggleExpand once per breakpoint change', () => {
      create(false)
      const emitted: boolean[] = []
      spectator.component.toggleExpand.subscribe((v) => emitted.push(v))
      isMobile.next(true)
      expect(emitted).toEqual([false])
    })
  })

  describe('Items', () => {
    it('passes activeNavigatable to top-level items', () => {
      spectator = createComponent({
        providers: [
          mockProvider(TheSeamLayoutService, { isMobile$: of(false) }),
        ],
        props: {
          items: [
            {
              itemType: 'link',
              label: 'A',
              link: '/foo',
              activeNavigatable: true,
            },
            { itemType: 'link', label: 'B', link: '/not' },
          ],
        },
      })

      const items = spectator.queryAll('seam-side-nav-item')
      expect(items[0]).toHaveClass('active-clickable')
      expect(items[1]).not.toHaveClass('active-clickable')
    })
  })

  describe('Mobile', () => {
    beforeEach(
      () =>
        (spectator = createComponent({
          providers: [
            mockProvider(TheSeamLayoutService, {
              isMobile$: of(true),
            }),
          ],
        })),
    )

    it('should be collapsed initially', () => {
      expect(spectator.component.expanded).toBe(false)
    })
  })
})
