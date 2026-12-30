import { fakeAsync, tick } from '@angular/core/testing'
import {
  UntypedFormControl,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms'
import { createComponentFactory, Spectator } from '@ngneat/spectator/jest'

import {
  FormFieldErrorListComponent,
  IErrorRecord,
} from './form-field-error-list.component'

function countRecordsByValidator(
  validatorName: string,
  records: IErrorRecord[],
): number {
  return (records || []).filter((v) => v.validatorName === validatorName).length
}

describe('FormFieldErrorListComponent', () => {
  let spectator: Spectator<FormFieldErrorListComponent>
  const createComponent = createComponentFactory({
    component: FormFieldErrorListComponent,
    imports: [ReactiveFormsModule],
  })

  it('should create', () => {
    spectator = createComponent()
    expect(spectator.component).toBeTruthy()
  })

  it('should create with control', () => {
    const control = new UntypedFormControl()
    spectator = createComponent({ props: { control } })
    expect(spectator.component).toBeTruthy()
  })

  it('should show placeholder when control is not dirty', fakeAsync(() => {
    const control = new UntypedFormControl()
    spectator = createComponent({ props: { control } })
    let count = 0
    spectator.component.displayRecords$.subscribe(
      (v) => (count = countRecordsByValidator('__padding__', v)),
    )
    tick()
    expect(count).toBe(1)
  }))

  it('should show placeholder when control is dirty without a validator', fakeAsync(() => {
    const control = new UntypedFormControl()
    spectator = createComponent({ props: { control } })
    let count = 0
    spectator.component.displayRecords$.subscribe(
      (v) => (count = countRecordsByValidator('__padding__', v)),
    )
    control.markAsDirty()
    tick()
    expect(count).toBe(1)
  }))

  it('should show placeholder when control is dirty with a validator without a message', fakeAsync(() => {
    const control = new UntypedFormControl(undefined, [Validators.required])
    spectator = createComponent({ props: { control } })
    let count = 0
    spectator.component.displayRecords$.subscribe(
      (v) => (count = countRecordsByValidator('__padding__', v)),
    )
    control.markAsDirty()
    tick()
    expect(control?.errors?.required).toBeDefined()
    expect(count).toBe(1)
  }))

  it('should not show placeholder when control is dirty with a validator with a message', fakeAsync(() => {
    const control = new UntypedFormControl(undefined, [Validators.required])
    const errors: IErrorRecord[] = [
      { validatorName: 'required', error: null, message: 'Required' },
    ]
    spectator = createComponent({ props: { control, errors } })
    let records: IErrorRecord[] = []
    spectator.component.displayRecords$.subscribe((v) => (records = v))
    control.markAsDirty()
    tick()

    // TODO: Fix bug making the error messages not update correctly initially
    spectator.component.errors = errors
    tick()

    expect(control?.errors?.required).toBeDefined()
    // console.log(control.errors)
    // console.log(records)
    expect(countRecordsByValidator('__padding__', records)).toBe(0)
    expect(countRecordsByValidator('required', records)).toBe(1)
  }))

  it('should update the placeholders when numPaddingErrors changes', () => {
    spectator = createComponent({
      props: { control: new UntypedFormControl() },
    })
    expect(spectator.queryAll('seam-form-field-error').length).toBe(1)
    spectator.setInput('numPaddingErrors', 3)
    expect(spectator.queryAll('seam-form-field-error').length).toBe(3)
  })

  it('should update the errors when maxErrors changes', () => {
    const control = new UntypedFormControl('a', [
      Validators.email,
      Validators.minLength(5),
    ])
    control.markAsTouched()
    const errors: IErrorRecord[] = [
      { validatorName: 'email', error: null, message: 'One' },
      { validatorName: 'minlength', error: null, message: 'Two' },
    ]
    spectator = createComponent({ props: { control, errors } })
    spectator.detectChanges()
    expect(spectator.queryAll('seam-form-field-error').length).toBe(2)
    spectator.setInput('maxErrors', 1)
    expect(spectator.queryAll('seam-form-field-error').length).toBe(1)
  })
})
