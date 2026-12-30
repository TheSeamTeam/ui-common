import { Directive } from '@angular/core'

import { THE_SEAM_TABS_LAYOUT } from './tabs-layout-token'

/** The content area of a `seam-tabs-layout`. */
@Directive({
  selector: '[seamTabsPanel]',
  host: { class: 'seam-tabs-panel' },
  // Routed components inherit the injector of their outlet, so without this,
  // tabs on a page shown in this panel would find the outer layout.
  providers: [{ provide: THE_SEAM_TABS_LAYOUT, useValue: null }],
})
export class TheSeamTabsPanelDirective {}
