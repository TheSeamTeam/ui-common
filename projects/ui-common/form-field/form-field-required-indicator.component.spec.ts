import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed'
import { Component } from '@angular/core'
import { ComponentFixture, TestBed } from '@angular/core/testing'

import { TheSeamFormFieldModule } from './form-field.module'
import { TheSeamFormFieldRequiredIndicatorHarness } from './testing'

// The sensor polls forever in jsdom, because elements never have a size, which
// keeps harnesses waiting for the fixture to be stable.
jest.mock('css-element-queries', () => ({
  ResizeSensor: class {
    detach() {}
  },
}))

@Component({ template: '', imports: [TheSeamFormFieldModule] })
class HostComponent {
  value: any
}

describe('FormFieldRequiredIndicatorComponent', () => {
  let fixture: ComponentFixture<HostComponent>

  async function render(template: string, value?: any) {
    TestBed.overrideComponent(HostComponent, { set: { template } })
    fixture = TestBed.createComponent(HostComponent)
    update(value)
    return TestbedHarnessEnvironment.loader(fixture).getHarness(
      TheSeamFormFieldRequiredIndicatorHarness,
    )
  }

  function update(value: any) {
    fixture.componentInstance.value = value
    fixture.changeDetectorRef.markForCheck()
    fixture.detectChanges()
  }

  it('is hidden by default', async () => {
    const indicator = await render(
      `<seam-form-field-required-indicator></seam-form-field-required-indicator>`,
    )
    expect(await indicator.isIndicatorVisible()).toBe(false)
  })

  it('is shown when required has no value', async () => {
    const indicator = await render(
      `<seam-form-field-required-indicator required></seam-form-field-required-indicator>`,
    )
    expect(await indicator.isIndicatorVisible()).toBe(true)
  })

  it('follows its own input outside of a form field', async () => {
    const indicator = await render(
      `<seam-form-field-required-indicator [required]="value"></seam-form-field-required-indicator>`,
      true,
    )
    expect(await indicator.isIndicatorVisible()).toBe(true)
    update(false)
    expect(await indicator.isIndicatorVisible()).toBe(false)
  })

  it('follows its own input in a form field without a seamInput', async () => {
    const indicator = await render(
      `<seam-form-field>
        <ng-template seamFormFieldLabelTpl>
          <seam-form-field-required-indicator [required]="value"></seam-form-field-required-indicator>
        </ng-template>
      </seam-form-field>`,
      true,
    )
    expect(await indicator.isIndicatorVisible()).toBe(true)
    update(false)
    expect(await indicator.isIndicatorVisible()).toBe(false)
  })

  it('follows the input of the form field over its own', async () => {
    const indicator = await render(
      `<seam-form-field>
        <ng-template seamFormFieldLabelTpl>
          <seam-form-field-required-indicator required></seam-form-field-required-indicator>
        </ng-template>
        <input seamInput [required]="value">
      </seam-form-field>`,
      false,
    )
    expect(await indicator.isIndicatorVisible()).toBe(false)
    update(true)
    expect(await indicator.isIndicatorVisible()).toBe(true)
  })
})
