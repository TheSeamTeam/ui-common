import {
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
} from '@angular/core'

import { FORM_FIELD_COMPONENT } from './form-field-tokens'

@Component({
  selector: 'seam-form-field-required-indicator',
  template: `{{ _visible() ? '*' : '' }}`,
  host: {
    class: 'text-danger',
  },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FormFieldRequiredIndicatorComponent {
  private readonly _formField = inject(FORM_FIELD_COMPONENT, {
    optional: true,
  })

  /** Used if a `seamInput` is not found. */
  readonly required = input(false, { transform: booleanAttribute })

  /** @ignore */
  readonly _visible = computed(
    () => this._formField?.contentInput()?.required() ?? this.required(),
  )
}
