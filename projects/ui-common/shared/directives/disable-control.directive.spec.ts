import { Component, DebugElement } from '@angular/core'
import { ComponentFixture, TestBed, waitForAsync } from '@angular/core/testing'
import {
  UntypedFormControl,
  UntypedFormGroup,
  ReactiveFormsModule,
} from '@angular/forms'
import { By } from '@angular/platform-browser'
import { TheSeamDisableControlDirective } from './disable-control.directive'

@Component({
  imports: [ReactiveFormsModule, TheSeamDisableControlDirective],
  template: `<form [formGroup]="testGroup">
    <input
      type="text"
      formControlName="testControl"
      id="testControl"
      [seamDisableControl]="mode"
    />
  </form>`,
})
class TestDisableControlComponent {
  testGroup = new UntypedFormGroup({
    testControl: new UntypedFormControl(['']),
  })
  mode = true
}

describe('TheSeamDisableControlDirective', () => {
  let component: TestDisableControlComponent
  let fixture: ComponentFixture<TestDisableControlComponent>
  let controlInput: DebugElement

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      imports: [TestDisableControlComponent],
      teardown: { destroyAfterEach: false },
    }).compileComponents()
  }))

  beforeEach(() => {
    fixture = TestBed.createComponent(TestDisableControlComponent)
    component = fixture.componentInstance
    controlInput = fixture.debugElement.query(By.css('input#testControl'))
    fixture.detectChanges()
  })

  // TODO: Fails because of a problem in the directive, not the test. With
  // `formControlName`, `NgControl.control` is not set until after the first
  // `seamDisableControl` value is received, so the initial value is ignored.
  it.skip('input should be disabled', () => {
    expect(controlInput.nativeElement.disabled).toBe(true)
  })
})
