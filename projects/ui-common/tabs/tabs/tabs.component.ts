import {
  afterRenderEffect,
  ChangeDetectionStrategy,
  Component,
  computed,
  contentChildren,
  inject,
  input,
  linkedSignal,
  output,
  signal,
  untracked,
  ViewEncapsulation,
} from '@angular/core'

import { TheSeamOverlayScrollbarDirective } from '@theseam/ui-common/scrollbar'

import { TheSeamTabsConnector } from '../tabs-layout/tabs-connector'
import { THE_SEAM_TABS_LAYOUT } from '../tabs-layout/tabs-layout-token'
import { TheSeamTabsNavBase } from '../tabs-nav/tabs-nav-base'
import { TheSeamTabDirective } from './tab.directive'
import { THE_SEAM_TABS_GROUP, TheSeamTabsGroup } from './tabs-group'

/**
 * Why the active tab changed.
 *
 * - `user`: the user picked a tab.
 * - `page`: `activeTab` changed, or the tab it already named became available.
 * - `fallback`: the active tab was removed, or `activeTab` was cleared or set to
 *   an unknown name.
 */
export type TheSeamTabChangeSource = 'user' | 'page' | 'fallback'

export interface TheSeamTabChangeEvent {
  /** The tab that is active now. */
  name: string
  previousName: string
  source: TheSeamTabChangeSource
}

/** The tab that the user or page last asked for. */
interface TabRequest {
  readonly name: string | undefined | null
  readonly source: 'user' | 'page'
}

interface TabSelection {
  readonly name: string | undefined
  readonly source: TheSeamTabChangeSource
  /** A tab that doesn't exist, and is shown if it is added. */
  readonly waitingFor?: string | null
  readonly request?: TabRequest
}

/**
 * Tabs whose content is in the page's template, in a `seamTabContent` for each
 * tab. Use routed tabs when the content can be child routes.
 */
@Component({
  // eslint-disable-next-line @angular-eslint/component-selector
  selector: '[seamTabs]',
  exportAs: 'seamTabs',
  imports: [TheSeamOverlayScrollbarDirective],
  templateUrl: '../tabs-nav/tabs-nav.html',
  styleUrls: ['../tabs-nav/tabs-nav.scss'],
  encapsulation: ViewEncapsulation.None,
  host: {
    role: 'tablist',
    '[attr.aria-orientation]': 'resolvedDirection()',
    '(keydown)': '_onKeydown($event)',
    '(focusin)': '_onFocusin($event)',
    '(focusout)': '_focusedTab.set(undefined)',
  },
  providers: [
    { provide: THE_SEAM_TABS_GROUP, useExisting: TheSeamTabsComponent },
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TheSeamTabsComponent
  extends TheSeamTabsNavBase
  implements TheSeamTabsGroup
{
  // Not the connector of an outer layout, when nested in its panel.
  private readonly _connector = inject(THE_SEAM_TABS_LAYOUT, { optional: true })
    ? inject(TheSeamTabsConnector, { optional: true })
    : null

  /** The tab to show. Without a match, the first enabled tab is shown. */
  readonly activeTab = input<string | undefined | null>()

  /**
   * Emits the name of the active tab whenever it changes, whatever the cause,
   * except for the initial tab.
   */
  readonly activeTabChange = output<string>()

  /** Emits with `activeTabChange`, and says why the active tab changed. */
  readonly tabChange = output<TheSeamTabChangeEvent>()

  protected readonly _tabs = contentChildren(TheSeamTabDirective, {
    descendants: true,
  })

  /** The name in the last change that was emitted, if it was a fallback. */
  private _emittedFallback: string | undefined

  private readonly _request = linkedSignal<TabRequest>(() => ({
    name: this.activeTab(),
    source: 'page',
  }))

  private readonly _selection = linkedSignal<
    { request: TabRequest; tabs: readonly TheSeamTabDirective[] },
    TabSelection
  >({
    source: () => ({ request: this._request(), tabs: this._tabs() }),
    computation: ({ request, tabs }, previous) => {
      const last = previous?.value
      // Deciding now could create the content of the wrong tab, and then
      // destroy it when the rest of the tabs have their names.
      if (tabs.some((tab) => !tab._isReady())) {
        return last ?? { name: undefined, source: 'fallback' }
      }

      const has = (name: string | undefined | null): name is string =>
        tabs.some((tab) => tab.seamTab() === name)
      // A two-way binding sends back the fallback it was given, which doesn't mean
      // that the page stopped wanting the tab it named before.
      const isEcho =
        request.source === 'page' &&
        request.name === this._emittedFallback &&
        request.name === last?.name
      const isNewRequest = request !== last?.request && !isEcho

      if (isNewRequest && has(request.name)) {
        return { name: request.name, source: request.source, request }
      }

      const waitingFor = isNewRequest ? request.name : last?.waitingFor
      if (has(waitingFor)) {
        return { name: waitingFor, source: 'page', request }
      }
      if (!isNewRequest && last && has(last.name)) {
        return { ...last, request }
      }
      const name = tabs.find((tab) => !tab.disabled())?.seamTab()
      return {
        name,
        source: 'fallback',
        // A removed tab isn't waited for, unless no other tab replaced it, as
        // when the tabs are reloaded.
        waitingFor:
          name === undefined && !isNewRequest
            ? (waitingFor ?? last?.name)
            : waitingFor,
        request,
      }
    },
  })

  /** The name of the tab being shown, including the initial one. */
  readonly currentTab = computed(() => this._selection().name)

  readonly _focusedTab = signal<TheSeamTabDirective | undefined>(undefined)

  private readonly _enabledTabs = computed(() =>
    this._tabs().filter((tab) => tab._isReady() && !tab.disabled()),
  )

  readonly activeTabId = computed(() =>
    this._tabs()
      .find((tab) => tab._isReady() && tab.isActive())
      ?.id(),
  )

  readonly panelId = computed(() => this._connector?.panelId())

  readonly tabStop = computed(() => {
    const tabs = this._enabledTabs()
    const focused = this._focusedTab()
    const tab: TheSeamTabDirective | undefined =
      tabs.find((t) => t === focused) ??
      tabs.find((t) => t.isActive()) ??
      tabs[0]
    return tab?.seamTab()
  })

  constructor() {
    super()
    this._connector?.connectGroup(this)

    // After rendering, so a page can change what it has already rendered.
    let lastName: string | undefined
    afterRenderEffect(() => {
      const { name, source } = this._selection()
      if (name === undefined || name === lastName) {
        return
      }
      const previousName = lastName
      lastName = name
      if (previousName === undefined) {
        return
      }
      this._emittedFallback = source === 'fallback' ? name : undefined
      untracked(() => {
        this.activeTabChange.emit(name)
        this.tabChange.emit({ name, previousName, source })
      })
    })
  }

  select(name: string): void {
    this._request.set({ name, source: 'user' })
  }

  _onFocusin(event: FocusEvent): void {
    this._focusedTab.set(this._findTab(event))
  }

  /** Moves focus only. The buttons handle Enter and Space. */
  _onKeydown(event: KeyboardEvent): void {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
      return
    }
    const tabs = this._enabledTabs()
    const current = this._findTab(event)
    if (!current || tabs.length === 0) {
      return
    }

    const isVertical = this.resolvedDirection() === 'vertical'
    const isRtl = getComputedStyle(current.element).direction === 'rtl'
    const nextKey = isVertical
      ? 'ArrowDown'
      : isRtl
        ? 'ArrowLeft'
        : 'ArrowRight'
    const previousKey = isVertical
      ? 'ArrowUp'
      : isRtl
        ? 'ArrowRight'
        : 'ArrowLeft'

    const index = tabs.indexOf(current)
    let target: TheSeamTabDirective | undefined
    switch (event.key) {
      case nextKey:
        target = tabs[(index + 1) % tabs.length]
        break
      case previousKey:
        target = tabs[(Math.max(index, 0) + tabs.length - 1) % tabs.length]
        break
      case 'Home':
        target = tabs[0]
        break
      case 'End':
        target = tabs[tabs.length - 1]
        break
    }
    if (target) {
      event.preventDefault()
      target.element.focus()
    }
  }

  private _findTab(event: Event): TheSeamTabDirective | undefined {
    return this._tabs().find((tab) =>
      tab.element.contains(event.target as Node),
    )
  }
}
