import { Location } from '@angular/common'
import { provideLocationMocks } from '@angular/common/testing'
import {
  ChangeDetectionStrategy,
  Component,
  signal,
  viewChild,
} from '@angular/core'
import { TestBed } from '@angular/core/testing'
import {
  IsActiveMatchOptions,
  NavigationEnd,
  provideRouter,
  Router,
  RouterLink,
  RouterOutlet,
} from '@angular/router'
import { RouterTestingHarness } from '@angular/router/testing'
import { filter, firstValueFrom } from 'rxjs'

import { TheSeamTabsLayoutComponent } from '../tabs-layout/tabs-layout.component'
import { TheSeamTabsPanelDirective } from '../tabs-layout/tabs-panel.directive'
import { TheSeamRoutedTabDirective } from './routed-tab.directive'
import { TheSeamRoutedTabsComponent } from './routed-tabs.component'

const EXACT_PATH: IsActiveMatchOptions = {
  paths: 'exact',
  queryParams: 'ignored',
  matrixParams: 'ignored',
  fragment: 'ignored',
}

@Component({ template: '', changeDetection: ChangeDetectionStrategy.OnPush })
class TestPageComponent {}

@Component({
  imports: [
    RouterLink,
    RouterOutlet,
    TheSeamRoutedTabDirective,
    TheSeamRoutedTabsComponent,
    TheSeamTabsLayoutComponent,
    TheSeamTabsPanelDirective,
  ],
  template: `
    <seam-tabs-layout>
      <nav seamRoutedTabs aria-label="Profile">
        <a
          seamRoutedTab
          routerLink="./"
          [routerLinkActiveOptions]="overviewOptions()"
          >Overview</a
        >
        <a seamRoutedTab #security="seamRoutedTab" routerLink="security"
          >Security</a
        >
        @if (showLogo()) {
          <a seamRoutedTab [routerLink]="logoLink()">Logo</a>
        }
      </nav>
      <div seamTabsPanel><router-outlet /></div>
    </seam-tabs-layout>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class TestProfileComponent {
  readonly overviewOptions = signal<{ exact: boolean } | IsActiveMatchOptions>(
    EXACT_PATH,
  )
  readonly showLogo = signal(true)
  readonly logoLink = signal<string | null>('logo')
  readonly security = viewChild.required<TheSeamRoutedTabDirective>('security')
}

let canLeaveSecurity = true

describe('TheSeamRoutedTabDirective', () => {
  let harness: RouterTestingHarness
  let page: TestProfileComponent

  beforeEach(() => {
    canLeaveSecurity = true
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          {
            path: 'profile',
            component: TestProfileComponent,
            children: [
              { path: '', pathMatch: 'full', component: TestPageComponent },
              {
                path: 'security',
                canDeactivate: [() => canLeaveSecurity],
                children: [
                  { path: '', component: TestPageComponent },
                  { path: 'history', component: TestPageComponent },
                ],
              },
              { path: 'logo', component: TestPageComponent },
              { path: 'other', component: TestPageComponent },
            ],
          },
        ]),
        provideLocationMocks(),
      ],
    })
  })

  async function load(url: string) {
    harness = await RouterTestingHarness.create()
    // Makes the router follow Back, as it does in a bootstrapped application.
    TestBed.inject(Router).setUpLocationChangeListener()
    page = await harness.navigateByUrl(url, TestProfileComponent)
    await settle()
  }

  async function settle() {
    await harness.fixture.whenStable()
    harness.detectChanges()
  }

  function tab(label: string): HTMLAnchorElement {
    const links = Array.from(
      harness.routeNativeElement!.querySelectorAll<HTMLAnchorElement>(
        'a[seamRoutedTab]',
      ),
    )
    const link = links.find((l) => l.textContent?.trim() === label)
    if (!link) {
      throw new Error(`No tab labelled '${label}'`)
    }
    return link
  }

  function activeTabs(): string[] {
    const links = Array.from(
      harness.routeNativeElement!.querySelectorAll('a[seamRoutedTab]'),
    )
    const labels = (matches: Element[]) =>
      matches.map((l) => l.textContent!.trim())
    const byClass = labels(
      links.filter((l) => l.classList.contains('seam-tabs__tab--active')),
    )
    const byAria = labels(
      links.filter((l) => l.getAttribute('aria-current') === 'page'),
    )
    expect(byAria).toEqual(byClass)
    return byClass
  }

  async function click(label: string) {
    tab(label).click()
    await settle()
  }

  it('is active when the page is loaded at its route', async () => {
    await load('/profile/security')
    expect(activeTabs()).toEqual(['Security'])
    expect(page.security().isActive()).toBe(true)
  })

  it('navigates and becomes active when clicked', async () => {
    await load('/profile/security')
    await click('Logo')
    expect(TestBed.inject(Router).url).toBe('/profile/logo')
    expect(activeTabs()).toEqual(['Logo'])
    expect(page.security().isActive()).toBe(false)
  })

  it('follows Back', async () => {
    await load('/profile/security')
    await click('Logo')
    // The router handles Back in a timeout, so wait for its navigation.
    const navigated = firstValueFrom(
      TestBed.inject(Router).events.pipe(
        filter((event) => event instanceof NavigationEnd),
      ),
    )
    TestBed.inject(Location).back()
    await navigated
    await settle()
    expect(TestBed.inject(Router).url).toBe('/profile/security')
    expect(activeTabs()).toEqual(['Security'])
  })

  it('stays active on a child route', async () => {
    await load('/profile/security/history')
    expect(activeTabs()).toEqual(['Security'])
  })

  it('matches sibling routes when a parent-route tab is not exact', async () => {
    await load('/profile/security')
    page.overviewOptions.set({ exact: false })
    await settle()
    await settle()
    expect(activeTabs()).toEqual(['Overview', 'Security'])
  })

  it('ignores sibling routes when a parent-route tab is exact', async () => {
    await load('/profile/security')
    expect(activeTabs()).not.toContain('Overview')
  })

  it('keeps an exact path match when the URL has query params', async () => {
    await load('/profile?page=2')
    expect(activeTabs()).toEqual(['Overview'])
  })

  it('has no active tab when no tab matches the URL', async () => {
    await load('/profile/other')
    expect(activeTabs()).toEqual([])
  })

  it('is active when it renders after its route was opened', async () => {
    await load('/profile/security')
    page.showLogo.set(false)
    await settle()
    await harness.navigateByUrl('/profile/logo')
    await settle()
    expect(activeTabs()).toEqual([])

    page.showLogo.set(true)
    await settle()
    await settle()
    expect(activeTabs()).toEqual(['Logo'])
  })

  it('leaves the current tab active when a guard blocks navigation', async () => {
    await load('/profile/security')
    canLeaveSecurity = false
    await click('Logo')
    expect(TestBed.inject(Router).url).toBe('/profile/security')
    expect(activeTabs()).toEqual(['Security'])
  })

  it('is disabled while its link is null', async () => {
    await load('/profile/security')
    page.logoLink.set(null)
    await settle()

    expect(tab('Logo').hasAttribute('href')).toBe(false)
    expect(tab('Logo').getAttribute('aria-disabled')).toBe('true')
    expect(tab('Logo').classList).toContain('seam-tabs__tab--disabled')
    await click('Logo')
    expect(activeTabs()).toEqual(['Security'])

    page.logoLink.set('logo')
    await settle()

    expect(tab('Logo').getAttribute('href')).toBe('/profile/logo')
    expect(tab('Logo').hasAttribute('aria-disabled')).toBe(false)
    expect(tab('Logo').classList).not.toContain('seam-tabs__tab--disabled')
    await click('Logo')
    expect(activeTabs()).toEqual(['Logo'])
  })
})
