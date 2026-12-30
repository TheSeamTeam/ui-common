import {
  booleanAttribute,
  computed,
  Directive,
  inject,
  input,
  TemplateRef,
} from '@angular/core'

@Directive({
  selector: '[seamFormFieldError]',
})
export class FormFieldErrorDirective {
  readonly template = inject<TemplateRef<any>>(TemplateRef)

  /** Takes precedence over the value of `seamFormFieldError`. */
  readonly validatorName = input<string | undefined | null>()

  readonly seamFormFieldError = input<string | undefined | null>()

  /** The error is displayed by something other than the form field. */
  readonly external = input(false, { transform: booleanAttribute })

  /** @ignore */
  readonly _resolvedValidatorName = computed(
    () => this.validatorName() || this.seamFormFieldError(),
  )
}
