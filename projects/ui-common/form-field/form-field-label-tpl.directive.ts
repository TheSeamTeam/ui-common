import { Directive, inject, TemplateRef } from '@angular/core'

@Directive({
  selector: '[seamFormFieldLabelTpl]',
})
export class FormFieldLabelTplDirective {
  readonly template = inject<TemplateRef<any>>(TemplateRef)
}
