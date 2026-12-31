import {
  ChangeDetectionStrategy,
  Component,
  contentChildren,
  ViewEncapsulation,
} from '@angular/core'

import { TheSeamOverlayScrollbarDirective } from '@theseam/ui-common/scrollbar'

import { TheSeamTabsNavBase } from '../tabs-nav/tabs-nav-base'
import { TheSeamRoutedTabDirective } from './routed-tab.directive'

/**
 * A nav of router links styled as tabs. The URL decides which tab is active, and
 * the page supplies the `<router-outlet>`.
 */
@Component({
  // eslint-disable-next-line @angular-eslint/component-selector
  selector: 'nav[seamRoutedTabs]',
  imports: [TheSeamOverlayScrollbarDirective],
  templateUrl: '../tabs-nav/tabs-nav.html',
  styleUrls: ['../tabs-nav/tabs-nav.scss'],
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TheSeamRoutedTabsComponent extends TheSeamTabsNavBase {
  protected readonly _tabs = contentChildren(TheSeamRoutedTabDirective, {
    descendants: true,
  })
}
