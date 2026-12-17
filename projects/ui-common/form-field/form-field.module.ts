import { NgModule } from '@angular/core'

import { FormFieldErrorDirective } from './form-field-error.directive'
import { FormFieldHelpTextDirective } from './form-field-help-text.directive'
import { FormFieldLabelTplDirective } from './form-field-label-tpl.directive'
import { FormFieldRequiredIndicatorComponent } from './form-field-required-indicator.component'
import { TheSeamFormFieldComponent } from './form-field.component'
import { InputDirective } from './input.directive'

@NgModule({
  imports: [
    TheSeamFormFieldComponent,
    InputDirective,
    FormFieldErrorDirective,
    FormFieldLabelTplDirective,
    FormFieldRequiredIndicatorComponent,
    FormFieldHelpTextDirective,
  ],
  exports: [
    TheSeamFormFieldComponent,
    InputDirective,
    FormFieldErrorDirective,
    FormFieldLabelTplDirective,
    FormFieldRequiredIndicatorComponent,
    FormFieldHelpTextDirective,
  ],
})
export class TheSeamFormFieldModule {}
