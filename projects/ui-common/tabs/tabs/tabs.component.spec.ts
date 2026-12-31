import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  signal,
  Type,
  viewChild,
} from '@angular/core'
import { ComponentFixture, TestBed } from '@angular/core/testing'

import { TheSeamTabsDirection } from '../tabs-config'
import { TheSeamTabsLayoutComponent } from '../tabs-layout/tabs-layout.component'
import { TheSeamTabsPanelDirective } from '../tabs-layout/tabs-panel.directive'
import { TheSeamTabContentDirective } from './tab-content.directive'
import { TheSeamTabDirective } from './tab.directive'
import { TheSeamTabChangeEvent, TheSeamTabsComponent } from './tabs.component'

let log: string[] = []

@Component({
  selector: 'seam-test-a',
  template: 'Content A',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class TestAComponent implements OnDestroy {
  constructor() {
    log.push('create a')
  }
  ngOnDestroy() {
    log.push('destroy a')
  }
}

@Component({
  selector: 'seam-test-b',
  template: 'Content B',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class TestBComponent implements OnDestroy {
  constructor() {
    log.push('create b')
  }
  ngOnDestroy() {
    log.push('destroy b')
  }
}

const IMPORTS = [
  TestAComponent,
  TestBComponent,
  TheSeamTabContentDirective,
  TheSeamTabDirective,
  TheSeamTabsComponent,
  TheSeamTabsLayoutComponent,
  TheSeamTabsPanelDirective,
]

@Component({
  imports: IMPORTS,
  template: `
    <seam-tabs-layout [direction]="direction()">
      <div
        seamTabs
        [activeTab]="activeTab()"
        (activeTabChange)="names.push($event)"
        (tabChange)="events.push($event)"
      >
        @if (showFirst()) {
          <button seamTab="first">First</button>
        }
        <button seamTab="a" [disabled]="aDisabled()">A</button>
        @if (showB()) {
          <button seamTab="b"><span>B</span></button>
        }
        <button seamTab="c">C</button>
      </div>
      <div seamTabsPanel>
        <seam-test-a *seamTabContent="'a'" />
        <seam-test-b *seamTabContent="'b'" />
        <p *seamTabContent="'c'">Content C</p>
      </div>
    </seam-tabs-layout>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class TestTabsComponent {
  readonly direction = signal<TheSeamTabsDirection>('horizontal')
  readonly activeTab = signal<string | null | undefined>(undefined)
  readonly showFirst = signal(false)
  readonly aDisabled = signal(false)
  readonly showB = signal(true)
  readonly names: string[] = []
  readonly events: TheSeamTabChangeEvent[] = []
  readonly tabs = viewChild.required(TheSeamTabsComponent)
}

@Component({
  imports: IMPORTS,
  template: `
    {{ tab }}
    <seam-tabs-layout>
      <div seamTabs [(activeTab)]="tab">
        <button seamTab="a">A</button>
        @if (showB()) {
          <button seamTab="b">B</button>
        }
      </div>
      <div seamTabsPanel>
        <seam-test-a *seamTabContent="'a'" />
        <seam-test-b *seamTabContent="'b'" />
      </div>
    </seam-tabs-layout>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class TestTwoWayComponent {
  tab = 'b'
  readonly showB = signal(true)
}

@Component({
  imports: IMPORTS,
  template: `
    <seam-tabs-layout>
      <div seamTabs [activeTab]="activeTab()" (tabChange)="events.push($event)">
        @for (name of names(); track name) {
          <button [seamTab]="name">{{ name }}</button>
        }
      </div>
      <div seamTabsPanel>
        @for (name of names(); track name) {
          <p *seamTabContent="name">Content {{ name }}</p>
        }
      </div>
    </seam-tabs-layout>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class TestForComponent {
  readonly activeTab = signal<string | undefined>(undefined)
  readonly names = signal<string[]>(['x', 'y'])
  readonly events: TheSeamTabChangeEvent[] = []
}

@Component({
  imports: IMPORTS,
  template: `
    <seam-tabs-layout>
      <div seamTabs [(activeTab)]="tab">
        @for (name of names(); track name) {
          <button #t="seamTab" [seamTab]="name" [class.on]="t.isActive()">
            {{ name }}
          </button>
        }
      </div>
      <div seamTabsPanel></div>
    </seam-tabs-layout>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class TestTwoWayForComponent {
  readonly tab = signal('y')
  readonly names = signal<string[]>(['x', 'y'])
}

@Component({
  imports: IMPORTS,
  template: `
    <seam-tabs-layout direction="vertical">
      <div id="outer" seamTabs>
        <button seamTab="a">A</button>
        <button seamTab="b">B</button>
      </div>
      <div seamTabsPanel id="outer-panel">
        <seam-tabs-layout *seamTabContent="'a'">
          <div id="inner" seamTabs>
            <button seamTab="b">Inner B</button>
            <button seamTab="a">Inner A</button>
          </div>
          <div seamTabsPanel id="inner-panel">
            <p *seamTabContent="'a'">Inner content A</p>
            <p *seamTabContent="'b'">Inner content B</p>
          </div>
        </seam-tabs-layout>
        <p *seamTabContent="'b'">Outer content B</p>
      </div>
    </seam-tabs-layout>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class TestNestedComponent {}

@Component({
  imports: IMPORTS,
  template: `
    <seam-tabs-layout>
      <div seamTabsPanel id="own" role="region" aria-labelledby="heading"></div>
    </seam-tabs-layout>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class TestPanelOnlyComponent {}

@Component({
  imports: IMPORTS,
  template: `
    <seam-tabs-layout>
      <div
        seamTabsPanel
        [attr.id]="value"
        [attr.role]="value"
        [attr.aria-labelledby]="value"
      ></div>
    </seam-tabs-layout>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class TestBoundPanelComponent {
  readonly value = 'bound'
}

@Component({
  imports: IMPORTS,
  template: `
    <seam-tabs-layout>
      @if (showTabs()) {
        <div seamTabs><button seamTab="a">A</button></div>
      }
      <div seamTabsPanel [id]="'bound'" role="region"></div>
    </seam-tabs-layout>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class TestOptionalTabsComponent {
  readonly showTabs = signal(true)
}

describe('TheSeamTabsComponent', () => {
  beforeEach(() => {
    log = []
  })

  function create<T>(type: Type<T>): ComponentFixture<T> {
    const created = TestBed.createComponent(type)
    // Some tests need real focus.
    document.body.appendChild(created.nativeElement)
    return created
  }

  function buttons(
    fixture: ComponentFixture<unknown>,
    scope = '',
  ): HTMLButtonElement[] {
    return Array.from(
      fixture.nativeElement.querySelectorAll(`${scope} button`.trim()),
    )
  }

  function button(fixture: ComponentFixture<unknown>, label: string) {
    return buttons(fixture).find((b) => b.textContent?.trim() === label)!
  }

  function panelText(fixture: ComponentFixture<unknown>, selector?: string) {
    return fixture.nativeElement
      .querySelector(selector ?? '[seamTabsPanel]')
      .textContent.trim()
  }

  function setup(init: (host: TestTabsComponent) => void = () => undefined) {
    const fixture = create(TestTabsComponent)
    const host = fixture.componentInstance
    init(host)
    fixture.detectChanges()
    const pick = (label: string) => {
      button(fixture, label).click()
      fixture.detectChanges()
    }
    const update = (change: () => void) => {
      change()
      fixture.detectChanges()
    }
    return { fixture, host, pick, update }
  }

  describe('active tab', () => {
    it('is the first tab by default, without emitting', () => {
      const { fixture, host } = setup()
      expect(panelText(fixture)).toBe('Content A')
      expect(host.tabs().currentTab()).toBe('a')
      expect(host.names).toEqual([])
      expect(host.events).toEqual([])
    })

    it('skips a disabled tab for the default', () => {
      const { host } = setup((h) => h.aDisabled.set(true))
      expect(host.tabs().currentTab()).toBe('b')
    })

    it('is the tab named by the input, even when it is disabled', () => {
      const { host } = setup((h) => {
        h.aDisabled.set(true)
        h.activeTab.set('a')
      })
      expect(host.tabs().currentTab()).toBe('a')
    })

    it('falls back to the first tab for an unknown name', () => {
      const { host } = setup((h) => h.activeTab.set('unknown'))
      expect(host.tabs().currentTab()).toBe('a')
    })

    it('changes when the user picks a tab', () => {
      const { fixture, host, pick } = setup()
      pick('B')
      expect(panelText(fixture)).toBe('Content B')
      expect(host.names).toEqual(['b'])
      expect(host.events).toEqual([
        { name: 'b', previousName: 'a', source: 'user' },
      ])
    })

    it('does not emit when the active tab is picked again', () => {
      const { host, pick } = setup()
      pick('A')
      expect(host.events).toEqual([])
    })

    it('cannot be a disabled tab picked by the user', () => {
      const { host, pick } = setup((h) => {
        h.activeTab.set('c')
        h.aDisabled.set(true)
      })
      pick('A')
      expect(host.tabs().currentTab()).toBe('c')
    })

    it('changes when the page changes the input', () => {
      const { host, update } = setup()
      update(() => host.activeTab.set('b'))
      expect(host.names).toEqual(['b'])
      expect(host.events).toEqual([
        { name: 'b', previousName: 'a', source: 'page' },
      ])
    })

    it.each([undefined, null, 'unknown'])(
      'falls back when the input changes to %s',
      (value) => {
        const { host, update } = setup((h) => h.activeTab.set('b'))
        update(() => host.activeTab.set(value))
        expect(host.events).toEqual([
          { name: 'a', previousName: 'b', source: 'fallback' },
        ])
      },
    )

    it('falls back when it is removed, and stays when it returns', () => {
      const { host, update } = setup((h) => h.activeTab.set('b'))
      update(() => host.showB.set(false))
      expect(host.events).toEqual([
        { name: 'a', previousName: 'b', source: 'fallback' },
      ])
      update(() => host.showB.set(true))
      expect(host.tabs().currentTab()).toBe('a')
      expect(host.events).toHaveLength(1)
    })

    it('becomes the named tab when that is added later', () => {
      const { host, update } = setup((h) => {
        h.showB.set(false)
        h.activeTab.set('b')
      })
      expect(host.tabs().currentTab()).toBe('a')
      update(() => host.showB.set(true))
      expect(host.events).toEqual([
        { name: 'b', previousName: 'a', source: 'page' },
      ])
    })

    it('ignores a named tab added after the user picked another', () => {
      const { host, pick, update } = setup((h) => {
        h.showB.set(false)
        h.activeTab.set('b')
      })
      pick('C')
      update(() => host.showB.set(true))
      expect(host.tabs().currentTab()).toBe('c')
    })

    it('ignores a named tab added after the user picked the shown one', () => {
      const { host, pick, update } = setup((h) => {
        h.showB.set(false)
        h.activeTab.set('b')
      })
      pick('A')
      update(() => host.showB.set(true))
      expect(host.tabs().currentTab()).toBe('a')
    })

    it('stays when a tab is added before it, or it is disabled', () => {
      const { host, update } = setup()
      update(() => host.showFirst.set(true))
      expect(host.tabs().currentTab()).toBe('a')
      update(() => host.aDisabled.set(true))
      expect(host.tabs().currentTab()).toBe('a')
      expect(log).toEqual(['create a'])
    })

    it('is kept when every tab is removed and it returns', () => {
      const fixture = create(TestForComponent)
      const host = fixture.componentInstance
      host.activeTab.set('y')
      fixture.detectChanges()
      host.names.set([])
      fixture.detectChanges()
      host.names.set(['x', 'y'])
      fixture.detectChanges()
      expect(panelText(fixture)).toBe('Content y')
      expect(host.events).toEqual([])
    })

    it('falls back when every tab is removed and it does not return', () => {
      const fixture = create(TestForComponent)
      const host = fixture.componentInstance
      host.activeTab.set('y')
      fixture.detectChanges()
      host.names.set([])
      fixture.detectChanges()
      host.names.set(['x', 'z'])
      fixture.detectChanges()
      expect(host.events).toEqual([
        { name: 'x', previousName: 'y', source: 'fallback' },
      ])
    })

    it('still waits for a named tab after a two-way binding is updated', () => {
      const fixture = create(TestTwoWayForComponent)
      const host = fixture.componentInstance
      fixture.detectChanges()
      host.tab.set('new')
      fixture.detectChanges()
      expect(host.tab()).toBe('x')
      host.names.set(['x', 'y', 'new'])
      fixture.detectChanges()
      expect(host.tab()).toBe('new')
      expect(button(fixture, 'new').classList).toContain('on')
    })

    it('stops waiting when the page names the shown tab itself', () => {
      const { host, update } = setup((h) => {
        h.showB.set(false)
        h.activeTab.set('b')
      })
      update(() => host.activeTab.set('a'))
      update(() => host.showB.set(true))
      expect(host.tabs().currentTab()).toBe('a')
    })

    it('works with a two-way binding to a plain property', () => {
      const fixture = create(TestTwoWayComponent)
      fixture.detectChanges()
      const host = fixture.componentInstance
      expect(panelText(fixture)).toBe('Content B')

      host.showB.set(false)
      fixture.detectChanges()
      expect(host.tab).toBe('a')
      expect(panelText(fixture)).toBe('Content A')

      host.showB.set(true)
      fixture.detectChanges()
      button(fixture, 'B').click()
      fixture.detectChanges()
      expect(host.tab).toBe('b')
    })
  })

  describe('content', () => {
    it('is created on entering and destroyed on leaving', () => {
      const { pick } = setup()
      expect(log).toEqual(['create a'])
      pick('B')
      expect([...log].sort()).toEqual(['create a', 'create b', 'destroy a'])
      pick('C')
      expect(log.slice(-1)).toEqual(['destroy b'])
    })

    it('is only created for a named tab that is in an @if', () => {
      setup((h) => h.activeTab.set('b'))
      expect(log).toEqual(['create b'])
    })

    it('works with tabs from an @for', () => {
      const fixture = create(TestForComponent)
      fixture.detectChanges()
      expect(panelText(fixture)).toBe('Content x')

      fixture.componentInstance.activeTab.set('y')
      fixture.detectChanges()
      expect(panelText(fixture)).toBe('Content y')

      fixture.componentInstance.names.set(['z', 'y'])
      fixture.detectChanges()
      expect(panelText(fixture)).toBe('Content y')

      fixture.componentInstance.names.set([])
      fixture.detectChanges()
      expect(panelText(fixture)).toBe('')
    })

    it('belongs to the nearest layout when nested', () => {
      const fixture = create(TestNestedComponent)
      fixture.detectChanges()
      const inner = fixture.nativeElement.querySelector('#inner')
      expect(inner.classList).toContain('seam-tabs--horizontal')
      expect(panelText(fixture, '#inner-panel')).toBe('Inner content B')

      button(fixture, 'Inner A').click()
      fixture.detectChanges()
      expect(panelText(fixture, '#inner-panel')).toBe('Inner content A')

      buttons(fixture, '#outer')[1].click()
      fixture.detectChanges()
      expect(panelText(fixture, '#outer-panel')).toBe('Outer content B')
    })
  })

  describe('accessibility', () => {
    it('has the roles and relations of tabs', () => {
      const { fixture } = setup()
      const list = fixture.nativeElement.querySelector('[seamTabs]')
      const panel = fixture.nativeElement.querySelector('[seamTabsPanel]')
      const [a, b] = buttons(fixture)
      expect(list.getAttribute('role')).toBe('tablist')
      expect(list.getAttribute('aria-orientation')).toBe('horizontal')
      expect(a.getAttribute('role')).toBe('tab')
      expect(a.type).toBe('button')
      expect(a.getAttribute('aria-selected')).toBe('true')
      expect(b.getAttribute('aria-selected')).toBe('false')
      expect(a.classList).toContain('seam-tabs__tab--active')
      expect(panel.getAttribute('role')).toBe('tabpanel')
      expect(a.id).toBeTruthy()
      expect(panel.getAttribute('aria-labelledby')).toBe(a.id)
      expect(panel.id).toBeTruthy()
      expect(a.getAttribute('aria-controls')).toBe(panel.id)
      expect(b.getAttribute('aria-controls')).toBeNull()
    })

    it('leaves a panel without these tabs as the page wrote it', () => {
      const fixture = create(TestPanelOnlyComponent)
      fixture.detectChanges()
      const panel = fixture.nativeElement.querySelector('[seamTabsPanel]')
      expect(panel.id).toBe('own')
      expect(panel.getAttribute('role')).toBe('region')
      expect(panel.getAttribute('aria-labelledby')).toBe('heading')
    })
  })

  it('leaves bound attributes of a panel without these tabs alone', () => {
    const fixture = create(TestBoundPanelComponent)
    fixture.detectChanges()
    const panel = fixture.nativeElement.querySelector('[seamTabsPanel]')
    expect(panel.id).toBe('bound')
    expect(panel.getAttribute('role')).toBe('bound')
    expect(panel.getAttribute('aria-labelledby')).toBe('bound')
  })

  it('uses a bound panel id, and restores the panel without tabs', () => {
    const fixture = create(TestOptionalTabsComponent)
    fixture.detectChanges()
    const panel = fixture.nativeElement.querySelector('[seamTabsPanel]')
    expect(panel.getAttribute('role')).toBe('tabpanel')
    expect(button(fixture, 'A').getAttribute('aria-controls')).toBe('bound')

    fixture.componentInstance.showTabs.set(false)
    fixture.detectChanges()
    expect(panel.id).toBe('bound')
    expect(panel.getAttribute('role')).toBe('region')
    expect(panel.hasAttribute('aria-labelledby')).toBe(false)
  })

  describe('keyboard', () => {
    function press(key: string, init: KeyboardEventInit = {}) {
      const event = new KeyboardEvent('keydown', {
        key,
        bubbles: true,
        cancelable: true,
        ...init,
      })
      document.activeElement!.dispatchEvent(event)
      return event
    }

    const focused = () => document.activeElement?.textContent?.trim()

    it('moves focus with the arrows, without selecting', () => {
      const { fixture, host } = setup()
      button(fixture, 'A').focus()
      expect(press('ArrowRight').defaultPrevented).toBe(true)
      expect(focused()).toBe('B')
      press('ArrowRight')
      press('ArrowRight')
      expect(focused()).toBe('A')
      press('ArrowLeft')
      expect(focused()).toBe('C')
      expect(press('ArrowDown').defaultPrevented).toBe(false)
      expect(focused()).toBe('C')
      fixture.detectChanges()
      expect(host.tabs().currentTab()).toBe('a')
    })

    it('moves to the ends and skips disabled tabs', () => {
      const { fixture } = setup((h) => h.aDisabled.set(true))
      button(fixture, 'B').focus()
      press('End')
      expect(focused()).toBe('C')
      press('Home')
      expect(focused()).toBe('B')
      press('ArrowLeft')
      expect(focused()).toBe('C')
    })

    it('uses up and down when vertical', () => {
      const { fixture } = setup((h) => h.direction.set('vertical'))
      button(fixture, 'A').focus()
      press('ArrowRight')
      expect(focused()).toBe('A')
      press('ArrowDown')
      expect(focused()).toBe('B')
      press('ArrowUp')
      expect(focused()).toBe('A')
    })

    it('reverses left and right in right-to-left', () => {
      const { fixture } = setup()
      // jsdom doesn't compute it. A story covers `dir` on an ancestor.
      const spy = jest
        .spyOn(window, 'getComputedStyle')
        .mockReturnValue({ direction: 'rtl' } as CSSStyleDeclaration)
      button(fixture, 'A').focus()
      press('ArrowLeft')
      spy.mockRestore()
      expect(focused()).toBe('B')
    })

    it('leaves browser shortcuts alone', () => {
      const { fixture } = setup()
      button(fixture, 'A').focus()
      expect(press('ArrowRight', { altKey: true }).defaultPrevented).toBe(false)
      expect(focused()).toBe('A')
    })

    it('has one tab in the tab order: the focused, or else the active', () => {
      const { fixture } = setup()
      const order = () => buttons(fixture).map((b) => b.tabIndex)
      expect(order()).toEqual([0, -1, -1])
      button(fixture, 'A').focus()
      press('ArrowRight')
      fixture.detectChanges()
      expect(order()).toEqual([-1, 0, -1])
      button(fixture, 'B').blur()
      fixture.detectChanges()
      expect(order()).toEqual([0, -1, -1])
    })

    it('stays reachable when the active tab is disabled', () => {
      const { fixture } = setup((h) => {
        h.aDisabled.set(true)
        h.activeTab.set('a')
      })
      expect(buttons(fixture).map((b) => b.tabIndex)).toEqual([-1, 0, -1])
    })
  })
})
