import {
  applicationConfig,
  Meta,
  moduleMetadata,
  StoryObj,
} from '@storybook/angular'

import { Component } from '@angular/core'
import { provideAnimations } from '@angular/platform-browser/animations'
import { provideRouter, Router, RouterModule } from '@angular/router'
import { provideLocationMocks } from '@angular/common/testing'

import { faBuilding, faCompass } from '@fortawesome/free-regular-svg-icons'
import { faSignature } from '@fortawesome/free-solid-svg-icons'
import { provideStoryInitialUrl } from '@marklb/storybook-angular-initial-url'
import { of } from 'rxjs'
import { expect, waitFor, within } from 'storybook/test'

import type { TheSeamPreferencesAccessor } from '@theseam/ui-common/services'

import { SideNavComponent } from './side-nav.component'
import { ISideNavItem } from './side-nav.models'
import { TheSeamSideNavModule } from './side-nav.module'
import { recordRootIconPositions } from './side-nav-story-helpers'
import { THESEAM_SIDE_NAV_PREFERENCES_ACCESSOR } from './side-nav-tokens'

const localStorageAccessor: TheSeamPreferencesAccessor = {
  get: (name) => of(localStorage.getItem(name) ?? ''),
  update: (name, value) => {
    localStorage.setItem(name, value)
    return of(value)
  },
  delete: (name) => {
    localStorage.removeItem(name)
    return of(true)
  },
}

@Component({ template: `Url: {{ router.url }}` })
class StoryRoutePlacholderComponent {
  constructor(public router: Router) {}
}

function getNavElement(canvasElement: HTMLElement): HTMLElement {
  return canvasElement.querySelector('.side-nav-inner-wrapper') as HTMLElement
}

function clickNavToggle(canvasElement: HTMLElement): void {
  canvasElement.querySelector<HTMLElement>('.side-nav-toggle--btn')?.click()
}

/** The toggle of the group with the given label. */
function getGroupToggle(canvasElement: HTMLElement, label: string) {
  const groupToggle = Array.from(
    canvasElement.querySelectorAll<HTMLElement>(
      'seam-side-nav-item button[aria-expanded]',
    ),
  ).find((button) => button.textContent?.includes(label))
  if (!groupToggle) {
    throw Error(`Group '${label}' not found.`)
  }
  return groupToggle
}

/** Collapses and expands the side nav, expecting root icons to stay in place. */
async function expectRootIconsNotToMove(
  canvasElement: HTMLElement,
  expectedX: number,
) {
  for (const state of ['collapsed', 'expanded']) {
    const icons = await recordRootIconPositions(canvasElement, () =>
      clickNavToggle(canvasElement),
    )
    await expect(
      getNavElement(canvasElement).classList.contains(`side-nav--${state}`),
    ).toBe(true)
    await expect(icons.length).toBeGreaterThan(0)
    await expect(Math.abs(icons[0][0].x - expectedX)).toBeLessThan(0.5)

    const maxShift = Math.max(
      ...icons.flatMap((positions) =>
        positions.map(({ x, y }) =>
          Math.max(Math.abs(x - positions[0].x), Math.abs(y - positions[0].y)),
        ),
      ),
    )
    await expect(maxShift).toBeLessThan(0.5)
  }
}

const meta: Meta<SideNavComponent> = {
  title: 'Framework/SideNav',
  component: SideNavComponent,
  decorators: [
    applicationConfig({
      providers: [
        provideAnimations(),
        provideLocationMocks(),
        provideRouter([
          { path: 'example1', component: StoryRoutePlacholderComponent },
          {
            path: 'example2',
            component: StoryRoutePlacholderComponent,
            children: [
              { path: 'example1.1', component: StoryRoutePlacholderComponent },
              { path: 'example1.2', component: StoryRoutePlacholderComponent },
              { path: 'example1.3', component: StoryRoutePlacholderComponent },
              { path: 'example1.4', component: StoryRoutePlacholderComponent },
            ],
          },
          {
            path: 'example3',
            component: StoryRoutePlacholderComponent,
            children: [
              { path: 'example1.1', component: StoryRoutePlacholderComponent },
              { path: 'example1.2', component: StoryRoutePlacholderComponent },
              { path: 'example1.3', component: StoryRoutePlacholderComponent },
              { path: 'example1.4', component: StoryRoutePlacholderComponent },
              {
                path: 'ex2',
                component: StoryRoutePlacholderComponent,
                children: [
                  {
                    path: 'example1.1',
                    component: StoryRoutePlacholderComponent,
                  },
                  {
                    path: 'example1.2',
                    component: StoryRoutePlacholderComponent,
                  },
                  {
                    path: 'example1.3',
                    component: StoryRoutePlacholderComponent,
                  },
                  {
                    path: 'example1.4',
                    component: StoryRoutePlacholderComponent,
                  },
                ],
              },
            ],
          },
          { path: 'example4', component: StoryRoutePlacholderComponent },
          { path: 'example5', component: StoryRoutePlacholderComponent },
        ]),
      ],
    }),
    moduleMetadata({
      imports: [RouterModule, TheSeamSideNavModule],
    }),
  ],
  parameters: {
    layout: 'fullscreen',
  },
}

export default meta
type Story = StoryObj<SideNavComponent>

export const Basic: Story = {
  render: (args) => ({
    applicationConfig: {
      providers: [provideStoryInitialUrl('/example3/ex2/example1.3')],
    },
    props: {
      items: [
        {
          itemType: 'link',
          label: 'Example 1',
          icon: faSignature,
          link: 'example1',
        },
        {
          itemType: 'link',
          label: 'Example 2',
          icon: faBuilding,
          link: 'example2',
          badge: {
            text: '5',
            theme: 'primary',
            // tooltip: 'ExampleToolTip'
            tooltip: {
              tooltip: 'Example Tooltip rergerge',
              container: 'body',
            },
          },
          children: [
            {
              itemType: 'link',
              label: 'Example 1.1',
              icon: faSignature,
              link: 'example2/example1.1',
            },
            {
              itemType: 'link',
              label: 'Example 1.2',
              icon: faBuilding,
              link: 'example2/example1.2',
            },
            {
              itemType: 'link',
              label: 'Example 1.3',
              link: 'example2/example1.3',
            },
            {
              itemType: 'link',
              label: 'Example 1.4',
              // link: 'example2/example1.4'
            },
          ],
        },
        {
          itemType: 'basic',
          label: 'Example 3',
          icon: faCompass,
          badge: {
            text: '5',
          },
          children: [
            {
              itemType: 'link',
              label: 'Example 1.1',
              icon: faSignature,
              link: 'example3/example1.1',
            },
            {
              itemType: 'link',
              label: 'Example 1.2',
              icon: faBuilding,
              link: 'example3/example1.2',
            },
            {
              itemType: 'link',
              label: 'Example 1.3',
              link: 'example3/example1.3',
            },
            {
              itemType: 'link',
              label: 'Example 1.4',
              // link: 'example3/example1.4'
            },
            {
              itemType: 'basic',
              label: 'Example 3.2',
              icon: faCompass,
              children: [
                {
                  itemType: 'link',
                  label: 'Example 1.1',
                  icon: faSignature,
                  link: 'example3/ex2/example1.1',
                },
                {
                  itemType: 'link',
                  label: 'Example 1.2',
                  icon: faBuilding,
                  link: 'example3/ex2/example1.2',
                },
                {
                  itemType: 'link',
                  label: 'Example 1.3',
                  link: 'example3/ex2/example1.3',
                },
                {
                  itemType: 'link',
                  label: 'Example 1.4',
                  // link: 'example3/ex2/example1.4'
                },
                {
                  itemType: 'link',
                  label: 'Example 1.3',
                  link: 'example3/ex2/example1.3',
                },
              ],
            },
            {
              itemType: 'link',
              label: 'Example 1.3',
              link: 'example3/example1.3',
            },
          ],
        },
        { itemType: 'divider' },
        {
          itemType: 'title',
          label: 'Extra',
        },
        {
          itemType: 'link',
          label: 'Example 4',
          icon: faSignature,
          link: 'example4',
        },
        {
          itemType: 'link',
          label: 'Example 5',
          icon: faBuilding,
          // link: 'example5'
        },
      ],
    },
    template: `
      <div class="d-flex flex-row vh-100">
        <div style="width: 260px;" class="h-100">
          <seam-side-nav [items]="items" [menuItemTooltipConfig]="{ behavior: 'collapseOnly', class: 'bg-danger' }"></seam-side-nav>
        </div>

        <div class="p-4">
          <router-outlet></router-outlet>
        </div>
      </div>
    `,
  }),
  play: async ({ canvasElement }) => {
    await expectRootIconsNotToMove(canvasElement, 12)
  },
}

export const Collapsed: Story = {
  render: (args) => ({
    applicationConfig: {
      providers: [provideStoryInitialUrl('/example2')],
    },
    props: {
      items: [
        {
          itemType: 'link',
          label: 'Example 1',
          icon: faSignature,
          link: 'example1',
          badge: {
            text: '5',
            theme: 'info',
            // tooltip: 'ExampleToolTip'
            tooltip: {
              tooltip: 'Example Tooltip rergerge',
              container: 'body',
            },
          },
        },
        {
          itemType: 'link',
          label: 'Example 2',
          icon: faBuilding,
          link: 'example2',
          badge: {
            text: '5',
            theme: 'warning',
            // tooltip: 'ExampleToolTip'
            tooltip: {
              tooltip: 'Example Tooltip rergerge',
              container: 'body',
            },
          },
          children: [
            {
              itemType: 'link',
              label: 'Example 1.1',
              icon: faSignature,
              link: 'example2/example1.1',
            },
            {
              itemType: 'link',
              label: 'Example 1.2',
              icon: faBuilding,
              link: 'example2/example1.2',
            },
            {
              itemType: 'link',
              label: 'Example 1.3',
              link: 'example2/example1.3',
              badge: {
                text: '5',
                theme: 'info',
                // tooltip: 'ExampleToolTip'
                tooltip: {
                  tooltip: 'Example Tooltip rergerge',
                  container: 'body',
                },
              },
            },
            {
              itemType: 'link',
              label: 'Example 1.4',
              // link: 'example2/example1.4'
            },
          ],
        },
        {
          itemType: 'basic',
          label: 'Example 3',
          icon: faCompass,
          badge: {
            text: '5',
          },
          children: [
            {
              itemType: 'link',
              label: 'Example 1.1',
              icon: faSignature,
              link: 'example3/example1.1',
            },
            {
              itemType: 'link',
              label: 'Example 1.2',
              icon: faBuilding,
              link: 'example3/example1.2',
            },
            {
              itemType: 'link',
              label: 'Example 1.3',
              link: 'example3/example1.3',
            },
            {
              itemType: 'link',
              label: 'Example 1.4',
              // link: 'example3/example1.4'
            },
            {
              itemType: 'basic',
              label: 'Example 3.2',
              icon: faCompass,
              children: [
                {
                  itemType: 'link',
                  label: 'Example 1.1',
                  icon: faSignature,
                  link: 'example3/ex2/example1.1',
                },
                {
                  itemType: 'link',
                  label: 'Example 1.2',
                  icon: faBuilding,
                  link: 'example3/ex2/example1.2',
                },
                {
                  itemType: 'link',
                  label: 'Example 1.3',
                  link: 'example3/ex2/example1.3',
                },
                {
                  itemType: 'link',
                  label: 'Example 1.4',
                  // link: 'example3/ex2/example1.4'
                },
                {
                  itemType: 'link',
                  label: 'Example 1.3',
                  link: 'example3/ex2/example1.3',
                },
              ],
            },
            {
              itemType: 'link',
              label: 'Example 1.3',
              link: 'example3/example1.3',
            },
          ],
        },
        { itemType: 'divider' },
        {
          itemType: 'title',
          label: 'Extra',
        },
        {
          itemType: 'link',
          label: 'Example 4',
          icon: faSignature,
          link: 'example4',
        },
        {
          itemType: 'link',
          label: 'Example 5',
          icon: faBuilding,
          // link: 'example5'
        },
      ],
    },
    template: `
      <div class="d-flex flex-row vh-100">
        <div class="h-100">
          <seam-side-nav [items]="items" [expanded]="false"></seam-side-nav>
        </div>

        <div class="p-4">
          <router-outlet></router-outlet>
        </div>
      </div>
    `,
  }),
}

const GROUP_ITEMS: ISideNavItem[] = [
  {
    itemType: 'link',
    label: 'Home',
    icon: faBuilding,
    link: 'example1',
  },
  {
    id: 'reports',
    itemType: 'basic',
    label: 'Reports',
    icon: faSignature,
    children: [
      { itemType: 'link', label: 'Daily', link: 'example2/example1.1' },
      { itemType: 'link', label: 'Weekly', link: 'example2/example1.2' },
    ],
  },
  {
    id: 'settings',
    itemType: 'basic',
    label: 'Settings',
    icon: faCompass,
    children: [
      { itemType: 'link', label: 'Profile', link: 'example3/example1.1' },
    ],
  },
]

/**
 * Item groups can be controlled with `expandGroup`, `collapseGroup` and
 * `toggleGroup`, using an item or its `id`. `groupExpandedChange` emits when a
 * group changes, with what caused it.
 */
export const ControlGroups: Story = {
  render: () => ({
    applicationConfig: {
      providers: [provideStoryInitialUrl('/example1')],
    },
    props: { items: GROUP_ITEMS, lastChange: 'none' },
    template: `
      <div class="d-flex flex-row vh-100">
        <seam-side-nav
          #nav
          [items]="items"
          (groupExpandedChange)="lastChange = $event.item.id + ' ' + ($event.expanded ? 'expanded' : 'collapsed') + ' by ' + $event.source"
        ></seam-side-nav>

        <div class="p-4">
          <button type="button" (click)="nav.toggleGroup('reports')">Toggle Reports</button>
          <p>Last change: <span data-testid="last-change">{{ lastChange }}</span></p>
        </div>
      </div>
    `,
  }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const groupToggle = getGroupToggle(canvasElement, 'Reports')
    await expect(groupToggle).toHaveAttribute('aria-expanded', 'false')

    canvas.getByText('Toggle Reports').click()

    await waitFor(() =>
      expect(groupToggle).toHaveAttribute('aria-expanded', 'true'),
    )
    await expect(canvas.getByTestId('last-change')).toHaveTextContent(
      'reports expanded by app',
    )
  },
}

/**
 * `navWidth` and `navCollapsedWidth` set the widths when the side nav is not an
 * overlay. Icons stay centered in the collapsed width.
 */
export const CustomWidths: Story = {
  render: () => ({
    applicationConfig: {
      providers: [provideStoryInitialUrl('/example1')],
    },
    props: { items: GROUP_ITEMS },
    template: `
      <div class="d-flex flex-row vh-100">
        <seam-side-nav
          [items]="items"
          [navWidth]="320"
          [navCollapsedWidth]="72"
        ></seam-side-nav>

        <div class="p-4">
          <router-outlet></router-outlet>
        </div>
      </div>
    `,
  }),
  play: async ({ canvasElement }) => {
    const width = () =>
      getNavElement(canvasElement).getBoundingClientRect().width
    await expect(width()).toBeCloseTo(320, 0)

    clickNavToggle(canvasElement)
    await waitFor(() => expect(width()).toBeCloseTo(72, 0))
    const toggleRect = canvasElement
      .querySelector('.side-nav-toggle--btn')!
      .getBoundingClientRect()
    const toggleCenter = toggleRect.x + toggleRect.width / 2
    await expect(Math.abs(toggleCenter - 36)).toBeLessThan(1)

    clickNavToggle(canvasElement)
    await waitFor(() => expect(width()).toBeCloseTo(320, 0))

    await expectRootIconsNotToMove(canvasElement, 23)
  },
}

/**
 * With a `THESEAM_SIDE_NAV_PREFERENCES_ACCESSOR` and a `preferencesKey`, the
 * expanded state of the side nav and its groups is saved. Reload to see it
 * restored. Use `persistState` to save only one of them.
 */
export const Persisted: Story = {
  render: () => ({
    applicationConfig: {
      providers: [
        provideStoryInitialUrl('/example1'),
        {
          provide: THESEAM_SIDE_NAV_PREFERENCES_ACCESSOR,
          useValue: localStorageAccessor,
        },
      ],
    },
    props: { items: GROUP_ITEMS },
    template: `
      <div class="d-flex flex-row vh-100">
        <seam-side-nav
          [items]="items"
          preferencesKey="story-side-nav"
        ></seam-side-nav>

        <div class="p-4">
          <router-outlet></router-outlet>
        </div>
      </div>
    `,
  }),
  play: async ({ canvasElement }) => {
    // The group may have been restored from an earlier visit.
    const groupToggle = getGroupToggle(canvasElement, 'Reports')
    if (groupToggle.getAttribute('aria-expanded') === 'true') {
      groupToggle.click()
      await waitFor(() =>
        expect(groupToggle).toHaveAttribute('aria-expanded', 'false'),
      )
    }

    groupToggle.click()

    await waitFor(() =>
      expect(groupToggle).toHaveAttribute('aria-expanded', 'true'),
    )
    const stored = JSON.parse(localStorage.getItem('story-side-nav') ?? '{}')
    await expect(stored.groups).toEqual(
      expect.objectContaining({ reports: true }),
    )
  },
}
