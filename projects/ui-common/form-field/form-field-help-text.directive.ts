import { Directive, inject, TemplateRef } from '@angular/core'

@Directive({
  selector: '[seamFormFieldHelpText]',
})
export class FormFieldHelpTextDirective {
  readonly template = inject<TemplateRef<any>>(TemplateRef)
}
