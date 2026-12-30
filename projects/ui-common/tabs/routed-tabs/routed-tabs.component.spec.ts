import { provideLocationMocks } from '@angular/common/testing'
import { ChangeDetectionStrategy, Component, signal } from '@angular/core'
import { ComponentFixture, TestBed } from '@angular/core/testing'
import { provideRouter, Router, RouterLink } from '@angular/router'

import {
  TheSeamOverlayScrollbarsConfig,
  TheSeamOverlayScrollbarsService,
} from '@theseam/ui-common/scrollbar'

import { TheSeamTabsDirection, TheSeamTabsOverflow } from '../tabs-config'
import { TheSeamRoutedTabDirective } from './routed-tab.directive'
import { TheSeamRoutedTabsComponent } from './routed-tabs.component'

const VIEWPORT_WIDTH = 150
const TAB_WIDTH = 100

/** jsdom has no layout, so the real scrollbar can't measure anything in it. */
class FakeOverlayScrollbarsService {
  readonly instances = new Map<HTMLElement, TheSeamOverlayScrollbarsConfig>()
  readonly log: string[] = []
  readonly viewport = {
    scrollLeft: 0,
    getBoundingClientRect: () => ({ left: 0, right: VIEWPORT_WIDTH }),
  }

  initializeInstance(el: HTMLElement, options: TheSeamOverlayScrollbarsConfig) {
    if (!this.instances.has(el)) {
      this.instances.set(el, options)
      this.log.push('initialize')
    }
  }

  destroyInstance(el: HTMLElement) {
    if (this.instances.delete(el)) {
      this.log.push('destroy')
    }
  }

  isInstanceEnabled(el: HTMLElement) {
    return this.instances.has(el)
  }

  getInstance(el: HTMLElement) {
    return this.instances.has(el)
      ? { getElements: () => ({ viewport: this.viewport }) }
      : undefined
  }

  setOptions(el: HTMLElement, options: TheSeamOverlayScrollbarsConfig) {
    if (!this.instances.has(el)) {
      return false
    }
    this.instances.set(el, options)
    return true
  }
}

@Component({ template: '', changeDetection: ChangeDetectionStrategy.OnPush })
class TestPageComponent {}

@Component({
  imports: [RouterLink, TheSeamRoutedTabDirective, TheSeamRoutedTabsComponent],
  template: `
    <nav seamRoutedTabs [direction]="direction()" [overflow]="overflow()">
      <a seamRoutedTab routerLink="/one">One</a>
      <a seamRoutedTab routerLink="/two">Two</a>
      <a seamRoutedTab routerLink="/three">Three</a>
    </nav>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class TestTabsComponent {
  readonly direction = signal<TheSeamTabsDirection>('horizontal')
  readonly overflow = signal<TheSeamTabsOverflow>('scroll')
}

describe('TheSeamRoutedTabsComponent overflow', () => {
  let fixture: ComponentFixture<TestTabsComponent>
  let scrollbars: FakeOverlayScrollbarsService

  async function setup(
    url: string,
    inputs: {
      direction?: TheSeamTabsDirection
      overflow?: TheSeamTabsOverflow
    } = {},
  ) {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'one', component: TestPageComponent },
          { path: 'two', component: TestPageComponent },
          { path: 'three', component: TestPageComponent },
          { path: 'other', component: TestPageComponent },
        ]),
        provideLocationMocks(),
        {
          provide: TheSeamOverlayScrollbarsService,
          useClass: FakeOverlayScrollbarsService,
        },
      ],
    })
    scrollbars = TestBed.inject(TheSeamOverlayScrollbarsService) as any
    await TestBed.inject(Router).navigateByUrl(url)
    fixture = TestBed.createComponent(TestTabsComponent)
    links().forEach((link, i) => {
      link.getBoundingClientRect = () => {
        const left = i * TAB_WIDTH - scrollbars.viewport.scrollLeft
        return { left, right: left + TAB_WIDTH } as DOMRect
      }
    })
    fixture.componentInstance.direction.set(inputs.direction ?? 'horizontal')
    fixture.componentInstance.overflow.set(inputs.overflow ?? 'scroll')
    await settle()
  }

  async function settle() {
    fixture.detectChanges()
    await fixture.whenStable()
    fixture.detectChanges()
  }

  function links(): HTMLAnchorElement[] {
    return Array.from(fixture.nativeElement.querySelectorAll('a'))
  }

  it('adds a horizontal scrollbar sized to its content', async () => {
    await setup('/one')
    const [[host, options]] = Array.from(scrollbars.instances)
    expect(host.classList).toContain('seam-tabs__scroll')
    expect(options).toMatchObject({
      sizeAutoCapable: true,
      overflowBehavior: { x: 'scroll', y: 'hidden' },
      scrollbars: { autoHide: 'leave' },
    })
  })

  it('has no scrollbar when tabs wrap', async () => {
    await setup('/one', { overflow: 'wrap' })
    expect(scrollbars.log).toEqual([])
  })

  it('has no scrollbar when vertical', async () => {
    await setup('/one', { direction: 'vertical' })
    expect(scrollbars.log).toEqual([])
  })

  it('removes and restores the scrollbar as the direction changes', async () => {
    await setup('/one')
    const before = links()

    fixture.componentInstance.direction.set('vertical')
    await settle()
    expect(scrollbars.instances.size).toBe(0)

    fixture.componentInstance.direction.set('horizontal')
    await settle()
    expect(scrollbars.log).toEqual(['initialize', 'destroy', 'initialize'])
    expect(links()).toEqual(before)
  })

  it('scrolls the initially active tab into view', async () => {
    await setup('/three')
    expect(scrollbars.viewport.scrollLeft).toBe(3 * TAB_WIDTH - VIEWPORT_WIDTH)
  })

  it('scrolls either way when another tab becomes active', async () => {
    await setup('/one')
    expect(scrollbars.viewport.scrollLeft).toBe(0)
    await TestBed.inject(Router).navigateByUrl('/three')
    await settle()
    expect(scrollbars.viewport.scrollLeft).toBe(150)
    await TestBed.inject(Router).navigateByUrl('/one')
    await settle()
    expect(scrollbars.viewport.scrollLeft).toBe(0)
  })

  it('does not scroll when the active tab is already in view', async () => {
    await setup('/three')
    await TestBed.inject(Router).navigateByUrl('/other')
    await settle()
    scrollbars.viewport.scrollLeft = 75
    await TestBed.inject(Router).navigateByUrl('/two')
    await settle()
    expect(scrollbars.viewport.scrollLeft).toBe(75)
  })

  it.each(['onHostSizeChanged', 'onContentSizeChanged'] as const)(
    'scrolls the active tab into view again on %s',
    async (callback) => {
      await setup('/three')
      const [options] = Array.from(scrollbars.instances.values())
      scrollbars.viewport.scrollLeft = 0
      ;(options.callbacks?.[callback] as (() => void) | undefined)?.()
      expect(scrollbars.viewport.scrollLeft).toBe(150)
    },
  )

  it('does not scroll without an active tab', async () => {
    await setup('/other')
    expect(scrollbars.viewport.scrollLeft).toBe(0)
  })

  it('does not scroll when tabs wrap', async () => {
    await setup('/three', { overflow: 'wrap' })
    expect(scrollbars.viewport.scrollLeft).toBe(0)
  })
})
