import {
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  input,
} from '@angular/core'

@Component({
  selector: 'seam-form-field-error',
  templateUrl: './form-field-error.component.html',
  styleUrls: ['./form-field-error.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FormFieldErrorComponent {
  readonly validatorName = input<string | undefined | null>()
  readonly message = input<string | undefined | null>()
  readonly showValidatorName = input(false, { transform: booleanAttribute })
}
