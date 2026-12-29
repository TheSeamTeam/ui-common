import { NgIf } from '@angular/common'
import { Component, signal, viewChild } from '@angular/core'
import {
  ComponentFixture,
  fakeAsync,
  TestBed,
  tick,
} from '@angular/core/testing'
import { provideNoopAnimations } from '@angular/platform-browser/animations'

import { MenuItemComponent } from './menu-item.component'
import { MenuToggleDirective } from './menu-toggle.directive'
import { MenuComponent } from './menu.component'
import { TheSeamMenuModule } from './menu.module'

@Component({
  template: `
    <seam-menu #menu>
      @if (showLeading()) {
        <button seamMenuItem>Leading</button>
      }
      <button seamMenuItem>Alpha</button>
      @if (showConditional()) {
        <button seamMenuItem>Bravo 1</button>
      }
      <button seamMenuItem>Charlie</button>
      <button seamMenuItem *ngIf="showNgIf()">Bravo 2</button>
      <button seamMenuItem>Delta</button>
    </seam-menu>
    <button [seamMenuToggle]="menu" #toggle="seamMenuToggle">Toggle</button>
  `,
  imports: [TheSeamMenuModule, NgIf],
})
class ConditionalItemsHostComponent {
  readonly showLeading = signal(false)
  readonly showConditional = signal(true)
  readonly showNgIf = signal(true)
  readonly toggle = viewChild.required<MenuToggleDirective>('toggle')
}

@Component({
  template: `
    <seam-menu #menu>
      <button seamMenuItem>Parent 1</button>
      <button seamMenuItem [seamMenuToggle]="nested">Parent 2</button>
      <seam-menu #nested>
        <button seamMenuItem>Nested 1</button>
        @if (true) {
          <button seamMenuItem>Nested 2</button>
        }
        <button seamMenuItem>Nested 3</button>
      </seam-menu>
      <button seamMenuItem>Parent 3</button>
    </seam-menu>
    <button [seamMenuToggle]="menu" #toggle="seamMenuToggle">Toggle</button>
  `,
  imports: [TheSeamMenuModule],
})
class NestedMenuHostComponent {
  readonly toggle = viewChild.required<MenuToggleDirective>('toggle')
}

const KEYS = {
  ArrowDown: 40,
  ArrowUp: 38,
  ArrowRight: 39,
  Home: 36,
  End: 35,
} as const

/** Dispatches a key on the focused element and returns the newly focused text. */
function press(key: keyof typeof KEYS): string {
  document.activeElement?.dispatchEvent(
    new KeyboardEvent('keydown', {
      key,
      keyCode: KEYS[key],
      bubbles: true,
      cancelable: true,
    }),
  )
  return focusedText()
}

function focusedText(): string {
  return document.activeElement?.textContent?.trim() ?? ''
}

function pressTimes(key: keyof typeof KEYS, times: number): string[] {
  return Array.from({ length: times }, () => press(key))
}

function openMenu<T extends { toggle: () => MenuToggleDirective }>(
  host: new () => T,
  setup?: (component: T) => void,
): ComponentFixture<T> {
  const fixture = TestBed.createComponent(host)
  setup?.(fixture.componentInstance)
  fixture.detectChanges()
  fixture.componentInstance.toggle().openMenu()
  fixture.detectChanges()
  return fixture
}

describe('MenuComponent', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [TheSeamMenuModule],
      providers: [provideNoopAnimations()],
    })
  })

  afterEach(() => {
    jest.restoreAllMocks()
  })

  it('should create', () => {
    const fixture = TestBed.createComponent(MenuComponent)
    fixture.detectChanges()
    expect(fixture.componentInstance).toBeTruthy()
  })

  describe('keyboard order with conditional items', () => {
    it('should follow page order with the down arrow', () => {
      openMenu(ConditionalItemsHostComponent)

      expect(focusedText()).toBe('Alpha')
      expect(pressTimes('ArrowDown', 5)).toEqual([
        'Bravo 1',
        'Charlie',
        'Bravo 2',
        'Delta',
        'Alpha',
      ])
    })

    it('should follow page order with the up arrow', () => {
      openMenu(ConditionalItemsHostComponent)

      expect(pressTimes('ArrowUp', 5)).toEqual([
        'Delta',
        'Bravo 2',
        'Charlie',
        'Bravo 1',
        'Alpha',
      ])
    })

    it('should focus the first item on the page when opened', () => {
      openMenu(ConditionalItemsHostComponent, (c) => c.showLeading.set(true))

      expect(focusedText()).toBe('Leading')
    })

    it('should move to the first and last items on the page with Home and End', () => {
      openMenu(ConditionalItemsHostComponent, (c) => c.showLeading.set(true))

      expect(press('End')).toBe('Delta')
      expect(press('Home')).toBe('Leading')
    })

    it('should search in page order with typeahead', fakeAsync(() => {
      // `getLabel()` only reads direct text nodes of the host, but the item template
      // wraps its content, so it always returns an empty string. It is stubbed here to
      // test the search order on its own.
      jest
        .spyOn(MenuItemComponent.prototype, 'getLabel')
        .mockImplementation(function (this: MenuItemComponent) {
          return this._getHostElement().textContent?.trim() ?? ''
        })
      const fixture = openMenu(ConditionalItemsHostComponent, (c) =>
        c.showConditional.set(false),
      )
      // Registers "Bravo 1" after "Bravo 2", which it precedes on the page.
      fixture.componentInstance.showConditional.set(true)
      fixture.detectChanges()

      document.activeElement?.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'b', keyCode: 66, bubbles: true }),
      )
      tick(200)

      expect(focusedText()).toBe('Bravo 1')
    }))
  })

  describe('items changing while open', () => {
    it('should include an item that appears in its page position', () => {
      const fixture = openMenu(ConditionalItemsHostComponent, (c) =>
        c.showConditional.set(false),
      )
      fixture.componentInstance.showConditional.set(true)
      fixture.detectChanges()

      expect(focusedText()).toBe('Alpha')
      expect(pressTimes('ArrowDown', 2)).toEqual(['Bravo 1', 'Charlie'])
    })

    it('should continue from the focused item when an item appears before it', () => {
      const fixture = openMenu(ConditionalItemsHostComponent, (c) =>
        c.showConditional.set(false),
      )
      expect(press('ArrowDown')).toBe('Charlie')

      fixture.componentInstance.showConditional.set(true)
      fixture.detectChanges()

      expect(focusedText()).toBe('Charlie')
      expect(press('ArrowDown')).toBe('Bravo 2')
    })

    it('should continue from the focused item when an item before it is removed', () => {
      const fixture = openMenu(ConditionalItemsHostComponent)
      expect(press('End')).toBe('Delta')

      fixture.componentInstance.showConditional.set(false)
      fixture.detectChanges()

      expect(press('ArrowUp')).toBe('Bravo 2')
    })
  })

  it("should keep a nested menu's items out of the parent menu", () => {
    openMenu(NestedMenuHostComponent)

    expect(focusedText()).toBe('Parent 1')
    expect(pressTimes('ArrowDown', 3)).toEqual([
      'Parent 2',
      'Parent 3',
      'Parent 1',
    ])

    press('ArrowDown')
    expect(press('ArrowRight')).toBe('Nested 1')
    expect(pressTimes('ArrowDown', 3)).toEqual([
      'Nested 2',
      'Nested 3',
      'Nested 1',
    ])
  })
})
