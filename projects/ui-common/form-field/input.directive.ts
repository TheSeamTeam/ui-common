import { addAriaReferencedId, removeAriaReferencedId } from '@angular/cdk/a11y'
import {
  booleanAttribute,
  computed,
  Directive,
  DoCheck,
  effect,
  ElementRef,
  inject,
  input,
  OnChanges,
  signal,
  SimpleChanges,
} from '@angular/core'
import { NgControl } from '@angular/forms'
import { Subject } from 'rxjs'

import { NgSelectComponent } from '@ng-select/ng-select'

import { TheSeamCheckboxComponent } from '@theseam/ui-common/checkbox'
import { toggleAttribute } from '@theseam/ui-common/utils'

// NOTE: Partially based on mat-input: https://github.com/angular/material2/blob/master/src/lib/input/input.ts

let nextUniqueId = 0

@Directive({
  // TODO: Consider removing restriction and instead adding a dev warning. A few
  // inputs in the app need to be changed for this first.
  selector:
    'input[seamInput], textarea[seamInput], ng-select[seamInput], seam-checkbox[seamInput], seam-tel-input[seamInput], quill-editor[seamInput], seam-google-maps[seamInput], seam-rich-text[seamInput]',
  exportAs: 'seamInput',
  host: {
    '[class.form-control]': '_isFormControl',
    '[class.form-control-sm]': '_isFormControlSmall()',
    '[class.is-invalid]': '_isInvalid',
    '[attr.id]': '_attrId()',
  },
})
export class InputDirective implements DoCheck, OnChanges {
  readonly _elementRef =
    inject<
      ElementRef<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
    >(ElementRef)
  readonly ngControl = inject(NgControl, { optional: true, self: true })
  // 3rd party support
  private readonly _ngSelect = inject(NgSelectComponent, {
    optional: true,
    self: true,
  })
  private readonly _checkbox = inject(TheSeamCheckboxComponent, {
    optional: true,
    self: true,
  })

  protected readonly _uid = `lib-input-${nextUniqueId++}`

  // TODO: Remove this being added to all seamInput elements or break this
  // directive up. Some elements in our app already have worked around this
  // class being there, so some refactoring will be required before removal.
  /** @ignore */
  readonly _isFormControl = this._shouldHaveFormControlCssClass()

  /** @ignore */
  readonly _isFormControlSmall = computed(
    () => this._isFormControl && this.seamInputSize() === 'sm',
  )

  /** @ignore */
  get _isInvalid(): boolean {
    return !!(
      this.ngControl?.invalid &&
      (this.ngControl.dirty || this.ngControl.touched)
    )
  }

  /** @ignore */
  readonly _attrId = computed(() =>
    this._isNgSelect() || this._isSeamCheckbox() ? undefined : this.id(),
  )

  /** Id of an element to add to the `aria-describedby` attribute. */
  readonly ariaDescribedBy = signal<string | undefined>(undefined)

  readonly seamInputSize = input<'sm' | 'normal'>('normal')

  /** A unique id will be generated if not provided. */
  readonly id = input(this._uid, {
    transform: (value: string | undefined | null) => value || this._uid,
  })

  /** Input type of the element. */
  readonly type = input('text', {
    transform: (value: string | undefined | null) => value || 'text',
  })

  readonly placeholder = input<string | undefined | null>()

  readonly required = input(false, { transform: booleanAttribute })

  /**
   * The value of the `disabled` input. Use `disabled` for the actual state,
   * because a form control takes precedence over the input.
   */
  readonly disabledInput = input(false, {
    // eslint-disable-next-line @angular-eslint/no-input-rename
    alias: 'disabled',
    transform: booleanAttribute,
  })

  /**
   * Whether the element is disabled.
   *
   * Not a signal, because the disabled state of a form control isn't one.
   */
  get disabled(): boolean {
    return this.ngControl?.disabled ?? this.disabledInput()
  }

  /** Whether the element is readonly. */
  readonly readonly = input(false, { transform: booleanAttribute })

  focused = false

  readonly stateChanges: Subject<void> = new Subject<void>()

  constructor() {
    // Added to the attribute, instead of bound to it, to keep ids that are
    // already there.
    effect((onCleanup) => {
      const id = this.ariaDescribedBy()
      if (id) {
        const element = this._getControlElement()
        addAriaReferencedId(element, 'aria-describedby', id)
        onCleanup(() => removeAriaReferencedId(element, 'aria-describedby', id))
      }
    })
  }

  // The attributes set here are only touched when the input is used, so that
  // something like `[attr.placeholder]` still works on the element.
  ngOnChanges(changes: SimpleChanges): void {
    const element = this._elementRef.nativeElement

    // Textarea elements don't support the type property or attribute.
    if (
      changes['type'] &&
      !this._isTextarea() &&
      !this._isNgSelect() &&
      !this._isSeamCheckbox()
    ) {
      ;(element as HTMLInputElement).type = this.type()
    }

    if (changes['placeholder']) {
      const placeholder = this.placeholder()
      if (placeholder === undefined || placeholder === null) {
        element.removeAttribute('placeholder')
      } else {
        element.setAttribute('placeholder', placeholder)
      }
    }

    // Checkboxes don't support readonly.
    if (changes['readonly'] && !this._isNgSelect() && !this._isSeamCheckbox()) {
      toggleAttribute(element, 'readonly', this.readonly())
    }

    // Browsers may not fire the blur event if the input is disabled too quickly.
    // Reset from here to ensure that the element doesn't become stuck.
    if (changes['disabledInput'] && this.focused) {
      this.focused = false
      this.stateChanges.next()
    }
  }

  ngDoCheck() {
    const element = this._elementRef.nativeElement
    if (this._isNgSelect()) {
      // `labelForId` is an input signal, so it can't be set from here. Setting
      // the id of the inner input is more flaky, but should still work.
      if (this._ngSelect?.labelForId() === null) {
        const inputElement = element.querySelector('.ng-input > input')
        if (inputElement) {
          inputElement.id = this.id()
        }
      }
      this._ngSelect?.setDisabledState(this.disabled)
    } else if (this._checkbox) {
      // The checkbox has its own `required` and `disabled` inputs, but would
      // generate a different id than the one the form field's label uses.
      this._checkbox.id = this.id()
      // Bootstrap styles the native input's invalid state, not the host's.
      this._getControlElement().classList.toggle('is-invalid', this._isInvalid)
    } else {
      toggleAttribute(element, 'required', this.required())
      toggleAttribute(element, 'disabled', this.disabled)
    }
  }

  /** Should only be textual inputs, but initially our app added to all form controls. */
  protected _shouldHaveFormControlCssClass() {
    return (
      !this._isSeamCheckbox() &&
      !this._isCheckboxInput() &&
      !this._isRadioInput() &&
      !this._isTelInput() &&
      !this._isQuillEditor() &&
      !this._isRichTextEditor()
    )
  }

  /** Determines if the component host is a textarea. */
  protected _isTextarea() {
    return this._elementRef.nativeElement.nodeName.toLowerCase() === 'textarea'
  }

  /** Determines if the component host is a ng-select. */
  protected _isNgSelect() {
    return this._elementRef.nativeElement.nodeName.toLowerCase() === 'ng-select'
  }

  /** Determines if the component host is a seam-checkbox. */
  protected _isSeamCheckbox() {
    return (
      this._elementRef.nativeElement.nodeName.toLowerCase() === 'seam-checkbox'
    )
  }

  /** Determines if the component host is a native checkbox input. */
  protected _isCheckboxInput() {
    return (
      this._elementRef.nativeElement.nodeName.toLowerCase() === 'input' &&
      this._elementRef.nativeElement.type.toLowerCase() === 'checkbox'
    )
  }

  /** Determines if the component host is a radio input. */
  protected _isRadioInput() {
    return (
      this._elementRef.nativeElement.nodeName.toLowerCase() === 'input' &&
      this._elementRef.nativeElement.type.toLowerCase() === 'radio'
    )
  }

  protected _isTelInput() {
    return (
      this._elementRef.nativeElement.nodeName.toLowerCase() === 'seam-tel-input'
    )
  }

  protected _isQuillEditor() {
    return (
      this._elementRef.nativeElement.nodeName.toLowerCase() === 'quill-editor'
    )
  }

  protected _isRichTextEditor() {
    return (
      this._elementRef.nativeElement.nodeName.toLowerCase() === 'seam-rich-text'
    )
  }

  /** The focusable element, which is inside the host of a seam-checkbox. */
  private _getControlElement(): HTMLElement {
    return (
      this._checkbox?._inputElement?.nativeElement ??
      this._elementRef.nativeElement
    )
  }

  /** Focuses the input. */
  focus(): void {
    this._getControlElement().focus()
  }

  /** Unfocuses the input. */
  blur(): void {
    this._getControlElement().blur()
  }

  setValue(value: any) {
    this.ngControl?.control?.setValue(value)
  }
}
