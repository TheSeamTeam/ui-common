import { Component } from '@angular/core'
import { ComponentFixture, TestBed } from '@angular/core/testing'
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms'

import { TheSeamFormFieldModule } from './form-field.module'

@Component({
  template: '',
  imports: [TheSeamFormFieldModule, ReactiveFormsModule],
})
class HostComponent {
  control = new FormControl('', Validators.required)
  value: any
}

describe('FormFieldErrorDirective', () => {
  let fixture: ComponentFixture<HostComponent>

  /** Renders a touched, empty, required field with the given error template. */
  function render(errorAttributes: string, value?: any) {
    TestBed.overrideComponent(HostComponent, {
      set: {
        template: `
          <seam-form-field>
            <input seamInput [formControl]="control">
            <ng-template ${errorAttributes}>Message</ng-template>
          </seam-form-field>`,
      },
    })
    fixture = TestBed.createComponent(HostComponent)
    fixture.componentInstance.control.markAsTouched()
    update(value)
  }

  function update(value: any) {
    fixture.componentInstance.value = value
    fixture.changeDetectorRef.markForCheck()
    fixture.detectChanges()
  }

  const isShown = () => fixture.nativeElement.textContent.includes('Message')

  it('matches the validator given to the selector', () => {
    render('seamFormFieldError="required"')
    expect(isShown()).toBe(true)
  })

  it('matches the validator given to validatorName', () => {
    render('seamFormFieldError validatorName="required"')
    expect(isShown()).toBe(true)
  })

  it('prefers validatorName over the selector value', () => {
    render('seamFormFieldError="required" validatorName="email"')
    expect(isShown()).toBe(false)
  })

  it('is not shown without a validator name', () => {
    render('seamFormFieldError')
    expect(isShown()).toBe(false)
  })

  it('is not shown when external has no value', () => {
    render('seamFormFieldError="required" external')
    expect(isShown()).toBe(false)
  })

  it('follows changes to the validator name', () => {
    render('[seamFormFieldError]="value"', 'email')
    expect(isShown()).toBe(false)
    update('required')
    expect(isShown()).toBe(true)
  })

  it('follows changes to external', () => {
    render('seamFormFieldError="required" [external]="value"', true)
    expect(isShown()).toBe(false)
    update(false)
    expect(isShown()).toBe(true)
  })
})
