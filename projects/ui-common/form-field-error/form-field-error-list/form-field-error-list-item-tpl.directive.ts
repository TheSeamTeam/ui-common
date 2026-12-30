import {
  booleanAttribute,
  Directive,
  inject,
  input,
  TemplateRef,
} from '@angular/core'

@Directive({
  selector: '[seamFormFieldErrorListItemTpl]',
})
export class FormFieldErrorListItemTplDirective {
  readonly template = inject<TemplateRef<any>>(TemplateRef)

  readonly validatorName = input<string | undefined | null>()
  readonly external = input(false, { transform: booleanAttribute })
}
