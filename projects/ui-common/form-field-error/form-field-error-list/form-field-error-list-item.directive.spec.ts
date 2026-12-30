import { Component, viewChild } from '@angular/core'
import { TestBed } from '@angular/core/testing'

import { TheSeamFormFieldErrorModule } from '../form-field-error.module'
import { FormFieldErrorListItemDirective } from './form-field-error-list-item.directive'

@Component({
  template: `<ng-template
    seamFormFieldErrorListItem
    validatorName="required"
  />`,
  imports: [TheSeamFormFieldErrorModule],
})
class HostComponent {
  readonly item = viewChild.required(FormFieldErrorListItemDirective)
}

describe('FormFieldErrorListItemDirective', () => {
  it('exposes the template and validator name', () => {
    const fixture = TestBed.createComponent(HostComponent)
    fixture.detectChanges()
    const item = fixture.componentInstance.item()
    expect(item.validatorName()).toBe('required')
    expect(item.template).toBeDefined()
  })
})
