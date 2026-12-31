import {
  applicationConfig,
  Meta,
  moduleMetadata,
  StoryObj,
} from '@storybook/angular'
import { expect, fn, userEvent, waitFor, within } from 'storybook/test'

import { provideLocationMocks } from '@angular/common/testing'
import { provideRouter, RouterLink } from '@angular/router'

import { getHarness } from '@theseam/ui-common/testing'

import { TheSeamRoutedTabDirective } from '../routed-tabs/routed-tab.directive'
import { TheSeamRoutedTabsComponent } from '../routed-tabs/routed-tabs.component'
import { StoryUnderlineThemeComponent } from '../stories/story-underline-theme.component'
import { TheSeamTabsDirection, TheSeamTabsOverflow } from '../tabs-config'
import { TheSeamTabsLayoutComponent } from '../tabs-layout/tabs-layout.component'
import { TheSeamTabsPanelDirective } from '../tabs-layout/tabs-panel.directive'
import { TheSeamTabsHarness } from '../testing'
import { TheSeamTabContentDirective } from './tab-content.directive'
import { TheSeamTabDirective } from './tab.directive'
import { TheSeamTabChangeEvent, TheSeamTabsComponent } from './tabs.component'

const MANY_TABS = Array.from({ length: 12 }, (_, i) => `Section ${i + 1}`)

interface StoryArgs {
  activeTab: string | undefined
  direction: TheSeamTabsDirection
  overflow: TheSeamTabsOverflow
  tabChange: (event: TheSeamTabChangeEvent) => void
}

const meta: Meta<StoryArgs> = {
  title: 'Tabs/Tabs',
  component: TheSeamTabsComponent,
  decorators: [
    applicationConfig({
      providers: [
        provideLocationMocks(),
        provideRouter([{ path: '**', children: [] }]),
      ],
    }),
    moduleMetadata({
      imports: [
        RouterLink,
        StoryUnderlineThemeComponent,
        TheSeamRoutedTabDirective,
        TheSeamRoutedTabsComponent,
        TheSeamTabContentDirective,
        TheSeamTabDirective,
        TheSeamTabsComponent,
        TheSeamTabsLayoutComponent,
        TheSeamTabsPanelDirective,
      ],
    }),
  ],
  argTypes: {
    activeTab: {
      control: 'select',
      options: [undefined, 'details', 'history', 'notes'],
    },
    direction: { control: 'inline-radio', options: ['horizontal', 'vertical'] },
    overflow: { control: 'inline-radio', options: ['scroll', 'wrap'] },
    // Without an action, Storybook removes it from the args given to `render`.
    tabChange: { action: 'tabChange' },
  },
  args: {
    activeTab: undefined,
    direction: 'horizontal',
    overflow: 'scroll',
    tabChange: fn(),
  },
}

export default meta
type Story = StoryObj<StoryArgs>

const LAYOUT_TEMPLATE = `
  <seam-tabs-layout [direction]="direction">
    <div
      seamTabs
      aria-label="Order"
      [activeTab]="activeTab"
      [overflow]="overflow"
      (tabChange)="tabChange($event)"
    >
      <button seamTab="details">Details</button>
      <button seamTab="history">History</button>
      <button seamTab="notes">Notes</button>
    </div>
    <div seamTabsPanel>
      <div class="p-4" *seamTabContent="'details'">
        <h5>Details</h5>
        <input class="form-control" aria-label="Details notes" />
      </div>
      <div class="p-4" *seamTabContent="'history'"><h5>History</h5></div>
      <div class="p-4" *seamTabContent="'notes'"><h5>Notes</h5></div>
    </div>
  </seam-tabs-layout>
`

const MANY_TABS_TEMPLATE = `
  <div style="width: 400px">
    <seam-tabs-layout [direction]="direction">
      <div seamTabs aria-label="Sections" [activeTab]="activeTab" [overflow]="overflow">
        @for (name of names; track name) {
          <button [seamTab]="name">{{ name }}</button>
        }
      </div>
      <div seamTabsPanel>
        @for (name of names; track name) {
          <div class="p-4" *seamTabContent="name"><h5>{{ name }}</h5></div>
        }
      </div>
    </seam-tabs-layout>
  </div>
`

function getTabs(canvasElement: HTMLElement, selector?: string) {
  return getHarness(TheSeamTabsHarness.with({ selector }), { canvasElement })
}

async function clickTab(tabs: TheSeamTabsHarness, label: string) {
  const [tab] = await tabs.getTabs({ text: label })
  await tab.click()
}

/** The label is active, and only its content is shown. */
async function expectShown(
  canvasElement: HTMLElement,
  tabs: TheSeamTabsHarness,
  label: string,
) {
  await waitFor(async () => {
    expect(await (await tabs.getActiveTab())?.getText()).toBe(label)
    expect(
      Array.from(canvasElement.querySelectorAll('h5')).map(
        (heading) => heading.textContent,
      ),
    ).toEqual([label])
  })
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

const playSelection: Story['play'] = async ({ canvasElement, args }) => {
  const tabs = await getTabs(canvasElement)
  await expectShown(canvasElement, tabs, 'Details')
  await expect(args.tabChange).not.toHaveBeenCalled()
  await clickTab(tabs, 'Notes')
  await expectShown(canvasElement, tabs, 'Notes')
  await expect(args.tabChange).toHaveBeenCalledWith({
    name: 'notes',
    previousName: 'details',
    source: 'user',
  })
}

export const Horizontal: Story = {
  render: (args) => ({
    props: { ...args },
    template: LAYOUT_TEMPLATE,
  }),
  play: async (context) => {
    await playSelection(context)
    const { canvasElement } = context
    const panel = rectOf(canvasElement, '.seam-tabs-panel')
    const active = rectOf(canvasElement, '.seam-tabs__tab--active')
    // The active tab covers the 1px border of the panel.
    await expect(active.bottom - panel.top).toBeCloseTo(1, 1)
  },
}

export const Vertical: Story = {
  args: { direction: 'vertical' },
  render: (args) => ({
    props: { ...args },
    template: LAYOUT_TEMPLATE,
  }),
  play: async (context) => {
    await playSelection(context)
    const { canvasElement } = context
    const panel = rectOf(canvasElement, '.seam-tabs-panel')
    const active = rectOf(canvasElement, '.seam-tabs__tab--active')
    await expect(active.right - panel.left).toBeCloseTo(1, 1)
  },
}

export const Underline: Story = {
  render: (args) => ({
    props: { ...args },
    template: `<seam-story-underline-theme>${LAYOUT_TEMPLATE}</seam-story-underline-theme>`,
  }),
  play: async (context) => {
    await playSelection(context)
    const active = context.canvasElement.querySelector(
      '.seam-tabs__tab--active',
    )!
    await expect(getComputedStyle(active).borderTopWidth).toBe('0px')
    await expect(getComputedStyle(active, '::after').height).toBe('3px')
  },
}

/** Arrow keys move focus, and Enter or Space selects. */
export const Keyboard: Story = {
  render: (args) => ({
    props: { ...args },
    template: `${LAYOUT_TEMPLATE}<button type="button">After</button>`,
  }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const tabs = await getTabs(canvasElement)
    await expectShown(canvasElement, tabs, 'Details')

    await userEvent.tab()
    await expect(canvas.getByRole('tab', { name: 'Details' })).toHaveFocus()
    await userEvent.keyboard('{ArrowRight}')
    await expect(canvas.getByRole('tab', { name: 'History' })).toHaveFocus()
    await expectShown(canvasElement, tabs, 'Details')

    // Leaves the tabs, instead of going to another one.
    await userEvent.tab()
    await expect(canvas.getByRole('textbox')).toHaveFocus()
    // Comes back to the active tab.
    await userEvent.tab({ shift: true })
    await expect(canvas.getByRole('tab', { name: 'Details' })).toHaveFocus()

    await userEvent.keyboard('{ArrowRight}{Enter}')
    await expectShown(canvasElement, tabs, 'History')
    await userEvent.keyboard('{End} ')
    await expectShown(canvasElement, tabs, 'Notes')
  },
}

/** Mirrored by `dir="rtl"`, which would normally be on the document. */
export const RightToLeft: Story = {
  render: (args) => ({
    props: { ...args },
    template: `<div dir="rtl">${LAYOUT_TEMPLATE}</div>`,
  }),
  play: async (context) => {
    await playSelection(context)
    const { canvasElement } = context
    const canvas = within(canvasElement)
    const nav = rectOf(canvasElement, '.seam-tabs')
    const first = canvas.getByRole('tab', { name: 'Details' })
    await expect(first.getBoundingClientRect().right).toBeCloseTo(nav.right, 0)
    first.focus()
    await userEvent.keyboard('{ArrowLeft}')
    await expect(canvas.getByRole('tab', { name: 'History' })).toHaveFocus()
  },
}

export const RightToLeftVertical: Story = {
  args: { direction: 'vertical' },
  render: (args) => ({
    props: { ...args },
    template: `<div dir="rtl">${LAYOUT_TEMPLATE}</div>`,
  }),
  play: async (context) => {
    await playSelection(context)
    const { canvasElement } = context
    const panel = rectOf(canvasElement, '.seam-tabs-panel')
    const active = rectOf(canvasElement, '.seam-tabs__tab--active')
    await expect(panel.right - active.left).toBeCloseTo(1, 1)
  },
}

/** The tabs scroll, starting with the active tab in view. */
export const ScrollOverflow: Story = {
  args: { activeTab: 'Section 12' },
  argTypes: { activeTab: { options: MANY_TABS } },
  render: (args) => ({
    props: { ...args, names: MANY_TABS },
    template: MANY_TABS_TEMPLATE,
  }),
  play: async ({ canvasElement }) => {
    const tabs = await getTabs(canvasElement)
    await expectShown(canvasElement, tabs, 'Section 12')
    await expectActiveTabInView(canvasElement)
    await clickTab(tabs, 'Section 1')
    await expectShown(canvasElement, tabs, 'Section 1')
    await expectActiveTabInView(canvasElement)
    await expect(window.scrollX).toBe(0)
    await expect(window.scrollY).toBe(0)
  },
}

export const WrapOverflow: Story = {
  args: { activeTab: 'Section 1', overflow: 'wrap' },
  argTypes: { activeTab: { options: MANY_TABS } },
  render: (args) => ({
    props: { ...args, names: MANY_TABS },
    template: MANY_TABS_TEMPLATE,
  }),
  play: async ({ canvasElement }) => {
    const tabs = await getTabs(canvasElement)
    await expectShown(canvasElement, tabs, 'Section 1')
    const tops = Array.from(
      canvasElement.querySelectorAll('.seam-tabs__tab'),
    ).map((tab) => Math.round(tab.getBoundingClientRect().top))
    await expect(new Set(tops).size).toBeGreaterThan(1)
    await clickTab(tabs, 'Section 5')
    await expectShown(canvasElement, tabs, 'Section 5')
  },
}

export const DisabledTab: Story = {
  render: (args) => ({
    props: { ...args },
    template: `
      <seam-tabs-layout [direction]="direction">
        <div seamTabs aria-label="Order" [overflow]="overflow">
          <button seamTab="details" disabled>Details</button>
          <button seamTab="history">History</button>
          <button seamTab="notes">Notes</button>
        </div>
        <div seamTabsPanel>
          <div class="p-4" *seamTabContent="'details'"><h5>Details</h5></div>
          <div class="p-4" *seamTabContent="'history'"><h5>History</h5></div>
          <div class="p-4" *seamTabContent="'notes'"><h5>Notes</h5></div>
        </div>
      </seam-tabs-layout>
    `,
  }),
  play: async ({ canvasElement }) => {
    const tabs = await getTabs(canvasElement)
    await expectShown(canvasElement, tabs, 'History')
    const [details] = await tabs.getTabs({ text: 'Details' })
    await expect(await details.isDisabled()).toBe(true)
  },
}

/** Tabs in the content of other tabs keep their own direction. */
export const Nested: Story = {
  args: { direction: 'vertical' },
  render: (args) => ({
    props: { ...args },
    template: `
      <seam-tabs-layout [direction]="direction">
        <div id="outer" seamTabs aria-label="Order">
          <button seamTab="details">Details</button>
          <button seamTab="history">History</button>
        </div>
        <div seamTabsPanel>
          <seam-tabs-layout class="p-3" *seamTabContent="'details'">
            <div id="inner" seamTabs aria-label="Details">
              <button seamTab="items">Items</button>
              <button seamTab="history">Item history</button>
            </div>
            <div seamTabsPanel>
              <div class="p-4" *seamTabContent="'items'"><h5>Items</h5></div>
              <div class="p-4" *seamTabContent="'history'"><h5>Item history</h5></div>
            </div>
          </seam-tabs-layout>
          <div class="p-4" *seamTabContent="'history'"><h5>History</h5></div>
        </div>
      </seam-tabs-layout>
    `,
  }),
  play: async ({ canvasElement }) => {
    const outer = await getTabs(canvasElement, '#outer')
    const inner = await getTabs(canvasElement, '#inner')
    await expect(await outer.getDirection()).toBe('vertical')
    await expect(await inner.getDirection()).toBe('horizontal')
    await expectShown(canvasElement, inner, 'Items')
    await clickTab(inner, 'Item history')
    await expectShown(canvasElement, inner, 'Item history')
    await expect(await (await outer.getActiveTab())?.getText()).toBe('Details')
    await clickTab(outer, 'History')
    await expectShown(canvasElement, outer, 'History')
  },
}

/** Both kinds of tabs have the same look. */
export const BesideRouted: Story = {
  render: (args) => ({
    props: { ...args },
    template: `
      ${LAYOUT_TEMPLATE}
      <seam-tabs-layout class="mt-5" [direction]="direction">
        <nav seamRoutedTabs aria-label="Order pages" [overflow]="overflow">
          <a seamRoutedTab routerLink="/" [routerLinkActiveOptions]="{ exact: false }">Details</a>
          <a seamRoutedTab routerLink="/history">History</a>
          <a seamRoutedTab routerLink="/notes">Notes</a>
        </nav>
        <div seamTabsPanel><div class="p-4"><h6>Details</h6></div></div>
      </seam-tabs-layout>
    `,
  }),
  play: async ({ canvasElement }) => {
    await waitFor(() =>
      expect(
        canvasElement.querySelectorAll('.seam-tabs__tab--active'),
      ).toHaveLength(2),
    )
    const buttons = Array.from(
      canvasElement.querySelectorAll('button.seam-tabs__tab'),
    )
    const links = Array.from(canvasElement.querySelectorAll('a.seam-tabs__tab'))
    await expect(buttons).toHaveLength(links.length)
    // Browsers center the content of a button, so a taller active tab would move
    // its label.
    const labelTop = (tab: Element) => {
      const range = document.createRange()
      range.selectNodeContents(tab)
      return range.getBoundingClientRect().top - tab.getBoundingClientRect().top
    }
    await expect(buttons.map(labelTop)).toEqual(links.map(labelTop))
    for (const [i, button] of buttons.entries()) {
      const buttonStyle = getComputedStyle(button)
      const linkStyle = getComputedStyle(links[i])
      for (const name of [
        'width',
        'height',
        'margin',
        'padding',
        'font',
        'color',
        'background-color',
        'border',
        'border-radius',
        'text-align',
        'cursor',
      ]) {
        await expect(`${name}: ${buttonStyle.getPropertyValue(name)}`).toBe(
          `${name}: ${linkStyle.getPropertyValue(name)}`,
        )
      }
    }
  },
}
