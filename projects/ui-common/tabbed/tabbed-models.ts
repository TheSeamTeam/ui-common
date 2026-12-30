import { TemplateRef } from '@angular/core'

export interface TheSeamTabbedTabAccessor {
  isActive: boolean
}

export interface TheSeamTabbedTabContentAccessor {
  isActive: boolean
}

export interface TheSeamTabbedItemAccessor {
  tabbedTabTpl?: TemplateRef<TheSeamTabbedTabAccessor>
  tabbedContentTpl?: TemplateRef<TheSeamTabbedTabContentAccessor>
  /**
   * @deprecated Use routed tabs (`nav[seamRoutedTabs]`) from
   * `@theseam/ui-common/tabs` instead.
   */
  contentFromRoute: boolean
}
