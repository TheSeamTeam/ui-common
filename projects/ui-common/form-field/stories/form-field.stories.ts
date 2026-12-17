import {
  componentWrapperDecorator,
  Meta,
  moduleMetadata,
  StoryObj,
} from '@storybook/angular'
import { expect } from 'storybook/test'

import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms'

import { NgSelectModule } from '@ng-select/ng-select'
import dedent from 'ts-dedent'
import { getHarness } from '@theseam/ui-common/testing'
import {
  TheSeamCheckboxComponent,
  TheSeamCheckboxHarness,
} from '@theseam/ui-common/checkbox'

import { TheSeamFormFieldComponent } from '../form-field.component'
import { TheSeamFormFieldModule } from '../form-field.module'
import {
  TheSeamFormFieldHarness,
  TheSeamFormFieldRequiredIndicatorHarness,
} from '../testing'

// eslint-disable-next-line @typescript-eslint/no-empty-object-type
interface ExtraArgs {}

type StoryComponentType = TheSeamFormFieldComponent & ExtraArgs

const meta: Meta<StoryComponentType> = {
  title: 'Form Field/Components',
  tags: ['autodocs'],
  component: TheSeamFormFieldComponent,
  decorators: [
    moduleMetadata({
      imports: [TheSeamFormFieldModule, ReactiveFormsModule],
    }),
    componentWrapperDecorator(
      (story) =>
        `<div class="p-1" style="min-height: 100px; width: 500px;">${story}</div>`,
    ),
  ],
  parameters: {
    docs: {
      iframeHeight: '300px',
    },
  },
}

export default meta
type Story = StoryObj<StoryComponentType>

export const Simple: Story = {
  render: (args) => ({
    props: {
      ...args,
      control: new FormControl(''),
    },
    template: `
      <seam-form-field label="Example">
        <input seamInput [formControl]="control">
      </seam-form-field>
    `,
  }),
  play: async ({ canvasElement, fixture }) => {
    const requiredIndicatorHarness = await getHarness(
      TheSeamFormFieldRequiredIndicatorHarness,
      { canvasElement, fixture },
    )
    await expect(await requiredIndicatorHarness.isIndicatorVisible()).toBe(
      false,
    )

    const formFieldHarness = await getHarness(TheSeamFormFieldHarness, {
      canvasElement,
      fixture,
    })
    await expect(await formFieldHarness.getLabel()).toBe('Example')
    await expect(await formFieldHarness.getHelpText()).toBeNull()
    await expect(canvasElement.querySelector('input')).not.toHaveAttribute(
      'aria-describedby',
    )
  },
}

export const LabelTemplate: Story = {
  render: (args) => ({
    props: {
      control: new FormControl(''),
    },
    template: `
      <seam-form-field>
        <strong *seamFormFieldLabelTpl>Tax ID:</strong>
        <input seamInput [formControl]="control">
      </seam-form-field>
    `,
  }),
}

export const ValidatorTemplate: Story = {
  render: (args) => ({
    props: {
      ...args,
      control: new FormControl('', [Validators.required]),
    },
    template: `
      <span class="p-1 border bg-light">
        <em>Focus input then unfocus without a value.</em>
      </span>
      <seam-form-field label="Example">
        <input seamInput [formControl]="control">
        <ng-template seamFormFieldError="required">Valid is required.</ng-template>
      </seam-form-field>
    `,
  }),
}

export const ValidatorPaddingMessages: Story = {
  render: (args) => ({
    props: {
      ...args,
      control: new FormControl('', [Validators.required]),
      control2: new FormControl('', [Validators.required]),
      control3: new FormControl('', [
        Validators.required,
        Validators.email,
        Validators.minLength(6),
      ]),
      // n: number('numPaddingErrors', 3),
    },
    template: `
      <seam-form-field label="Example">
        <input seamInput [formControl]="control">
        <ng-template seamFormFieldError="required">Valid is required.</ng-template>
      </seam-form-field>

      <seam-form-field label="Example2" [numPaddingErrors]="n">
        <input seamInput [formControl]="control2">
        <ng-template seamFormFieldError="required">Valid is required.</ng-template>
      </seam-form-field>

      <div class="p-1 border bg-light">
        <em>Using the <strong>external</strong> input of decorator <strong>seamFormFieldError</strong>
        you can tell the field to ignore displaying a message for the validator, because it is being
        handled externally.</em>
      </div>
      <seam-form-field label="Example3">
        <input seamInput [formControl]="control3">
        <ng-template seamFormFieldError="required">Valid is required.</ng-template>
        <ng-template seamFormFieldError="email minlength" [external]="true">Email and minLength is required.</ng-template>
      </seam-form-field>

      <div>Example content</div>
    `,
  }),
  parameters: {
    notes: {
      markdown: dedent(`
        # Validator Padding Messages

        > _numPaddingErrors_ default: 1

        The \`numPaddingErrors\` input will make sure at least \`n\` error lines
        worth of spacing are always visible.

        So, assuming you have 3 validators that will take up one line each. If
        you set \`numPaddingErrors\` to 3 the available space for 3 errors will
        always be visible.

        > *NOTE:* Implementation will change to allow each validator to specify
        it's own expected number of lines or just a specific height, but for now
        each validator is expected to only take one line to benefit from this.
        Currently if you set \`numPaddingErrors\` to 3 and you have one validator
        that renders 2 lines of text, there will still be one extra empty line
        below it.
      `),
    },
  },
}

export const NgSelect: Story = {
  render: (args) => ({
    moduleMetadata: {
      imports: [NgSelectModule],
    },
    props: {
      ...args,
      control: new FormControl('', [Validators.required]),
      items: [
        { id: 1, name: 'one' },
        { id: 2, name: 'two' },
        { id: 3, name: 'three' },
      ],
    },
    template: `
      <span class="p-1 border bg-light">
        <em>Focus input then unfocus without a value.</em>
      </span>
      <seam-form-field label="Example">
        <ng-select
          seamInput
          [formControl]="control"
          [items]="items"
          bindLabel="id"
          bindValue="name"
          placeholder="Select an item"
          [clearable]="false"
          required>
        </ng-select>
        <ng-template seamFormFieldError="required">Valid is required.</ng-template>
      </seam-form-field>
    `,
  }),
}

export const RequiredIndicator: Story = {
  render: (args) => ({
    props: {
      ...args,
      control: new FormControl(''),
    },
    template: `
      <seam-form-field label="Example">
        <input seamInput [formControl]="control" required>
      </seam-form-field>
    `,
  }),
  parameters: {
    notes: {
      markdown: dedent(`
        # Required Indicator

        To make an input show a required indicator, add the \`required\` attribute
        or the \`required\` input on the \`seamInput\` directive. The form control
        alone can't be used, because there is not a required property and validators
        are not a reliable way to tell if a control is required. We have a way to
        check based on validators, but I am not sure if it is a good idea to use it
        yet for various reasons discussed in
        \`projects/ui-common/src/lib/utils/form/has-required-control.ts\`.
      `),
    },
  },
  play: async ({ canvasElement, fixture }) => {
    const requiredIndicatorHarness = await getHarness(
      TheSeamFormFieldRequiredIndicatorHarness,
      { canvasElement, fixture },
    )
    await expect(await requiredIndicatorHarness.isIndicatorVisible()).toBe(true)

    const formFieldHarness = await getHarness(TheSeamFormFieldHarness, {
      canvasElement,
      fixture,
    })
    await expect(await formFieldHarness.getLabel()).toBe('Example*')
  },
}

export const RequiredIndicatorLabelTemplate: Story = {
  render: (args) => ({
    props: {
      ...args,
      control: new FormControl(''),
    },
    template: `
      <seam-form-field>
        <ng-template seamFormFieldLabelTpl>
          Name<seam-form-field-required-indicator class="pl-1"></seam-form-field-required-indicator>
        </ng-template>
        <input seamInput [formControl]="control" required>
      </seam-form-field>
    `,
  }),
}

export const RequiredIndicatorLabelTemplateCustom: Story = {
  render: (args) => ({
    props: {
      ...args,
      control: new FormControl(''),
    },
    template: `
      <seam-form-field>
        <ng-template seamFormFieldLabelTpl let-required="required">
          Name<span *ngIf="required" class="text-danger pl-1">~*~</span>
        </ng-template>
        <input seamInput [formControl]="control" required>
      </seam-form-field>
    `,
  }),
}

export const RequiredIndicatorInline: Story = {
  render: (args) => ({
    props: {
      ...args,
      control: new FormControl(''),
    },
    template: `
      <seam-form-field inline label="Example" labelClass="pr-2">
        <input seamInput [formControl]="control" required>
      </seam-form-field>
    `,
  }),
  play: async ({ canvasElement }) => {
    const label = canvasElement.querySelector('label') as HTMLElement
    const indicator = label.querySelector(
      'seam-form-field-required-indicator',
    ) as HTMLElement
    const input = canvasElement.querySelector('input') as HTMLElement
    const centerY = (rect: DOMRect) => rect.top + rect.height / 2

    const textRange = document.createRange()
    textRange.selectNodeContents(label)
    textRange.setEndBefore(indicator)
    const textRect = textRange.getBoundingClientRect()
    const indicatorRect = indicator.getBoundingClientRect()

    // The indicator is beside the text, not below it.
    await expect(indicatorRect.left).toBeGreaterThanOrEqual(textRect.right - 1)
    await expect(
      Math.abs(centerY(indicatorRect) - centerY(textRect)),
    ).toBeLessThan(2)

    // The text is vertically centered with the input.
    await expect(
      Math.abs(centerY(textRect) - centerY(input.getBoundingClientRect())),
    ).toBeLessThan(2)
  },
}

export const RequiredIndicatorToggle: Story = {
  decorators: [
    moduleMetadata({
      imports: [TheSeamCheckboxComponent],
    }),
  ],
  render: (args) => ({
    props: {
      ...args,
      control: new FormControl(''),
    },
    template: `
      <seam-checkbox #checkbox>Required</seam-checkbox>
      <seam-form-field label="Example">
        <input seamInput [formControl]="control" [required]="checkbox.checked">
      </seam-form-field>
    `,
  }),
  play: async ({ canvasElement, fixture }) => {
    const requiredIndicatorHarness = await getHarness(
      TheSeamFormFieldRequiredIndicatorHarness,
      { canvasElement, fixture },
    )
    const checkboxHarness = await getHarness(TheSeamCheckboxHarness, {
      canvasElement,
      fixture,
    })
    await expect(await requiredIndicatorHarness.isIndicatorVisible()).toBe(
      false,
    )
    await checkboxHarness.click()
    await expect(await requiredIndicatorHarness.isIndicatorVisible()).toBe(true)
  },
}

export const Password: Story = {
  render: (args) => ({
    props: {
      ...args,
      control: new FormControl(''),
    },
    template: `
      <seam-form-field>
        <input seamInput [formControl]="control" type="password">
      </seam-form-field>
    `,
  }),
}

export const HelpText: Story = {
  render: (args) => ({
    props: {
      ...args,
      control: new FormControl(''),
    },
    template: `
      <seam-form-field label="Example" helpText="Anim elit fugiat consectetur qui ullamco nulla sunt veniam reprehenderit dolor non sint adipisicing laborum.">
        <input seamInput [formControl]="control" required>
        <ng-template seamFormFieldError="required">Valid is required.</ng-template>
      </seam-form-field>
    `,
  }),
  play: async ({ canvasElement, fixture }) => {
    const formFieldHarness = await getHarness(TheSeamFormFieldHarness, {
      canvasElement,
      fixture,
    })
    await expect(await formFieldHarness.getHelpText()).toBe(
      'Anim elit fugiat consectetur qui ullamco nulla sunt veniam reprehenderit dolor non sint adipisicing laborum.',
    )

    const helpTextId = await formFieldHarness.getHelpTextId()
    await expect(helpTextId).toBeTruthy()
    await expect(canvasElement.querySelector('input')).toHaveAttribute(
      'aria-describedby',
      helpTextId,
    )
  },
}

export const HelpTemplate: Story = {
  render: (args) => ({
    props: {
      ...args,
      control: new FormControl(''),
    },
    template: `
      <seam-form-field label="Example">
        <input seamInput [formControl]="control" required>
        <ng-template seamFormFieldHelpText>
          Et esse fugiat officia nostrud eu non excepteur ullamco magna esse aliqua fugiat fugiat.
        </ng-template>
        <ng-template seamFormFieldError="required">Valid is required.</ng-template>
      </seam-form-field>
    `,
  }),
  play: async ({ canvasElement, fixture }) => {
    const formFieldHarness = await getHarness(TheSeamFormFieldHarness, {
      canvasElement,
      fixture,
    })
    await expect(await formFieldHarness.getHelpText()).toBe(
      'Et esse fugiat officia nostrud eu non excepteur ullamco magna esse aliqua fugiat fugiat.',
    )

    const helpTextId = await formFieldHarness.getHelpTextId()
    await expect(helpTextId).toBeTruthy()
    await expect(canvasElement.querySelector('input')).toHaveAttribute(
      'aria-describedby',
      helpTextId,
    )
  },
}

export const Checkbox: Story = {
  decorators: [
    moduleMetadata({
      imports: [TheSeamCheckboxComponent],
    }),
  ],
  render: (args) => ({
    props: {
      ...args,
      control: new FormControl(false, Validators.requiredTrue),
    },
    template: `
      <seam-form-field label="Terms" helpText="Read the terms before agreeing.">
        <seam-checkbox seamInput [formControl]="control" required>I agree</seam-checkbox>
        <ng-template seamFormFieldError="required">You must agree to the terms.</ng-template>
      </seam-form-field>
    `,
  }),
  play: async ({ canvasElement, fixture }) => {
    const formFieldHarness = await getHarness(TheSeamFormFieldHarness, {
      canvasElement,
      fixture,
    })
    const checkboxHarness = await getHarness(TheSeamCheckboxHarness, {
      canvasElement,
      fixture,
    })
    const requiredIndicatorHarness = await getHarness(
      TheSeamFormFieldRequiredIndicatorHarness,
      { canvasElement, fixture },
    )
    await expect(await requiredIndicatorHarness.isIndicatorVisible()).toBe(true)
    await expect(canvasElement.querySelector('input')).toHaveAttribute(
      'aria-describedby',
      await formFieldHarness.getHelpTextId(),
    )

    await expect(await checkboxHarness.isChecked()).toBe(false)
    await formFieldHarness.clickLabel()
    await expect(await checkboxHarness.isChecked()).toBe(true)
  },
}

export const CheckboxInvalid: Story = {
  ...Checkbox,
  render: (args) => {
    const control = new FormControl(false, Validators.requiredTrue)
    control.markAsTouched()
    return {
      props: { ...args, control },
      template: `
        <seam-form-field helpText="Read the terms before agreeing.">
          <seam-checkbox seamInput [formControl]="control" required>
            I agree<seam-form-field-required-indicator class="pl-1"></seam-form-field-required-indicator>
          </seam-checkbox>
          <ng-template seamFormFieldError="required">You must agree to the terms.</ng-template>
        </seam-form-field>
      `,
    }
  },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector('input')).toHaveClass('is-invalid')
    await expect(
      canvasElement.querySelector('seam-form-field-error-list'),
    ).toHaveTextContent('You must agree to the terms.')
  },
}

export const CheckboxNative: Story = {
  render: (args) => ({
    props: {
      ...args,
      control: new FormControl(false),
    },
    template: `
      <seam-form-field label="Agree" helpText="Read the terms before agreeing.">
        <input type="checkbox" seamInput [formControl]="control">
      </seam-form-field>
    `,
  }),
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector('input')).not.toHaveClass(
      'form-control',
    )
  },
}
