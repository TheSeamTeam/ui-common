import { HarnessLoader } from '@angular/cdk/testing'
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed'
import { Component, Directive, inject, OnInit } from '@angular/core'
import { ComponentFixture, TestBed } from '@angular/core/testing'
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms'

import { TheSeamCheckboxComponent } from '@theseam/ui-common/checkbox'

import { TheSeamFormFieldComponent } from './form-field.component'
import { TheSeamFormFieldModule } from './form-field.module'
import {
  TheSeamFormFieldHarness,
  TheSeamFormFieldRequiredIndicatorHarness,
} from './testing'

// The sensor polls forever in jsdom, because elements never have a size, which
// keeps harnesses waiting for the fixture to be stable.
jest.mock('css-element-queries', () => ({
  ResizeSensor: class {
    detach() {}
  },
}))

@Directive({ selector: '[noErrorPadding]' })
class NoErrorPaddingDirective implements OnInit {
  private readonly _formField = inject(TheSeamFormFieldComponent)

  ngOnInit() {
    this._formField.numPaddingErrors.set(0)
  }
}

@Component({
  template: '',
  imports: [
    TheSeamFormFieldModule,
    ReactiveFormsModule,
    NoErrorPaddingDirective,
    TheSeamCheckboxComponent,
  ],
})
class HostComponent {
  control = new FormControl('', [Validators.required, Validators.email])
  value: any
}

describe('TheSeamFormFieldComponent', () => {
  let fixture: ComponentFixture<HostComponent>
  let host: HostComponent
  let loader: HarnessLoader

  function render(template: string, value?: any) {
    TestBed.overrideComponent(HostComponent, { set: { template } })
    fixture = TestBed.createComponent(HostComponent)
    host = fixture.componentInstance
    host.value = value
    fixture.detectChanges()
    loader = TestbedHarnessEnvironment.loader(fixture)
  }

  function update(value: any) {
    host.value = value
    fixture.changeDetectorRef.markForCheck()
    fixture.detectChanges()
  }

  const query = <T extends HTMLElement = HTMLElement>(selector: string) =>
    fixture.nativeElement.querySelector(selector) as T | null

  const getFormField = () => loader.getHarness(TheSeamFormFieldHarness)

  const getIndicator = () =>
    loader.getHarness(TheSeamFormFieldRequiredIndicatorHarness)

  describe('label', () => {
    it('is linked to the input', async () => {
      render(
        `<seam-form-field label="Name"><input seamInput></seam-form-field>`,
      )
      expect(await (await getFormField()).getLabel()).toBe('Name')
      expect(query('label')?.getAttribute('for')).toBe(query('input')?.id)
    })

    it('is not rendered without a label', () => {
      render(`<seam-form-field><input seamInput></seam-form-field>`)
      expect(query('label')).toBeNull()
    })

    it('adds labelClass', () => {
      render(
        `<seam-form-field label="Name" labelClass="a b"><input seamInput></seam-form-field>`,
      )
      expect(Array.from(query('label')?.classList ?? []).sort()).toEqual([
        'a',
        'b',
        'control-label',
      ])
    })

    it('has a generated id', () => {
      render(
        `<seam-form-field label="Name"><input seamInput></seam-form-field>`,
      )
      expect(query('label')?.id).toMatch(/^seam-label-\d+$/)
    })

    it('uses the given labelId', () => {
      render(
        `<seam-form-field label="Name" labelId="my-label"><input seamInput></seam-form-field>`,
      )
      expect(query('label')?.id).toBe('my-label')
    })

    it('is linked to an input rendered conditionally', () => {
      render(
        `<seam-form-field label="Name">@if (value) {<input seamInput>}</seam-form-field>`,
        false,
      )
      expect(query('label')?.hasAttribute('for')).toBe(false)
      update(true)
      expect(query('label')?.getAttribute('for')).toBe(query('input')?.id)
    })
  })

  describe('required indicator', () => {
    it('is shown when the input has a required attribute without a value', async () => {
      render(
        `<seam-form-field label="Name"><input seamInput required></seam-form-field>`,
      )
      const indicator = await getIndicator()
      expect(await indicator.isIndicatorVisible()).toBe(true)
      // There is no whitespace, because the spacing is done with css.
      expect(query('label')?.textContent?.trim()).toBe('Name*')
    })

    it('follows the input', async () => {
      render(
        `<seam-form-field label="Name"><input seamInput [required]="value"></seam-form-field>`,
        false,
      )
      const indicator = await getIndicator()
      expect(await indicator.isIndicatorVisible()).toBe(false)
      update(true)
      expect(await indicator.isIndicatorVisible()).toBe(true)
      update(false)
      expect(await indicator.isIndicatorVisible()).toBe(false)
    })
  })

  describe('inline', () => {
    it('is block by default', () => {
      render(`<seam-form-field><input seamInput></seam-form-field>`)
      expect(query('seam-form-field')?.style.display).toBe('block')
      expect(query('.seam-form-field-inline')).toBeNull()
    })

    it('is inline when the attribute has no value', () => {
      render(`<seam-form-field inline><input seamInput></seam-form-field>`)
      expect(query('seam-form-field')?.style.display).toBe('inline-block')
      expect(query('.seam-form-field-inline')).not.toBeNull()
    })
  })

  describe('password', () => {
    it('adds a reveal button to password inputs', () => {
      render(
        `<seam-form-field><input seamInput type="password"></seam-form-field>`,
      )
      expect(query('seam-password-input-reveal')).not.toBeNull()
      expect(query('input')).not.toBeNull()
    })

    it('reveals the password', () => {
      render(
        `<seam-form-field><input seamInput type="password"></seam-form-field>`,
      )
      query('.password-reveal-icon')?.click()
      fixture.detectChanges()
      expect(query<HTMLInputElement>('input')?.type).toBe('text')
    })

    it('does not add a reveal button to other inputs', () => {
      render(`<seam-form-field><input seamInput></seam-form-field>`)
      expect(query('seam-password-input-reveal')).toBeNull()
    })
  })

  describe('errors', () => {
    const errors = () =>
      Array.from<HTMLElement>(
        fixture.nativeElement.querySelectorAll(
          'seam-form-field-error-list > div',
        ),
      ).map((e) => e.textContent?.trim())

    const blur = () => {
      query('input')?.dispatchEvent(new Event('blur'))
      fixture.detectChanges()
    }

    it('shows the matching error once the input is touched', () => {
      render(`
        <seam-form-field>
          <input seamInput [formControl]="control">
          <ng-template seamFormFieldError="required">Required.</ng-template>
          <ng-template seamFormFieldError="email">Bad email.</ng-template>
        </seam-form-field>`)
      expect(errors()).toEqual([])
      blur()
      expect(errors()).toEqual(['Required.'])

      host.control.setValue('nope')
      fixture.detectChanges()
      expect(errors()).toEqual(['Bad email.'])
    })

    it('limits the errors to maxErrors', () => {
      render(`
        <seam-form-field [maxErrors]="1">
          <input seamInput [formControl]="control">
          <ng-template seamFormFieldError="required">One.</ng-template>
          <ng-template seamFormFieldError="required other">Two.</ng-template>
        </seam-form-field>`)
      blur()
      expect(errors()).toEqual(['One.'])
    })

    it('reserves space for numPaddingErrors', () => {
      render(
        `<seam-form-field [numPaddingErrors]="3"><input seamInput [formControl]="control"></seam-form-field>`,
      )
      expect(
        fixture.nativeElement.querySelectorAll('seam-form-field-error').length,
      ).toBe(3)
    })

    it('can have numPaddingErrors set by its content, like seam-toggle-edit does', () => {
      render(`
        <seam-form-field>
          <span noErrorPadding><input seamInput [formControl]="control"></span>
        </seam-form-field>`)
      expect(query('seam-form-field-error-list')).not.toBeNull()
      expect(query('seam-form-field-error')).toBeNull()
    })
  })

  describe('seam-checkbox', () => {
    const nativeInput = () => query<HTMLInputElement>('seam-checkbox input')

    it('is toggled by clicking the form field label', async () => {
      render(
        `<seam-form-field label="Terms"><seam-checkbox seamInput>I agree</seam-checkbox></seam-form-field>`,
      )
      expect(query('label.control-label')?.getAttribute('for')).toBe(
        nativeInput()?.id,
      )
      expect(nativeInput()?.checked).toBe(false)
      await (await getFormField()).clickLabel()
      expect(nativeInput()?.checked).toBe(true)
    })

    it('shows the required indicator', async () => {
      render(
        `<seam-form-field label="Terms"><seam-checkbox seamInput required>I agree</seam-checkbox></seam-form-field>`,
      )
      expect(await (await getIndicator()).isIndicatorVisible()).toBe(true)
    })

    it('shows the required indicator in the label of the checkbox', async () => {
      render(
        `<seam-form-field><seam-checkbox seamInput required>I agree<seam-form-field-required-indicator></seam-form-field-required-indicator></seam-checkbox></seam-form-field>`,
      )
      expect(await (await getIndicator()).isIndicatorVisible()).toBe(true)
    })

    it('describes the native input with the help text', () => {
      render(
        `<seam-form-field [helpText]="value"><seam-checkbox seamInput>I agree</seam-checkbox></seam-form-field>`,
        'Read them first.',
      )
      expect(query('.form-text')?.textContent?.trim()).toBe('Read them first.')
      expect(nativeInput()?.getAttribute('aria-describedby')).toBe(
        query('.form-text')?.id,
      )
      expect(query('seam-checkbox')?.hasAttribute('aria-describedby')).toBe(
        false,
      )
      update(undefined)
      expect(query('.form-text')).toBeNull()
      expect(nativeInput()?.hasAttribute('aria-describedby')).toBe(false)
    })

    it('shows the matching error', () => {
      render(`
        <seam-form-field>
          <seam-checkbox seamInput [formControl]="control">I agree</seam-checkbox>
          <ng-template seamFormFieldError="required">Required.</ng-template>
        </seam-form-field>`)
      host.control.setValidators(Validators.requiredTrue)
      host.control.updateValueAndValidity()
      host.control.markAsTouched()
      fixture.detectChanges()
      expect(
        query('seam-form-field-error-list > div')?.textContent?.trim(),
      ).toBe('Required.')
    })
  })
})
