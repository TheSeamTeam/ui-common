import {
  ChangeDetectionStrategy,
  Component,
  ViewEncapsulation,
} from '@angular/core'

/** Gives the tabs inside it the underline look. */
@Component({
  selector: 'seam-story-underline-theme',
  template: '<ng-content />',
  styleUrls: ['./story-underline-theme.component.scss'],
  encapsulation: ViewEncapsulation.None,
  host: { class: 'story-underline', style: 'display: block' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StoryUnderlineThemeComponent {}
