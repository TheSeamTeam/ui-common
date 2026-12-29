import { Component, viewChild } from '@angular/core'
import { ComponentFixture, TestBed, waitForAsync } from '@angular/core/testing'

import { TheSeamIconModule } from '@theseam/ui-common/icon'

import { MenuItemComponent } from './menu-item.component'
import { TheSeamMenuModule } from './menu.module'

@Component({
  template: `
    <button seamMenuItem badgeText="3">
      Fit
      <strong>Header</strong> Text
    </button>
  `,
  imports: [TheSeamMenuModule],
})
class LabelHostComponent {
  readonly item = viewChild.required(MenuItemComponent)
}

describe('MenuItemComponent', () => {
  let component: MenuItemComponent
  let fixture: ComponentFixture<MenuItemComponent>

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      declarations: [MenuItemComponent],
      imports: [TheSeamIconModule],
      teardown: { destroyAfterEach: false },
    }).compileComponents()
  }))

  beforeEach(() => {
    fixture = TestBed.createComponent(MenuItemComponent)
    component = fixture.componentInstance
    fixture.detectChanges()
  })

  it('should create', () => {
    expect(component).toBeTruthy()
  })
})

describe('MenuItemComponent getLabel', () => {
  it('should return the content text without the badge', () => {
    const fixture = TestBed.createComponent(LabelHostComponent)
    fixture.detectChanges()

    expect(fixture.componentInstance.item().getLabel()).toBe('Fit Header Text')
  })
})
