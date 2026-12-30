import { Directive, inject, input, TemplateRef } from '@angular/core'

@Directive({
  selector: '[seamFormFieldErrorListItem]',
})
export class FormFieldErrorListItemDirective {
  readonly template = inject<TemplateRef<any>>(TemplateRef)

  readonly validatorName = input<string | undefined | null>()
}
