import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed'
import { Component } from '@angular/core'
import { ComponentFixture, TestBed } from '@angular/core/testing'

import { TheSeamFormFieldModule } from './form-field.module'
import { TheSeamFormFieldHarness } from './testing'

@Component({ template: '', imports: [TheSeamFormFieldModule] })
class HostComponent {
  value: any
}

describe('form field help text', () => {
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

  const describedBy = () =>
    fixture.nativeElement
      .querySelector('input')
      .getAttribute('aria-describedby')

  it('describes the input with helpText', async () => {
    const field = await render(
      `<seam-form-field helpText="Some help"><input seamInput></seam-form-field>`,
    )
    expect(await field.getHelpText()).toBe('Some help')
    expect(await field.getHelpTextId()).toMatch(/^seam-help-text-\d+$/)
    expect(describedBy()).toBe(await field.getHelpTextId())
  })

  it('describes the input with a seamFormFieldHelpText template', async () => {
    const field = await render(`
      <seam-form-field helpText="Unused">
        <input seamInput>
        <ng-template seamFormFieldHelpText>From template</ng-template>
      </seam-form-field>`)
    expect(await field.getHelpText()).toBe('From template')
    expect(describedBy()).toBe(await field.getHelpTextId())
  })

  it('uses the given helpTextId', async () => {
    const field = await render(
      `<seam-form-field helpText="Some help" helpTextId="my-help"><input seamInput></seam-form-field>`,
    )
    expect(await field.getHelpTextId()).toBe('my-help')
    expect(describedBy()).toBe('my-help')
  })

  it('stops describing the input when the help text is removed', async () => {
    const field = await render(
      `<seam-form-field [helpText]="value"><input seamInput></seam-form-field>`,
      'Some help',
    )
    expect(describedBy()).not.toBeNull()
    update(null)
    expect(await field.getHelpText()).toBeNull()
    expect(describedBy()).toBeNull()
  })

  it('adds to an aria-describedby attribute from the template', async () => {
    const field = await render(
      `<seam-form-field helpText="Some help"><input seamInput aria-describedby="hint"></seam-form-field>`,
    )
    expect(describedBy()).toBe(`hint ${await field.getHelpTextId()}`)
  })
})
