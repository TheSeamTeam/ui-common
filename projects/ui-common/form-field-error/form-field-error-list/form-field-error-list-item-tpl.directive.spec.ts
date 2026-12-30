import { FormControl, Validators } from '@angular/forms'
import { createHostFactory, SpectatorHost } from '@ngneat/spectator/jest'

import { TheSeamFormFieldErrorModule } from '../form-field-error.module'
import { FormFieldErrorListComponent } from './form-field-error-list.component'

describe('FormFieldErrorListItemTplDirective', () => {
  let spectator: SpectatorHost<FormFieldErrorListComponent>
  const createHost = createHostFactory({
    component: FormFieldErrorListComponent,
    imports: [TheSeamFormFieldErrorModule],
    declareComponent: false,
  })

  function render(attributes: string) {
    const control = new FormControl('', Validators.required)
    control.markAsTouched()
    spectator = createHost(
      `<seam-form-field-error-list [control]="control">
        <ng-template seamFormFieldErrorListItemTpl ${attributes}>Message</ng-template>
      </seam-form-field-error-list>`,
      { hostProps: { control } },
    )
    spectator.detectChanges()
  }

  it('is shown for a matching validator', () => {
    render('validatorName="required"')
    expect(spectator.element).toHaveText('Message')
  })

  it('is not shown for another validator', () => {
    render('validatorName="email"')
    expect(spectator.element).not.toHaveText('Message')
  })

  it('is not shown when external has no value', () => {
    render('validatorName="required" external')
    expect(spectator.element).not.toHaveText('Message')
  })
})
