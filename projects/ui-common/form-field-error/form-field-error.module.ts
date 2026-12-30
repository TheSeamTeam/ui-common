import { NgModule } from '@angular/core'

import { FormFieldErrorListItemTplDirective } from './form-field-error-list/form-field-error-list-item-tpl.directive'
import { FormFieldErrorListItemDirective } from './form-field-error-list/form-field-error-list-item.directive'
import { FormFieldErrorListComponent } from './form-field-error-list/form-field-error-list.component'
import { FormFieldErrorComponent } from './form-field-error/form-field-error.component'

@NgModule({
  imports: [
    FormFieldErrorComponent,
    FormFieldErrorListComponent,
    FormFieldErrorListItemDirective,
    FormFieldErrorListItemTplDirective,
  ],
  exports: [
    FormFieldErrorComponent,
    FormFieldErrorListComponent,
    FormFieldErrorListItemDirective,
    FormFieldErrorListItemTplDirective,
  ],
})
export class TheSeamFormFieldErrorModule {}
