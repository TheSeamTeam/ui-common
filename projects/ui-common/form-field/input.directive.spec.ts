import { Component, ViewChild } from '@angular/core'
import { ComponentFixture, TestBed } from '@angular/core/testing'
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms'

import { NgSelectModule } from '@ng-select/ng-select'
import { TheSeamCheckboxComponent } from '@theseam/ui-common/checkbox'

import { TheSeamFormFieldModule } from './form-field.module'
import { InputDirective } from './input.directive'

@Component({
  template: '',
  imports: [
    TheSeamFormFieldModule,
    ReactiveFormsModule,
    NgSelectModule,
    TheSeamCheckboxComponent,
  ],
})
class HostComponent {
  @ViewChild(InputDirective) directive!: InputDirective
  control = new FormControl<string | null>('')
  value: any
}

describe('InputDirective', () => {
  let fixture: ComponentFixture<HostComponent>
  let host: HostComponent

  function render<T extends HTMLElement = HTMLInputElement>(
    template: string,
    value?: any,
  ): T {
    TestBed.overrideComponent(HostComponent, { set: { template } })
    fixture = TestBed.createComponent(HostComponent)
    host = fixture.componentInstance
    host.value = value
    fixture.detectChanges()
    return fixture.nativeElement.querySelector('[seamInput]')
  }

  function update(value: any) {
    host.value = value
    fixture.changeDetectorRef.markForCheck()
    fixture.detectChanges()
  }

  describe('required', () => {
    it('is required when the attribute has no value', () => {
      expect(render('<input seamInput required>').required).toBe(true)
    })

    it('is not required by default', () => {
      expect(render('<input seamInput>').required).toBe(false)
    })

    it('treats the string "false" as not required', () => {
      expect(render('<input seamInput required="false">').required).toBe(false)
    })

    it('follows the binding', () => {
      const el = render('<input seamInput [required]="value">', true)
      expect(el.required).toBe(true)
      update(false)
      expect(el.required).toBe(false)
    })
  })

  describe('disabled', () => {
    it('is disabled when the attribute has no value', () => {
      expect(render('<input seamInput disabled>').disabled).toBe(true)
    })

    it('follows the binding', () => {
      const el = render('<input seamInput [disabled]="value">', true)
      expect(el.disabled).toBe(true)
      update(false)
      expect(el.disabled).toBe(false)
    })

    it('follows the form control when there is one', () => {
      const el = render('<input seamInput [formControl]="control">')
      expect(host.directive.disabled).toBe(false)

      host.control.disable()
      fixture.detectChanges()
      expect(host.directive.disabled).toBe(true)
      expect(el.disabled).toBe(true)

      host.control.enable()
      fixture.detectChanges()
      expect(host.directive.disabled).toBe(false)
      expect(el.disabled).toBe(false)
    })
  })

  describe('readonly', () => {
    it('is readonly when the attribute has no value', () => {
      expect(render('<input seamInput readonly>').readOnly).toBe(true)
    })

    it('follows the binding', () => {
      const el = render('<input seamInput [readonly]="value">', true)
      expect(el.readOnly).toBe(true)
      update(false)
      expect(el.readOnly).toBe(false)
    })

    it('leaves a readonly attribute it was not given alone', () => {
      const el = render('<input seamInput [attr.readonly]="value">', 'readonly')
      fixture.detectChanges()
      expect(el.readOnly).toBe(true)
    })
  })

  describe('id', () => {
    it('generates a unique id', () => {
      render('<input seamInput><input seamInput>')
      const [a, b] = fixture.nativeElement.querySelectorAll('input')
      expect(a.id).toMatch(/^lib-input-\d+$/)
      expect(b.id).toMatch(/^lib-input-\d+$/)
      expect(a.id).not.toBe(b.id)
    })

    it('uses the given id, and generates one when it is cleared', () => {
      const el = render('<input seamInput [id]="value">', 'my-id')
      expect(el.id).toBe('my-id')
      update(null)
      expect(el.id).toMatch(/^lib-input-\d+$/)
    })
  })

  describe('type', () => {
    it('follows the binding, and is text when cleared', () => {
      const el = render('<input seamInput [type]="value">', 'number')
      expect(el.type).toBe('number')
      update(null)
      expect(el.type).toBe('text')
    })

    it('does not touch a type it was not given', () => {
      const el = render('<input seamInput [attr.type]="value">', 'email')
      expect(el.type).toBe('email')
    })

    it('is ignored on a textarea', () => {
      expect(() =>
        render('<textarea seamInput [type]="value"></textarea>', 'number'),
      ).not.toThrow()
    })
  })

  describe('placeholder', () => {
    it('follows the binding', () => {
      const el = render('<input seamInput [placeholder]="value">', 'Name')
      expect(el.getAttribute('placeholder')).toBe('Name')
      update(null)
      expect(el.hasAttribute('placeholder')).toBe(false)
    })

    it('leaves a placeholder attribute binding alone', () => {
      const el = render('<input seamInput [attr.placeholder]="value">', 'Name')
      expect(el.placeholder).toBe('Name')
    })
  })

  it('keeps an aria-describedby attribute from the template', () => {
    const el = render('<input seamInput aria-describedby="hint">')
    expect(el.getAttribute('aria-describedby')).toBe('hint')
  })

  it('leaves an aria-describedby attribute binding alone', () => {
    const el = render(
      '<input seamInput [attr.aria-describedby]="value">',
      'hint',
    )
    expect(el.getAttribute('aria-describedby')).toBe('hint')
  })

  describe('css classes', () => {
    it('adds form-control to textual inputs', () => {
      const el = render('<input seamInput>')
      expect(el.classList).toContain('form-control')
      expect(el.classList).not.toContain('form-control-sm')
    })

    it('does not add form-control to radio inputs', () => {
      const el = render('<input type="radio" seamInput seamInputSize="sm">')
      expect(el.classList).not.toContain('form-control')
      expect(el.classList).not.toContain('form-control-sm')
    })

    it('does not add form-control to native checkbox inputs', () => {
      const el = render('<input type="checkbox" seamInput seamInputSize="sm">')
      expect(el.classList).not.toContain('form-control')
      expect(el.classList).not.toContain('form-control-sm')
    })

    it('adds form-control-sm for the small size', () => {
      const el = render('<input seamInput seamInputSize="sm">')
      expect(el.classList).toContain('form-control-sm')
    })

    it('adds is-invalid once an invalid control is touched', () => {
      const el = render('<input seamInput [formControl]="control">')
      host.control.setValidators(Validators.required)
      host.control.updateValueAndValidity()
      fixture.detectChanges()
      expect(el.classList).not.toContain('is-invalid')

      el.dispatchEvent(new Event('blur'))
      fixture.detectChanges()
      expect(el.classList).toContain('is-invalid')
    })
  })

  describe('methods', () => {
    it('focuses and blurs the element', () => {
      const el = render('<input seamInput>')
      document.body.appendChild(fixture.nativeElement)
      host.directive.focus()
      expect(document.activeElement).toBe(el)
      host.directive.blur()
      expect(document.activeElement).not.toBe(el)
    })

    it('sets the value of the form control', () => {
      render('<input seamInput [formControl]="control">')
      host.directive.setValue('abc')
      expect(host.control.value).toBe('abc')
    })

    it('ignores setValue without a form control', () => {
      render('<input seamInput>')
      expect(() => host.directive.setValue('abc')).not.toThrow()
    })
  })

  describe('ng-select', () => {
    it('puts the id on the inner input instead of the host', () => {
      const el = render('<ng-select seamInput id="pick"></ng-select>')
      fixture.detectChanges()
      expect(el.hasAttribute('id')).toBe(false)
      expect(el.querySelector('.ng-input > input')?.id).toBe('pick')
    })

    it('is disabled with the form control', () => {
      const el = render(
        '<ng-select seamInput [formControl]="control"></ng-select>',
      )
      host.control.disable()
      fixture.changeDetectorRef.markForCheck()
      fixture.detectChanges()
      expect(el.classList).toContain('ng-select-disabled')
    })
  })

  describe('seam-checkbox', () => {
    const nativeInput = (el: HTMLElement) =>
      el.querySelector('input') as HTMLInputElement

    it('does not add form-control', () => {
      const el = render('<seam-checkbox seamInput></seam-checkbox>')
      expect(host.directive).toBeDefined()
      expect(el.classList).not.toContain('form-control')
      expect(nativeInput(el).classList).not.toContain('form-control')
    })

    it('puts a generated id on the native input instead of the host', () => {
      const el = render('<seam-checkbox seamInput>Yes</seam-checkbox>')
      expect(el.hasAttribute('id')).toBe(false)
      expect(nativeInput(el).id).toBe(host.directive.id())
      expect(el.querySelector('label')?.htmlFor).toBe(host.directive.id())
    })

    it('puts a static id on the native input instead of the host', () => {
      const el = render('<seam-checkbox seamInput id="agree"></seam-checkbox>')
      expect(el.hasAttribute('id')).toBe(false)
      expect(nativeInput(el).id).toBe('agree')
    })

    it('follows the id binding, and generates one when it is cleared', () => {
      const el = render(
        '<seam-checkbox seamInput [id]="value"></seam-checkbox>',
        'agree',
      )
      expect(nativeInput(el).id).toBe('agree')
      update(null)
      expect(nativeInput(el).id).toBe(host.directive.id())
    })

    it('is required when the attribute has no value', () => {
      const el = render('<seam-checkbox seamInput required></seam-checkbox>')
      expect(host.directive.required()).toBe(true)
      expect(nativeInput(el).required).toBe(true)
    })

    it('follows the disabled binding', () => {
      const el = render(
        '<seam-checkbox seamInput [disabled]="value"></seam-checkbox>',
        true,
      )
      expect(nativeInput(el).disabled).toBe(true)
      expect(el.hasAttribute('disabled')).toBe(false)
      update(false)
      expect(nativeInput(el).disabled).toBe(false)
    })

    it('is disabled with the form control', () => {
      const el = render(
        '<seam-checkbox seamInput [formControl]="control"></seam-checkbox>',
      )
      host.control.disable()
      fixture.detectChanges()
      expect(host.directive.disabled).toBe(true)
      expect(nativeInput(el).disabled).toBe(true)
      expect(el.hasAttribute('disabled')).toBe(false)
    })

    it('adds is-invalid to the native input once touched', () => {
      const el = render(
        '<seam-checkbox seamInput [formControl]="control"></seam-checkbox>',
      )
      host.control.setValidators(Validators.requiredTrue)
      host.control.updateValueAndValidity()
      fixture.detectChanges()
      expect(nativeInput(el).classList).not.toContain('is-invalid')

      host.control.markAsTouched()
      fixture.detectChanges()
      expect(nativeInput(el).classList).toContain('is-invalid')

      nativeInput(el).click()
      fixture.detectChanges()
      expect(host.control.value).toBe(true)
      expect(nativeInput(el).classList).not.toContain('is-invalid')
    })

    it('focuses and blurs the native input', () => {
      const el = render('<seam-checkbox seamInput></seam-checkbox>')
      document.body.appendChild(fixture.nativeElement)
      host.directive.focus()
      expect(document.activeElement).toBe(nativeInput(el))
      host.directive.blur()
      expect(document.activeElement).not.toBe(nativeInput(el))
    })
  })
})
