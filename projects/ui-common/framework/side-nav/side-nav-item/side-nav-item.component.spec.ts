import { Component } from '@angular/core'
import { fakeAsync } from '@angular/core/testing'

import { createRoutingFactory, SpectatorRouting } from '@ngneat/spectator/jest'

import { faAlignLeft } from '@fortawesome/free-solid-svg-icons'

import { THESEAM_SIDE_NAV_ACCESSOR } from '../side-nav-tokens'
import { TheSeamSideNavModule } from '../side-nav.module'
import { ISideNavItem } from '../side-nav.models'
import { SideNavItemComponent } from './side-nav-item.component'

@Component({ template: `` })
class TestPlacholderComponent {}

describe('SideNavItemComponent', () => {
  let spectator: SpectatorRouting<SideNavItemComponent>
  const createComponent = createRoutingFactory({
    component: SideNavItemComponent,
    imports: [TheSeamSideNavModule],
    providers: [
      {
        provide: THESEAM_SIDE_NAV_ACCESSOR,
        useValue: { overlay: false, collapse: jest.fn() },
      },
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

  describe('Toggling children', () => {
    const item: ISideNavItem = {
      itemType: 'basic',
      label: 'Test',
      children: [{ itemType: 'link', label: 'Child', link: '/foo' }],
    }

    it('toggles local state when used without a nav item', () => {
      spectator = createComponent({
        props: { itemType: 'basic', label: 'Test', children: item.children },
      })
      spectator.component.toggleChildren()
      expect(spectator.component.expanded).toBe(true)
    })

    it('asks the nav to toggle when it has an item', () => {
      const userToggleGroup = jest.fn()
      spectator = createComponent({
        providers: [
          {
            provide: THESEAM_SIDE_NAV_ACCESSOR,
            useValue: { overlay: false, collapse: jest.fn(), userToggleGroup },
          },
        ],
        props: { item, itemType: 'basic', children: item.children },
      })
      spectator.component.toggleChildren()
      expect(userToggleGroup).toHaveBeenCalledWith(item)
      expect(spectator.component.expanded).toBe(false)
    })
  })

  describe('Basic', () => {
    describe('not compact', () => {
      it('should render with basic inputs', fakeAsync(() => {
        spectator = createComponent({
          props: {
            expanded: false,
            active: false,
            hierLevel: 0,
            compact: false,
            itemType: 'basic',
            icon: faAlignLeft,
            label: 'Test',
            // link: '/foo',
            // badgeText: 'bar',
            // badgeTheme: 'primary',
            // badgeSrContent: 'foo',
            // children: []
          },
        })

        expect(
          spectator.queryAll('[side-nav-item-label]:not(.sr-only)').length,
        ).toBe(1)
        expect(spectator.queryAll('.sr-only[side-nav-item-label]').length).toBe(
          0,
        )
      }))
    })

    describe('compact', () => {
      it('should render with basic inputs', fakeAsync(() => {
        spectator = createComponent({
          props: {
            expanded: false,
            active: false,
            hierLevel: 0,
            compact: true,
            itemType: 'basic',
            icon: faAlignLeft,
            label: 'Test',
            // link: '/foo',
            // badgeText: 'bar',
            // badgeTheme: 'primary',
            // badgeSrContent: 'foo',
            // children: []
          },
        })

        expect(
          spectator.queryAll('[side-nav-item-label]:not(.sr-only)').length,
        ).toBe(0)
        expect(spectator.queryAll('.sr-only[side-nav-item-label]').length).toBe(
          1,
        )
      }))
    })
  })
})
