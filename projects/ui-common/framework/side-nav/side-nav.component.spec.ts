import { ANIMATION_MODULE_TYPE, Component } from '@angular/core'
import { fakeAsync, TestBed } from '@angular/core/testing'
import { provideRouter } from '@angular/router'
import { BehaviorSubject, Observable, of, Subject } from 'rxjs'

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
import {
  SideNavConfig,
  THESEAM_SIDE_NAV_CONFIG,
  THESEAM_SIDE_NAV_PREFERENCES_ACCESSOR,
} from './side-nav-tokens'
import { TheSeamSideNavModule } from './side-nav.module'
import {
  ISideNavItem,
  TheSeamSideNavGroupExpandedChange,
} from './side-nav.models'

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

  describe('Groups', () => {
    const nestedItems = (): ISideNavItem[] => [
      {
        id: 'p',
        itemType: 'basic',
        label: 'Parent',
        children: [
          {
            id: 'n',
            itemType: 'basic',
            label: 'Nested',
            children: [{ itemType: 'link', label: 'Leaf', link: '/not' }],
          },
        ],
      },
    ]

    const toggle = (label: string) =>
      spectator
        .queryAll<HTMLButtonElement>('button[aria-expanded]')
        .find((b) => b.textContent?.includes(label)) as HTMLButtonElement

    function create(items: ISideNavItem[] | null) {
      spectator = createComponent({
        providers: [
          mockProvider(TheSeamLayoutService, { isMobile$: of(false) }),
        ],
        props: { items: items as any },
      })
    }

    it('updates a nested group changed from code while its parent is unchanged', () => {
      create(nestedItems())
      spectator.component.expandGroup('p')
      spectator.detectChanges()
      expect(toggle('Nested')).toHaveAttribute('aria-expanded', 'false')

      spectator.component.expandGroup('n')
      spectator.detectChanges()
      expect(toggle('Nested')).toHaveAttribute('aria-expanded', 'true')

      spectator.component.collapseGroup('n')
      spectator.detectChanges()
      expect(toggle('Nested')).toHaveAttribute('aria-expanded', 'false')
    })

    it('toggles a group on click and reports the user as the source', () => {
      create(nestedItems())
      const changes: TheSeamSideNavGroupExpandedChange[] = []
      spectator.component.groupExpandedChange.subscribe((c) => changes.push(c))

      spectator.click(toggle('Parent'))
      expect(toggle('Parent')).toHaveAttribute('aria-expanded', 'true')
      spectator.component.toggleGroup('p')

      expect(changes.map((c) => [c.expanded, c.source])).toEqual([
        [true, 'user'],
        [false, 'app'],
      ])
    })

    it('toggles a group whose children were added to an existing item', () => {
      const lazy: ISideNavItem = {
        id: 'lazy',
        itemType: 'basic',
        label: 'Lazy',
      }
      create([lazy, ...nestedItems()])

      lazy.children = [{ itemType: 'link', label: 'Late', link: '/not' }]
      spectator.component.toggleGroup('p')
      spectator.detectChanges()

      spectator.click(toggle('Lazy'))
      expect(toggle('Lazy')).toHaveAttribute('aria-expanded', 'true')
      expect(spectator.component.isGroupExpanded('lazy')).toBe(true)
    })

    it('does not warn when clicking an item without children', () => {
      const warn = jest.spyOn(console, 'warn').mockImplementation()
      create([{ itemType: 'basic', label: 'Plain' }])
      spectator.click(toggle('Plain'))
      expect(warn).not.toHaveBeenCalled()
      warn.mockRestore()
    })

    it('accepts null items, then items, then replaced items', () => {
      create(null)
      expect(spectator.queryAll('seam-side-nav-item').length).toBe(0)

      spectator.setInput('items', nestedItems())
      spectator.component.expandGroup('p')
      spectator.setInput('items', nestedItems())

      expect(spectator.component.isGroupExpanded('p')).toBe(true)
      expect(toggle('Parent')).toHaveAttribute('aria-expanded', 'true')
    })
  })

  describe('Display', () => {
    let isMobile: BehaviorSubject<boolean>

    function create(
      mobile: boolean,
      props: Partial<SideNavComponent> = {},
      providers: any[] = [],
    ) {
      isMobile = new BehaviorSubject(mobile)
      spectator = createComponent({
        providers: [
          mockProvider(TheSeamLayoutService, { isMobile$: isMobile }),
          ...providers,
        ],
        props,
      })
    }

    const wrapper = () =>
      spectator.query('.side-nav-inner-wrapper') as HTMLElement

    const hostVar = (name: string) =>
      (spectator.element as HTMLElement).style.getPropertyValue(name)

    const nextFrames = () =>
      new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      )

    it('exposes default widths', () => {
      create(false)
      expect(hostVar('--seam-side-nav-width')).toBe('260px')
      expect(hostVar('--seam-side-nav-collapsed-width')).toBe('50px')
    })

    it('exposes custom widths', () => {
      create(false, { navWidth: 320, navCollapsedWidth: '4rem' })
      expect(hostVar('--seam-side-nav-width')).toBe('320px')
      expect(hostVar('--seam-side-nav-collapsed-width')).toBe('4rem')
    })

    it('sets the state classes', () => {
      create(false)
      expect(wrapper()).toHaveClass('side-nav--expanded')
      expect(wrapper()).not.toHaveClass('side-nav--overlay')

      spectator.component.collapse()
      spectator.detectChanges()
      expect(wrapper()).toHaveClass('side-nav--collapsed')
      expect(wrapper()).not.toHaveClass('side-nav--expanded')

      isMobile.next(true)
      spectator.detectChanges()
      expect(wrapper()).toHaveClass('side-nav--collapsed')
      expect(wrapper()).toHaveClass('side-nav--overlay')
    })

    it('only sizes the overlay with the expand inputs', () => {
      create(true, { expandWidth: '80vw', expandHeight: '90%' })
      expect(wrapper().style.width).toBe('80vw')
      expect(wrapper().style.height).toBe('90%')
      expect(wrapper().style.transform).toBe('translateX(-100%)')

      isMobile.next(false)
      spectator.detectChanges()
      expect(wrapper().style.width).toBe('')
      expect(wrapper().style.height).toBe('')
      expect(wrapper().style.transform).toBe('')
    })

    it('hides the backdrop unless the overlay is expanded', () => {
      create(true)
      const backdrop = () => spectator.query('.side-nav-backdrop')
      expect(backdrop()).toHaveClass('side-nav-backdrop-hidden')
      spectator.component.expand()
      spectator.detectChanges()
      expect(backdrop()).not.toHaveClass('side-nav-backdrop-hidden')
    })

    it('skips transitions only while crossing the breakpoint', async () => {
      // Spectator disables animations by default.
      create(false, {}, [
        { provide: ANIMATION_MODULE_TYPE, useValue: 'BrowserAnimations' },
      ])
      expect(spectator.element).not.toHaveClass('side-nav--no-transition')

      isMobile.next(true)
      spectator.detectChanges()
      expect(spectator.element).toHaveClass('side-nav--no-transition')

      await nextFrames()
      spectator.detectChanges()
      expect(spectator.element).not.toHaveClass('side-nav--no-transition')

      spectator.component.expand()
      spectator.detectChanges()
      expect(spectator.element).not.toHaveClass('side-nav--no-transition')
    })

    it('never transitions when animations are disabled', async () => {
      create(false, {}, [
        { provide: ANIMATION_MODULE_TYPE, useValue: 'NoopAnimations' },
      ])
      expect(spectator.element).toHaveClass('side-nav--no-transition')
      await nextFrames()
      spectator.detectChanges()
      expect(spectator.element).toHaveClass('side-nav--no-transition')
    })

    it('marks closed groups as collapsed', () => {
      create(false, {
        items: [
          {
            id: 'g',
            itemType: 'basic',
            label: 'G',
            children: [{ itemType: 'link', label: 'Child', link: '/not' }],
          },
        ],
      })
      const group = () => spectator.query('.side-nav--group--level-1')
      expect(group()).toHaveClass('side-nav--group-collapsed')
      spectator.component.expandGroup('g')
      spectator.detectChanges()
      expect(group()).not.toHaveClass('side-nav--group-collapsed')
    })
  })

  describe('Persistence', () => {
    let isMobile: BehaviorSubject<boolean>
    let stored: string
    let get: jest.Mock<Observable<string>>

    const saved = () => JSON.parse(stored)

    const items = (): ISideNavItem[] => [
      {
        id: 'g',
        itemType: 'basic',
        label: 'G',
        children: [{ itemType: 'link', label: 'Child', link: '/foo' }],
      },
      {
        id: 'h',
        itemType: 'basic',
        label: 'H',
        children: [{ itemType: 'link', label: 'Child', link: '/not' }],
      },
      {
        itemType: 'basic',
        label: 'No id',
        children: [{ itemType: 'link', label: 'Child', link: '/not' }],
      },
    ]

    function create(
      value: unknown,
      options: {
        mobile?: boolean
        props?: Partial<SideNavComponent>
        config?: SideNavConfig
        load?: Observable<string>
      } = {},
    ) {
      isMobile = new BehaviorSubject(options.mobile ?? false)
      stored = JSON.stringify(value)
      get = jest.fn(() => options.load ?? of(stored))
      spectator = createComponent({
        providers: [
          mockProvider(TheSeamLayoutService, { isMobile$: isMobile }),
          { provide: ANIMATION_MODULE_TYPE, useValue: 'BrowserAnimations' },
          {
            provide: THESEAM_SIDE_NAV_CONFIG,
            useValue: options.config ?? null,
          },
          {
            provide: THESEAM_SIDE_NAV_PREFERENCES_ACCESSOR,
            useValue: {
              get,
              update: (_: string, v: string) => of((stored = v)),
              delete: () => of(true),
            },
          },
        ],
        props: { items: items(), preferencesKey: 'k', ...options.props },
      })
    }

    it('restores the nav and groups', () => {
      create(
        { version: 1, navExpanded: false, groups: { g: true } },
        { props: { expanded: true } },
      )
      expect(get).toHaveBeenCalledWith('k')
      expect(spectator.component.expanded).toBe(false)
      expect(spectator.component.isGroupExpanded('g')).toBe(true)
      expect(spectator.component.isGroupExpanded('h')).toBe(false)
    })

    it('restores after a late load without animating', async () => {
      const load = new Subject<string>()
      create({}, { load })
      const changes: TheSeamSideNavGroupExpandedChange[] = []
      spectator.component.groupExpandedChange.subscribe((c) => changes.push(c))
      expect(spectator.element).not.toHaveClass('side-nav--no-transition')

      load.next('{"version":1,"navExpanded":false,"groups":{"g":true}}')
      spectator.detectChanges()
      expect(spectator.component.expanded).toBe(false)
      expect(spectator.component.isGroupExpanded('g')).toBe(true)
      expect(spectator.element).toHaveClass('side-nav--no-transition')

      await Promise.resolve()
      expect(changes.map((c) => c.source)).toEqual(['preferences'])
    })

    it('saves user and app choices', () => {
      create({ version: 1 })
      spectator.component.toggle()
      spectator.component.expandGroup('g')
      spectator.click(
        spectator
          .queryAll('button[aria-expanded]')
          .find((b) => b.textContent?.includes('H')) as HTMLElement,
      )
      expect(saved()).toEqual({
        version: 1,
        navExpanded: false,
        groups: { g: true, h: true },
      })
    })

    it('does not save the expanded input, route changes or groups without an id', async () => {
      create({ version: 1 })
      spectator.setInput('expanded', false)
      spectator.component.expandGroup(spectator.component.items[2])
      await spectator.router.navigateByUrl('/foo')
      expect(spectator.component.isGroupExpanded('g')).toBe(true)
      expect(saved()).toEqual({ version: 1 })
    })

    it('does not save a group whose id belongs to an earlier item', () => {
      jest.spyOn(console, 'warn').mockImplementation()
      const [first] = items()
      const [second] = items()
      create({ version: 1 }, { props: { items: [first, second] } })
      spectator.component.expandGroup(second)
      expect(saved()).toEqual({ version: 1 })
      jest.restoreAllMocks()
    })

    it('does not save nav expansion on mobile, but saves groups', () => {
      create({ version: 1 }, { mobile: true })
      spectator.component.toggle()
      spectator.component.expandGroup('g')
      expect(saved()).toEqual({ version: 1, groups: { g: true } })
    })

    it('applies saved nav expansion when returning from mobile', () => {
      create(
        { version: 1, navExpanded: false },
        { mobile: true, props: { expanded: true } },
      )
      expect(spectator.component.expanded).toBe(false)
      isMobile.next(false)
      expect(spectator.component.expanded).toBe(false)
    })

    it("reads and writes only the nav with persistState 'nav'", () => {
      create(
        { version: 1, navExpanded: false, groups: { g: true } },
        { props: { persistState: 'nav' } },
      )
      expect(spectator.component.expanded).toBe(false)
      expect(spectator.component.isGroupExpanded('g')).toBe(false)

      spectator.component.expandGroup('h')
      spectator.component.toggle()
      expect(saved()).toEqual({
        version: 1,
        navExpanded: true,
        groups: { g: true },
      })
    })

    it("reads and writes only groups with persistState 'groups'", () => {
      create(
        { version: 1, navExpanded: false, groups: { g: true } },
        { props: { persistState: 'groups' } },
      )
      expect(spectator.component.expanded).toBe(true)
      expect(spectator.component.isGroupExpanded('g')).toBe(true)

      spectator.component.toggle()
      spectator.component.toggle()
      spectator.component.expandGroup('h')
      expect(saved()).toEqual({
        version: 1,
        navExpanded: false,
        groups: { g: true, h: true },
      })
    })

    it('uses persistState from the config', () => {
      create(
        { version: 1, navExpanded: false, groups: { g: true } },
        { config: { activeNavigatable: false, persistState: 'groups' } },
      )
      expect(spectator.component.expanded).toBe(true)
      expect(spectator.component.isGroupExpanded('g')).toBe(true)
    })

    it('uses the persistState input over the config', () => {
      create(
        { version: 1, navExpanded: false, groups: { g: true } },
        {
          config: { activeNavigatable: false, persistState: 'groups' },
          props: { persistState: 'nav' },
        },
      )
      expect(spectator.component.expanded).toBe(false)
      expect(spectator.component.isGroupExpanded('g')).toBe(false)
    })

    it('loads again when the key changes, and stops when it is removed', () => {
      create({ version: 1 })
      stored = '{"version":1,"groups":{"h":true}}'
      spectator.setInput('preferencesKey', 'k2')
      expect(get).toHaveBeenLastCalledWith('k2')
      expect(spectator.component.isGroupExpanded('h')).toBe(true)

      spectator.setInput('preferencesKey', null)
      spectator.component.toggle()
      expect(saved()).toEqual({ version: 1, groups: { h: true } })
    })

    it('does nothing without a preferencesKey', () => {
      create({ version: 1 }, { props: { preferencesKey: undefined } })
      spectator.component.toggle()
      expect(get).not.toHaveBeenCalled()
      expect(saved()).toEqual({ version: 1 })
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

@Component({
  template: `
    <seam-side-nav
      preferencesKey="k"
      [expanded]="open"
      (toggleExpand)="open = $event"
      (groupExpandedChange)="lastGroup = $event.item"
      [items]="items"
    ></seam-side-nav>
    {{ open }} {{ lastGroup?.id }}
  `,
  imports: [SideNavComponent],
})
class PersistedHostComponent {
  open = true
  lastGroup: any
  items: ISideNavItem[] = [
    {
      id: 'g',
      itemType: 'basic',
      label: 'G',
      children: [{ itemType: 'link', label: 'Child', link: '/not' }],
    },
  ]
}

describe('SideNavComponent restoring state bound by its parent', () => {
  it('does not change the parent during its change detection', async () => {
    TestBed.configureTestingModule({
      imports: [PersistedHostComponent],
      providers: [
        provideRouter([]),
        mockProvider(TheSeamLayoutService, { isMobile$: of(false) }),
        {
          provide: THESEAM_SIDE_NAV_PREFERENCES_ACCESSOR,
          useValue: {
            get: () =>
              of('{"version":1,"navExpanded":false,"groups":{"g":true}}'),
            update: (_: string, v: string) => of(v),
            delete: () => of(true),
          },
        },
      ],
    })
    const fixture = TestBed.createComponent(PersistedHostComponent)
    expect(() => fixture.detectChanges()).not.toThrow()

    await fixture.whenStable()
    fixture.detectChanges()
    expect(fixture.componentInstance.open).toBe(false)
    expect(
      fixture.nativeElement.querySelector('.side-nav--collapsed'),
    ).not.toBeNull()
  })
})
