import {
  applicationConfig,
  Meta,
  moduleMetadata,
  StoryObj,
} from '@storybook/angular'
import { expect, userEvent, waitFor, within } from 'storybook/test'

import { provideLocationMocks } from '@angular/common/testing'
import { ChangeDetectionStrategy, Component, inject } from '@angular/core'
import {
  ActivatedRoute,
  IsActiveMatchOptions,
  provideRouter,
  RouterLink,
  RouterOutlet,
} from '@angular/router'

import { initialUrlFromArgs } from '@marklb/storybook-angular-initial-url'
import { TheSeamOverlayScrollbarDirective } from '@theseam/ui-common/scrollbar'
import { routesArgType } from '@theseam/ui-common/story-helpers'
import { TheSeamTabbedModule } from '@theseam/ui-common/tabbed'
import { getHarness } from '@theseam/ui-common/testing'

import { StoryUnderlineThemeComponent } from '../stories/story-underline-theme.component'
import { TheSeamTabsDirection, TheSeamTabsOverflow } from '../tabs-config'
import { TheSeamTabsLayoutComponent } from '../tabs-layout/tabs-layout.component'
import { TheSeamTabsPanelDirective } from '../tabs-layout/tabs-panel.directive'
import { TheSeamRoutedTabsHarness } from '../testing'
import { TheSeamRoutedTabDirective } from './routed-tab.directive'
import { TheSeamRoutedTabsComponent } from './routed-tabs.component'

@Component({
  selector: 'seam-story-tab-page',
  template: `
    <div class="p-4">
      <h5>{{ name }}</h5>
      <input class="form-control" [attr.aria-label]="name + ' notes'" />
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class StoryTabPageComponent {
  readonly name = inject(ActivatedRoute).snapshot.data['name']
}

@Component({
  selector: 'seam-story-nested-tabs-page',
  imports: [
    RouterLink,
    RouterOutlet,
    TheSeamRoutedTabDirective,
    TheSeamRoutedTabsComponent,
    TheSeamTabsLayoutComponent,
    TheSeamTabsPanelDirective,
  ],
  template: `
    <seam-tabs-layout class="p-3">
      <nav id="inner" seamRoutedTabs aria-label="Team">
        <a seamRoutedTab routerLink="members">Members</a>
        <a seamRoutedTab routerLink="invites">Invites</a>
      </nav>
      <div seamTabsPanel><router-outlet /></div>
    </seam-tabs-layout>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class StoryNestedTabsPageComponent {}

const EXACT_PATH: IsActiveMatchOptions = {
  paths: 'exact',
  queryParams: 'ignored',
  matrixParams: 'ignored',
  fragment: 'ignored',
}

const MANY_TABS = Array.from({ length: 12 }, (_, i) => `Section ${i + 1}`)

const page = (path: string, name: string) => ({
  path,
  component: StoryTabPageComponent,
  data: { name },
})

interface StoryArgs {
  route: string
  direction: TheSeamTabsDirection
  overflow: TheSeamTabsOverflow
}

const meta: Meta<StoryArgs> = {
  title: 'Tabs/Routed',
  component: TheSeamRoutedTabsComponent,
  decorators: [
    initialUrlFromArgs({ argName: 'route' }),
    applicationConfig({
      providers: [
        provideLocationMocks(),
        provideRouter([
          {
            path: 'profile',
            children: [
              { ...page('', 'Overview'), pathMatch: 'full' },
              page('security', 'Security'),
              page('notifications', 'Notifications'),
              page('billing', 'Billing'),
              {
                path: 'team',
                component: StoryNestedTabsPageComponent,
                children: [
                  { path: '', pathMatch: 'full', redirectTo: 'members' },
                  page('members', 'Members'),
                  page('invites', 'Invites'),
                ],
              },
              ...MANY_TABS.map((name, i) => page(`section-${i + 1}`, name)),
            ],
          },
        ]),
      ],
    }),
    moduleMetadata({
      imports: [
        RouterLink,
        RouterOutlet,
        StoryUnderlineThemeComponent,
        TheSeamOverlayScrollbarDirective,
        TheSeamRoutedTabDirective,
        TheSeamRoutedTabsComponent,
        TheSeamTabbedModule,
        TheSeamTabsLayoutComponent,
        TheSeamTabsPanelDirective,
      ],
    }),
  ],
  argTypes: {
    route: routesArgType([
      '/profile/security',
      '/profile/notifications',
      '/profile/billing',
    ]) as any,
    direction: { control: 'inline-radio', options: ['horizontal', 'vertical'] },
    overflow: { control: 'inline-radio', options: ['scroll', 'wrap'] },
  },
  args: {
    route: '/profile/security',
    direction: 'horizontal',
    overflow: 'scroll',
  },
}

export default meta
type Story = StoryObj<StoryArgs>

const LAYOUT_TEMPLATE = `
  <seam-tabs-layout [direction]="direction">
    <nav seamRoutedTabs aria-label="Profile" [overflow]="overflow">
      <a seamRoutedTab routerLink="/profile/security">Security</a>
      <a seamRoutedTab routerLink="/profile/notifications">Notifications</a>
      <a seamRoutedTab routerLink="/profile/billing">Billing</a>
    </nav>
    <div seamTabsPanel><router-outlet /></div>
  </seam-tabs-layout>
`

const MANY_TABS_TEMPLATE = `
  <div id="container" style="width: 400px">
    <seam-tabs-layout [direction]="direction">
      <nav seamRoutedTabs aria-label="Sections" [overflow]="overflow">
        @for (name of names; track name) {
          <a seamRoutedTab [routerLink]="'/profile/section-' + ($index + 1)">{{ name }}</a>
        }
      </nav>
      <div seamTabsPanel><router-outlet /></div>
    </seam-tabs-layout>
  </div>
`

function getTabs(canvasElement: HTMLElement, selector?: string) {
  return getHarness(TheSeamRoutedTabsHarness.with({ selector }), {
    canvasElement,
  })
}

async function expectActive(tabs: TheSeamRoutedTabsHarness, label: string) {
  await waitFor(async () =>
    expect(await (await tabs.getActiveTab())?.getText()).toBe(label),
  )
}

async function tabLabels(tabs: TheSeamRoutedTabsHarness) {
  return Promise.all((await tabs.getTabs()).map((tab) => tab.getText()))
}

async function clickTab(tabs: TheSeamRoutedTabsHarness, label: string) {
  const [tab] = await tabs.getTabs({ text: label })
  await tab.click()
}

function rectOf(canvasElement: HTMLElement, selector: string) {
  return canvasElement.querySelector(selector)!.getBoundingClientRect()
}

async function expectActiveTabInView(canvasElement: HTMLElement) {
  await waitFor(() => {
    const nav = rectOf(canvasElement, '.seam-tabs')
    const active = rectOf(canvasElement, '.seam-tabs__tab--active')
    expect(active.left).toBeGreaterThanOrEqual(nav.left - 1)
    expect(active.right).toBeLessThanOrEqual(nav.right + 1)
  })
}

/** Panels without a height of their own are as tall as their page. */
async function expectPanelsFitPage(canvasElement: HTMLElement) {
  await waitFor(() => {
    const pageRect = rectOf(canvasElement, 'seam-story-tab-page > div')
    const panels = Array.from(
      canvasElement.querySelectorAll('.seam-tabs-panel'),
    )
    for (const panel of panels) {
      expect(panel.getBoundingClientRect().bottom).toBeGreaterThanOrEqual(
        pageRect.bottom,
      )
    }
  })
}

const playNavigation: Story['play'] = async ({ canvasElement }) => {
  const tabs = await getTabs(canvasElement)
  await expectActive(tabs, 'Security')
  await clickTab(tabs, 'Billing')
  await expectActive(tabs, 'Billing')
  await expect(
    await within(canvasElement).findByRole('heading', { name: 'Billing' }),
  ).toBeVisible()
}

export const Horizontal: Story = {
  render: (args) => ({ props: { ...args }, template: LAYOUT_TEMPLATE }),
  play: async (context) => {
    await playNavigation(context)
    const { canvasElement } = context
    const nav = rectOf(canvasElement, '.seam-tabs')
    const panel = rectOf(canvasElement, '.seam-tabs-panel')
    const active = rectOf(canvasElement, '.seam-tabs__tab--active')
    const inactive = rectOf(
      canvasElement,
      '.seam-tabs__tab:not(.seam-tabs__tab--active)',
    )
    await expect(panel.left).toBe(nav.left)
    // The active tab covers the 1px border of the panel. The others stop at it.
    await expect(active.bottom - panel.top).toBeCloseTo(1, 1)
    await expect(inactive.bottom - panel.top).toBeCloseTo(0, 1)
  },
}

export const Vertical: Story = {
  args: { direction: 'vertical' },
  render: (args) => ({ props: { ...args }, template: LAYOUT_TEMPLATE }),
  play: async (context) => {
    await playNavigation(context)
    const { canvasElement } = context
    const nav = rectOf(canvasElement, '.seam-tabs')
    const panel = rectOf(canvasElement, '.seam-tabs-panel')
    const active = rectOf(canvasElement, '.seam-tabs__tab--active')
    const inactive = rectOf(
      canvasElement,
      '.seam-tabs__tab:not(.seam-tabs__tab--active)',
    )
    await expect(panel.top).toBe(nav.top)
    await expect(active.right - panel.left).toBeCloseTo(1, 1)
    await expect(inactive.right - panel.left).toBeCloseTo(0, 1)
    await expectPanelsFitPage(canvasElement)
  },
}

/** No boxes: only a line under the tabs and a bar under the active one. */
export const Underline: Story = {
  render: (args) => ({
    props: { ...args },
    template: `<seam-story-underline-theme>${LAYOUT_TEMPLATE}</seam-story-underline-theme>`,
  }),
  play: async ({ canvasElement }) => {
    await expectActive(await getTabs(canvasElement), 'Security')
    const active = canvasElement.querySelector('.seam-tabs__tab--active')!
    await expect(getComputedStyle(active).borderTopWidth).toBe('0px')
    await expect(getComputedStyle(active, '::after').height).toBe('3px')
    const panel = canvasElement.querySelector('.seam-tabs-panel')!
    await expect(getComputedStyle(panel).borderTopWidth).toBe('0px')
  },
}

export const UnderlineVertical: Story = {
  args: { direction: 'vertical' },
  render: (args) => ({
    props: { ...args },
    template: `
      <seam-story-underline-theme>
        <seam-tabs-layout [direction]="direction" style="height: 400px">
          <nav seamRoutedTabs aria-label="Profile">
            <a seamRoutedTab routerLink="/profile/security">Security</a>
            <a seamRoutedTab routerLink="/profile/billing">Billing</a>
          </nav>
          <div seamTabsPanel><router-outlet /></div>
        </seam-tabs-layout>
      </seam-story-underline-theme>
    `,
  }),
  play: async ({ canvasElement }) => {
    await expectActive(await getTabs(canvasElement), 'Security')
    // The divider covers the whole nav, not only the tabs.
    const list = canvasElement.querySelector('.seam-tabs__list')!
    await expect(getComputedStyle(list, '::after').height).toBe('400px')
    // The tabs keep their own height.
    await expect(
      rectOf(canvasElement, '.seam-tabs__tab--active').height,
    ).toBeLessThan(60)
  },
}

/** Mirrored by `dir="rtl"`, which would normally be on the document. */
export const RightToLeft: Story = {
  render: (args) => ({
    props: { ...args },
    template: `<div dir="rtl">${LAYOUT_TEMPLATE}</div>`,
  }),
  play: async (context) => {
    await playNavigation(context)
    const { canvasElement } = context
    const nav = rectOf(canvasElement, '.seam-tabs')
    const tab = canvasElement.querySelector('.seam-tabs__tab')!
    await expect(tab.getBoundingClientRect().right).toBeCloseTo(nav.right, 0)
    await expect(getComputedStyle(tab).borderTopRightRadius).toBe('4px')
    await expect(getComputedStyle(tab).borderTopLeftRadius).toBe('0px')
  },
}

export const RightToLeftVertical: Story = {
  args: { direction: 'vertical' },
  render: (args) => ({
    props: { ...args },
    template: `<div dir="rtl">${LAYOUT_TEMPLATE}</div>`,
  }),
  play: async (context) => {
    await playNavigation(context)
    const { canvasElement } = context
    const panel = rectOf(canvasElement, '.seam-tabs-panel')
    const active = canvasElement.querySelector('.seam-tabs__tab--active')!
    const inactive = rectOf(
      canvasElement,
      '.seam-tabs__tab:not(.seam-tabs__tab--active)',
    )
    // The active tab covers the 1px border of the panel. The others stop at it.
    await expect(panel.right - active.getBoundingClientRect().left).toBeCloseTo(
      1,
      1,
    )
    await expect(panel.right - inactive.left).toBeCloseTo(0, 1)
    await expect(getComputedStyle(active).borderLeftWidth).toBe('0px')
    await expect(getComputedStyle(active).borderRightWidth).toBe('1px')
  },
}

export const RightToLeftScrollOverflow: Story = {
  args: { route: '/profile/section-12' },
  render: (args) => ({
    props: { ...args, names: MANY_TABS },
    template: `<div dir="rtl">${MANY_TABS_TEMPLATE}</div>`,
  }),
  play: async ({ canvasElement }) => {
    const tabs = await getTabs(canvasElement)
    await expectActive(tabs, 'Section 12')
    await expectActiveTabInView(canvasElement)
    const [first] = await tabs.getTabs({ text: 'Section 1' })
    await first.click()
    await expectActive(tabs, 'Section 1')
    await expectActiveTabInView(canvasElement)
  },
}

/** With a height on the layout, the panel can use the overlay scrollbar. */
export const PanelOverlayScrollbar: Story = {
  render: (args) => ({
    props: { ...args },
    template: `
      <seam-tabs-layout [direction]="direction" style="height: 300px">
        <nav seamRoutedTabs aria-label="Profile" [overflow]="overflow">
          <a seamRoutedTab routerLink="/profile/security">Security</a>
          <a seamRoutedTab routerLink="/profile/billing">Billing</a>
        </nav>
        <div seamTabsPanel seamOverlayScrollbar>
          <router-outlet />
          <div style="height: 1000px"></div>
        </div>
      </seam-tabs-layout>
    `,
  }),
  play: async (context) => {
    await playNavigation(context)
    const { canvasElement } = context
    await expect(rectOf(canvasElement, '.seam-tabs-layout').height).toBe(300)
    await expect(rectOf(canvasElement, '.seam-tabs-panel').height).toBeLessThan(
      300,
    )
    const viewport = canvasElement.querySelector(
      '.seam-tabs-panel > .os-padding > .os-viewport',
    )!
    await expect(viewport.scrollHeight).toBeGreaterThan(1000)
    await expect(viewport.clientHeight).toBeLessThan(300)
  },
}

/** Content with a full height fills the panel, as datatable pages do. */
export const PanelFill: Story = {
  render: (args) => ({
    props: { ...args },
    template: `
      <seam-tabs-layout [direction]="direction" style="height: 300px">
        <nav seamRoutedTabs aria-label="Profile">
          <a seamRoutedTab routerLink="/profile/security">Security</a>
        </nav>
        <div seamTabsPanel>
          <div id="fill" class="h-100 bg-white">Fills the panel</div>
        </div>
      </seam-tabs-layout>
    `,
  }),
  play: async ({ canvasElement }) => {
    await expectActive(await getTabs(canvasElement), 'Security')
    await waitFor(() => {
      const panel = rectOf(canvasElement, '.seam-tabs-panel')
      expect(panel.height).toBeGreaterThan(200)
      // The panel has a 1px border on each side.
      const fill = rectOf(canvasElement, '#fill')
      expect(fill.height).toBeCloseTo(panel.height - 2, 0)
      expect(fill.width).toBeCloseTo(panel.width - 2, 0)
    })
  },
}

/** Wide content scrolls in the panel, even when the layout is in a flex row. */
export const WideContentInFlexRow: Story = {
  render: (args) => ({
    props: { ...args },
    template: `
      <div id="row" class="d-flex" style="width: 500px">
        <seam-tabs-layout class="flex-fill" [direction]="direction">
          <nav seamRoutedTabs aria-label="Profile" [overflow]="overflow">
            <a seamRoutedTab routerLink="/profile/security">Security</a>
            <a seamRoutedTab routerLink="/profile/billing">Billing</a>
          </nav>
          <div seamTabsPanel>
            <div style="width: 2000px"><router-outlet /></div>
          </div>
        </seam-tabs-layout>
      </div>
    `,
  }),
  play: async ({ canvasElement }) => {
    await expectActive(await getTabs(canvasElement), 'Security')
    await expect(rectOf(canvasElement, '.seam-tabs-layout').width).toBe(500)
    await expectPanelsFitPage(canvasElement)
  },
}

/** The tabs scroll, starting with the active tab in view. */
export const ScrollOverflow: Story = {
  args: { route: '/profile/section-12' },
  render: (args) => ({
    props: { ...args, names: MANY_TABS },
    template: MANY_TABS_TEMPLATE,
  }),
  play: async ({ canvasElement }) => {
    const tabs = await getTabs(canvasElement)
    await expectActive(tabs, 'Section 12')
    await expectActiveTabInView(canvasElement)
    // One line of tabs, not collapsed by the scrollbar.
    await expect(rectOf(canvasElement, '.seam-tabs').height).toBeCloseTo(
      rectOf(canvasElement, '.seam-tabs__tab--active').height,
      0,
    )

    // Still in view when there is less room, as after rotating a phone.
    const container = canvasElement.querySelector<HTMLElement>('#container')!
    container.style.width = '200px'
    await expectActiveTabInView(canvasElement)
    container.style.width = '400px'
    await expectActiveTabInView(canvasElement)

    await expect(window.scrollX).toBe(0)
    await expect(window.scrollY).toBe(0)
  },
}

export const WrapOverflow: Story = {
  args: { route: '/profile/section-1', overflow: 'wrap' },
  render: (args) => ({
    props: { ...args, names: MANY_TABS },
    template: MANY_TABS_TEMPLATE,
  }),
  play: async ({ canvasElement }) => {
    const tabs = await getTabs(canvasElement)
    await expectActive(tabs, 'Section 1')
    const rowStarts = new Map<number, number>()
    for (const tab of Array.from(
      canvasElement.querySelectorAll('.seam-tabs__tab'),
    )) {
      const { top, left } = tab.getBoundingClientRect()
      const row = Math.round(top)
      rowStarts.set(row, Math.min(left, rowStarts.get(row) ?? Infinity))
    }
    await expect(rowStarts.size).toBeGreaterThan(1)
    // Every row starts at the same place.
    await expect(new Set(rowStarts.values()).size).toBe(1)
    await clickTab(tabs, 'Section 5')
    await expectActive(tabs, 'Section 5')
    await expect(await tabLabels(tabs)).toEqual(MANY_TABS)

    // With one tab in each row, the rows touch, and don't move when another tab
    // becomes active.
    canvasElement.querySelector<HTMLElement>('#container')!.style.width =
      '200px'
    const tabRects = () =>
      Array.from(canvasElement.querySelectorAll('.seam-tabs__tab')).map((tab) =>
        tab.getBoundingClientRect(),
      )
    const before = tabRects()
    for (const [i, rect] of before.slice(1).entries()) {
      await expect(rect.top).toBeGreaterThan(before[i].top)
      await expect(before[i].bottom).toBeGreaterThanOrEqual(rect.top)
    }
    await clickTab(tabs, 'Section 2')
    await expectActive(tabs, 'Section 2')
    await expect(tabRects().map((rect) => rect.top)).toEqual(
      before.map((rect) => rect.top),
    )
  },
}

/** A tab that is added later lands in its template position. */
export const ConditionalTab: Story = {
  render: (args) => ({
    props: { ...args, show: false },
    template: `
      <button type="button" class="btn btn-secondary mb-3" (click)="show = !show">
        Toggle Notifications
      </button>
      <seam-tabs-layout style="width: 280px" [direction]="direction">
        <nav seamRoutedTabs aria-label="Profile" [overflow]="overflow">
          <a seamRoutedTab routerLink="/profile/security">Security</a>
          @if (show) {
            <a seamRoutedTab routerLink="/profile/notifications">Notifications</a>
          }
          <a seamRoutedTab routerLink="/profile/billing">Billing</a>
        </nav>
        <div seamTabsPanel><router-outlet /></div>
      </seam-tabs-layout>
    `,
  }),
  play: async ({ canvasElement }) => {
    const tabs = await getTabs(canvasElement)
    await expectActive(tabs, 'Security')
    await expect(await tabLabels(tabs)).toEqual(['Security', 'Billing'])
    // The added tab pushes the active one out of the nav's width.
    await clickTab(tabs, 'Billing')
    await expectActive(tabs, 'Billing')
    await userEvent.click(
      within(canvasElement).getByRole('button', {
        name: 'Toggle Notifications',
      }),
    )
    await waitFor(async () =>
      expect(await tabLabels(tabs)).toEqual([
        'Security',
        'Notifications',
        'Billing',
      ]),
    )
    await expectActiveTabInView(canvasElement)
  },
}

/** Changing direction, as at a breakpoint, keeps the routed page. */
export const DirectionChange: Story = {
  render: (args) => ({
    props: { ...args },
    template: `
      <button
        type="button"
        class="btn btn-secondary mb-3"
        (click)="direction = direction === 'horizontal' ? 'vertical' : 'horizontal'"
      >
        Change direction
      </button>
      ${LAYOUT_TEMPLATE}
    `,
  }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const tabs = await getTabs(canvasElement)
    await expectActive(tabs, 'Security')
    await userEvent.type(await canvas.findByRole('textbox'), 'Unsaved')

    for (const direction of ['vertical', 'horizontal']) {
      await userEvent.click(
        canvas.getByRole('button', { name: 'Change direction' }),
      )
      await waitFor(async () =>
        expect(await tabs.getDirection()).toBe(direction),
      )
      await expect(await tabLabels(tabs)).toEqual([
        'Security',
        'Notifications',
        'Billing',
      ])
      await expect(canvas.getByRole('textbox')).toHaveValue('Unsaved')
    }

    await clickTab(tabs, 'Billing')
    await expectActive(tabs, 'Billing')
  },
}

/** A tab for the parent route matches by exact path, so its siblings don't activate it. */
export const ExactMatch: Story = {
  args: { route: '/profile?page=2' },
  argTypes: {
    route: routesArgType([
      '/profile',
      '/profile?page=2',
      '/profile/security',
    ]) as any,
  },
  render: (args) => ({
    props: { ...args, exactPath: EXACT_PATH },
    template: `
      <seam-tabs-layout [direction]="direction">
        <nav seamRoutedTabs aria-label="Profile" [overflow]="overflow">
          <a seamRoutedTab routerLink="/profile" [routerLinkActiveOptions]="exactPath">Overview</a>
          <a seamRoutedTab routerLink="/profile/security">Security</a>
        </nav>
        <div seamTabsPanel><router-outlet /></div>
      </seam-tabs-layout>
    `,
  }),
  play: async ({ canvasElement }) => {
    const tabs = await getTabs(canvasElement)
    await expectActive(tabs, 'Overview')
    await clickTab(tabs, 'Security')
    await expectActive(tabs, 'Security')
    await expect(await tabs.getTabs({ active: true })).toHaveLength(1)
  },
}

/** The nav by itself, with the page free to put its content anywhere. */
export const WithoutLayout: Story = {
  render: (args) => ({
    props: { ...args },
    template: `
      <nav seamRoutedTabs aria-label="Profile" [direction]="direction" [overflow]="overflow">
        <a seamRoutedTab routerLink="/profile/security">Security</a>
        <a seamRoutedTab routerLink="/profile/billing">Billing</a>
        <a seamRoutedTab [routerLink]="null">Unavailable</a>
      </nav>
      <router-outlet />
    `,
  }),
  play: async (context) => {
    await playNavigation(context)
    const tabs = await getTabs(context.canvasElement)
    const [billing, unavailable] = await tabs.getTabs({ text: /Billing|Unav/ })
    await expect(await billing.getHref()).toBe('/profile/billing')
    await expect(await billing.isDisabled()).toBe(false)
    await expect(await unavailable.getHref()).toBe(null)
    await expect(await unavailable.isDisabled()).toBe(true)
  },
}

/** Tabs on a page shown by other tabs keep their own direction. */
export const Nested: Story = {
  args: { route: '/profile/team/members', direction: 'vertical' },
  argTypes: {
    route: routesArgType([
      '/profile/team/members',
      '/profile/team/invites',
    ]) as any,
  },
  render: (args) => ({
    props: { ...args },
    template: `
      <seam-tabs-layout [direction]="direction">
        <nav id="outer" seamRoutedTabs aria-label="Profile" [overflow]="overflow">
          <a seamRoutedTab routerLink="/profile/security">Security</a>
          <a seamRoutedTab routerLink="/profile/team">Team</a>
        </nav>
        <div seamTabsPanel><router-outlet /></div>
      </seam-tabs-layout>
    `,
  }),
  play: async ({ canvasElement }) => {
    const outer = await getTabs(canvasElement, '#outer')
    await expectActive(outer, 'Team')
    const inner = await getTabs(canvasElement, '#inner')
    await expectActive(inner, 'Members')
    await expect(await outer.getDirection()).toBe('vertical')
    await expect(await inner.getDirection()).toBe('horizontal')
    await clickTab(inner, 'Invites')
    await expectActive(inner, 'Invites')
    await expectActive(outer, 'Team')
    await expectPanelsFitPage(canvasElement)
  },
}

/** For comparing the default look with `seam-tabbed`. */
export const BesideTabbed: Story = {
  render: (args) => ({
    props: { ...args },
    template: `
      ${LAYOUT_TEMPLATE}
      <seam-tabbed class="mt-5" [direction]="direction" activeTabName="security">
        <seam-tabbed-item name="security" label="Security">
          <div class="p-4" *seamTabbedTabContent><h5>Security</h5></div>
        </seam-tabbed-item>
        <seam-tabbed-item name="notifications" label="Notifications" />
        <seam-tabbed-item name="billing" label="Billing" />
      </seam-tabbed>
    `,
  }),
}
