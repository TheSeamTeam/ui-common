import { NgTemplateOutlet } from '@angular/common'
import {
  booleanAttribute,
  Component,
  computed,
  contentChild,
  contentChildren,
  effect,
  ElementRef,
  forwardRef,
  inject,
  input,
  model,
  signal,
} from '@angular/core'

import {
  IErrorRecord,
  TheSeamFormFieldErrorModule,
} from '@theseam/ui-common/form-field-error'
import {
  TheSeamElemResizedDirective,
  TheSeamPasswordInputRevealComponent,
} from '@theseam/ui-common/shared'

import { FormFieldErrorDirective } from './form-field-error.directive'
import { FormFieldHelpTextDirective } from './form-field-help-text.directive'
import { FormFieldLabelTplDirective } from './form-field-label-tpl.directive'
import { FormFieldRequiredIndicatorComponent } from './form-field-required-indicator.component'
import { FORM_FIELD_COMPONENT } from './form-field-tokens'
import { InputDirective } from './input.directive'

let nextUniqueId = 0

/**
 * Should wrap all form controls.
 *
 * NOTE: Intentionally not `OnPush`. The error list polls the control's
 * touched/dirty state, and events in the projected content do not mark this
 * component's view dirty.
 */
@Component({
  selector: 'seam-form-field',
  templateUrl: './form-field.component.html',
  styleUrls: ['./form-field.component.scss'],
  imports: [
    NgTemplateOutlet,
    TheSeamFormFieldErrorModule,
    TheSeamElemResizedDirective,
    TheSeamPasswordInputRevealComponent,
    FormFieldRequiredIndicatorComponent,
  ],
  providers: [
    {
      provide: FORM_FIELD_COMPONENT,
      useExisting: forwardRef(() => TheSeamFormFieldComponent),
    },
  ],
  host: {
    '[style.display]': `inline() ? 'inline-block' : 'block'`,
  },
})
export class TheSeamFormFieldComponent {
  private readonly _elementRef = inject<ElementRef<HTMLElement>>(ElementRef)

  private readonly _labelUid = `seam-label-${nextUniqueId++}`
  private readonly _helpTextUid = `seam-help-text-${nextUniqueId++}`

  /**
   * Used to declare an inline element.
   *
   * NOTE: Not well tested or supported, so it may have some issues currently
   * and could change.
   */
  readonly inline = input(false, { transform: booleanAttribute })

  /** Add a text label for the form control. */
  readonly label = input<string | undefined | null>()

  /**
   * The label can be on top or inline.
   *
   * > Only supports `ltr` direction, so inline will only place the label on the
   * > left.
   */
  readonly labelPosition = input<'top' | 'inline'>('top')

  /**
   * CSS class to add to the label element.
   *
   * Accepts a single space separated string of classes, like the html class
   * attribute.
   */
  readonly labelClass = input<string | undefined | null>()

  /** Max errors to display. */
  readonly maxErrors = input(-1)

  /**
   * A padding error is an always allocated space equivalent to a single line
   * error string.
   *
   * Writable, because `seam-toggle-edit` removes the padding of the form field
   * it is in.
   */
  readonly numPaddingErrors = model(1)

  /**
   * `id` attribute to add to the label element. This should not be needed in
   * most situations, because a unique id will be generated if not provided.
   */
  readonly labelId = input(this._labelUid, {
    transform: (value: string | undefined | null) => value || this._labelUid,
  })

  /**
   * Help text added below the control.
   */
  readonly helpText = input<string | undefined | null>()

  /**
   * `id` attribute to add to the help text element. This should not be needed in
   * most situations, because a unique id will be generated if not provided.
   */
  readonly helpTextId = input(this._helpTextUid, {
    transform: (value: string | undefined | null) => value || this._helpTextUid,
  })

  /** @ignore */
  readonly helpTextTpl = contentChild(FormFieldHelpTextDirective)

  /** @ignore */
  readonly labelTpl = contentChild(FormFieldLabelTplDirective)

  /** @ignore */
  readonly contentInput = contentChild(InputDirective)

  /** @ignore */
  readonly fieldErrors = contentChildren(FormFieldErrorDirective)

  /** @ignore */
  readonly isPasswordInput = computed(
    () => this.contentInput()?.type() === 'password',
  )

  /** @ignore */
  readonly passwordInputElement = computed(
    () =>
      this.contentInput()?._elementRef.nativeElement as
        | HTMLInputElement
        | undefined,
  )

  /** @ignore */
  readonly hasHelpText = computed(
    () => !!this.helpText() || !!this.helpTextTpl(),
  )

  /** @ignore */
  readonly _hasLabel = computed(() => !!this.label() || !!this.labelTpl())

  /** @ignore */
  private readonly _labelWidth = signal(0)

  /**
   * Aligns the content below an inline label with the control.
   *
   * @ignore
   */
  readonly _inlinePadding = computed(() =>
    this._hasLabel() && this.inline() ? `${this._labelWidth()}px` : undefined,
  )

  /** @ignore */
  readonly _errorRecords = computed(() => {
    const records: IErrorRecord[] = []
    for (const fieldError of this.fieldErrors()) {
      const validatorName = fieldError._resolvedValidatorName()
      if (validatorName) {
        records.push({
          validatorName,
          error: null,
          template: fieldError.template,
          external: fieldError.external(),
        })
      }
    }
    return records
  })

  constructor() {
    effect(() => {
      this.contentInput()?.ariaDescribedBy.set(
        this.hasHelpText() ? this.helpTextId() : undefined,
      )
    })
  }

  /** @ignore */
  public _labelElemResized(labelElem: HTMLLabelElement) {
    this._labelWidth.set(labelElem.getBoundingClientRect().width)
  }

  public getElement(): HTMLElement {
    return this._elementRef.nativeElement
  }
}
