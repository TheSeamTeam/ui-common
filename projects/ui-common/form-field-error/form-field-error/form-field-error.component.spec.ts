import { createHostFactory, SpectatorHost } from '@ngneat/spectator/jest'

import { TheSeamFormFieldErrorModule } from '../form-field-error.module'
import { FormFieldErrorComponent } from './form-field-error.component'

describe('FormFieldErrorComponent', () => {
  let spectator: SpectatorHost<FormFieldErrorComponent>
  const createHost = createHostFactory({
    component: FormFieldErrorComponent,
    imports: [TheSeamFormFieldErrorModule],
    declareComponent: false,
  })

  const text = () => spectator.element.textContent?.replace(/\s+/g, ' ').trim()

  it('shows only the message by default', () => {
    spectator = createHost(
      `<seam-form-field-error validatorName="required" message="Required."></seam-form-field-error>`,
    )
    expect(text()).toBe('Required.')
  })

  it('shows the validator name when showValidatorName has no value', () => {
    spectator = createHost(
      `<seam-form-field-error validatorName="required" message="Required." showValidatorName></seam-form-field-error>`,
    )
    expect(text()).toBe('required: Required.')
  })
})
