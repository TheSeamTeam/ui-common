import { Component } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { provideNoopAnimations } from '@angular/platform-browser/animations'

import { TheSeamMenuModule } from './menu.module'

@Component({
  template: `
    <seam-menu #menu><button seamMenuItem>Item</button></seam-menu>
    <button class="trigger" [seamMenuToggle]="menu">Toggle</button>
  `,
  imports: [TheSeamMenuModule],
})
class HostComponent {}

describe('MenuToggleDirective', () => {
  it('should open the menu on click and close it on escape', () => {
    TestBed.configureTestingModule({ providers: [provideNoopAnimations()] })
    const fixture = TestBed.createComponent(HostComponent)
    fixture.detectChanges()
    const trigger: HTMLElement = fixture.nativeElement.querySelector('.trigger')
    expect(document.querySelector('[role="menu"]')).toBeNull()

    trigger.click()
    fixture.detectChanges()
    expect(document.querySelector('[role="menu"]')).not.toBeNull()
    expect(trigger.getAttribute('aria-expanded')).toBe('true')

    document.activeElement?.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'Escape',
        keyCode: 27,
        bubbles: true,
      }),
    )
    fixture.detectChanges()
    expect(document.querySelector('[role="menu"]')).toBeNull()
    expect(trigger.getAttribute('aria-expanded')).toBeNull()
  })
})
