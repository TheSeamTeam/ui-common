import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed'
import { Component } from '@angular/core'
import { ComponentFixture, TestBed } from '@angular/core/testing'

import { TheSeamFormFieldModule } from './form-field.module'
import { TheSeamFormFieldHarness } from './testing'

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

describe('FormFieldLabelTplDirective', () => {
  let fixture: ComponentFixture<HostComponent>

  async function render(template: string, value?: any) {
    TestBed.overrideComponent(HostComponent, { set: { template } })
    fixture = TestBed.createComponent(HostComponent)
    update(value)
    return TestbedHarnessEnvironment.loader(fixture).getHarness(
      TheSeamFormFieldHarness,
    )
  }

  function update(value: any) {
    fixture.componentInstance.value = value
    fixture.changeDetectorRef.markForCheck()
    fixture.detectChanges()
  }

  it('replaces the label content', async () => {
    const field = await render(`
      <seam-form-field>
        <strong *seamFormFieldLabelTpl>Tax ID:</strong>
        <input seamInput>
      </seam-form-field>`)
    expect(await field.getLabel()).toBe('Tax ID:')
  })

  it('gets the label and required state as context', async () => {
    const field = await render(
      `
      <seam-form-field label="Name">
        <ng-template seamFormFieldLabelTpl let-implicit let-label="label" let-required="required">{{ implicit }}|{{ label }}|{{ required }}</ng-template>
        <input seamInput [required]="value">
      </seam-form-field>`,
      true,
    )
    expect(await field.getLabel()).toBe('Name|Name|true')
    update(false)
    expect(await field.getLabel()).toBe('Name|Name|false')
  })
})
