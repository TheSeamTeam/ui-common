import { Injectable, isDevMode } from '@angular/core'
import {
  ActivatedRoute,
  IsActiveMatchOptions,
  NavigationEnd,
  Router,
  UrlCreationOptions,
} from '@angular/router'
import {
  BehaviorSubject,
  combineLatest,
  defer,
  Observable,
  of,
  Subject,
  Subscriber,
} from 'rxjs'
import {
  distinctUntilChanged,
  filter,
  map,
  shareReplay,
  startWith,
  switchMap,
  tap,
} from 'rxjs/operators'

import { hasProperty, notNullOrUndefined } from '@theseam/ui-common/utils'

import {
  canHaveChildren,
  getItemStateProp,
  hasChildren,
  isNavItemType,
  setDefaultState,
  setItemStateProp,
} from './side-nav-utils'
import {
  ISideNavItem,
  ISideNavItemState,
  ISideNavLink,
  SideNavItemStateChanged,
  TheSeamSideNavGroupChangeSource,
  TheSeamSideNavGroupExpandedChange,
  TheSeamSideNavGroupRef,
} from './side-nav.models'

interface GroupState {
  expanded: boolean
  openedBy: 'route' | 'choice' | undefined
  /** Whether a descendant was active, as of the last update. */
  containsActive: boolean
}

function createGroupState(): GroupState {
  return { expanded: false, openedBy: undefined, containsActive: false }
}

function warn(message: string): void {
  if (isDevMode()) {
    // eslint-disable-next-line no-console
    console.warn(`[seam-side-nav] ${message}`)
  }
}

@Injectable()
export class TheSeamSideNavService {
  private readonly _updatingCount = new BehaviorSubject<number>(0)

  public readonly loading$: Observable<boolean>

  public readonly itemChanged = new Subject<SideNavItemStateChanged>()

  private readonly _groupExpandedChange =
    new Subject<TheSeamSideNavGroupExpandedChange>()
  public readonly groupExpandedChange = this._groupExpandedChange.asObservable()

  private readonly _groupChosen =
    new Subject<TheSeamSideNavGroupExpandedChange>()
  /**
   * Every explicit user or app choice, even when the group was already in that
   * state.
   */
  public readonly groupChosen = this._groupChosen.asObservable()

  private _items: ISideNavItem[] = []

  /** The groups in the most recently set items. */
  private readonly _groups = new Set<ISideNavItem>()
  private readonly _groupsById = new Map<string, ISideNavItem>()

  /** Outlives the items, so replaced items keep their state. */
  private readonly _groupStatesById = new Map<string, GroupState>()
  private readonly _groupStatesByItem = new WeakMap<ISideNavItem, GroupState>()

  private readonly _pendingGroupChanges: TheSeamSideNavGroupExpandedChange[] =
    []
  private _settingItems = false
  private readonly _warnedIds = new Set<string>()

  constructor(private readonly _router: Router) {
    this.loading$ = this._updatingCount.pipe(
      map((count) => count > 0),
      distinctUntilChanged(),
      shareReplay({ bufferSize: 1, refCount: true }),
    )
  }

  public createItemsObservable(
    items: ISideNavItem[],
  ): Observable<ISideNavItem[]> {
    return defer(() => {
      this._setItems(items)
      return new Observable((subscriber: Subscriber<ISideNavItem[]>) => {
        const stateChangeSub = this.itemChanged
          .pipe(
            switchMap(() => this.loading$.pipe(filter((loading) => !loading))),
          )
          .subscribe(() => {
            subscriber.next(items)
          })

        const routeChangeSub = this._router.events
          .pipe(
            filter((event) => event instanceof NavigationEnd),
            // ).subscribe(() => linkItems.forEach(itm => this.updateItemState(itm)))
          )
          .subscribe(() => {
            try {
              this._refreshGroups()
              this.updateItemsStates(items)
            } catch (err) {
              subscriber.error(err)
            }
          })

        return () => {
          stateChangeSub.unsubscribe()
          routeChangeSub.unsubscribe()
        }
      }).pipe(startWith(items))
    })
  }

  /**
   * Waits to emit group changes until `fn` is done, so listeners never see a
   * partially updated state.
   */
  private _update(fn: () => void): void {
    this._updatingCount.next(this._updatingCount.value + 1)

    try {
      fn()
    } finally {
      this._updatingCount.next(this._updatingCount.value - 1)
    }

    if (this._updatingCount.value === 0) {
      for (const change of this._pendingGroupChanges.splice(0)) {
        this._groupExpandedChange.next(change)
      }
    }
  }

  public updateItemsStates(items: ISideNavItem[]): void {
    this._update(() => {
      for (const item of items) {
        if (hasChildren(item)) {
          this.updateItemsStates(item.children)
        }

        this.updateItemState(item)
      }
    })
  }

  public updateItemState(item: ISideNavItem): void {
    this._update(() => {
      setDefaultState(item)

      if (isNavItemType(item, 'link')) {
        const url = this._getUrl(item)
        if (notNullOrUndefined(url)) {
          const opts = this._getMatchOptions(item)
          this.setItemStateProp(
            item,
            'active',
            this._router.isActive(url, opts),
          )
        }
      }

      if (hasChildren(item)) {
        this._updateGroupFromRoute(item)
      } else {
        this.setItemStateProp(item, 'expanded', false)
      }
    })
  }

  /**
   * The route only acts on a group when the active page moves into or out of
   * it, and only closes a group that it opened.
   */
  private _updateGroupFromRoute(item: ISideNavItem): void {
    const state = this._getGroupState(item)
    const containsActive = this._containsActive(item)

    if (containsActive && !state.containsActive) {
      if (!state.expanded) {
        state.expanded = true
        state.openedBy = 'route'
      }
    } else if (!containsActive && state.containsActive) {
      if (state.openedBy === 'route') {
        state.expanded = false
        state.openedBy = undefined
      }
    }
    state.containsActive = containsActive

    this._applyGroupState(item, 'route')
  }

  private _containsActive(item: ISideNavItem): boolean {
    return (
      hasChildren(item) &&
      item.children.some(
        (child) =>
          getItemStateProp(child, 'active') || this._containsActive(child),
      )
    )
  }

  private _getGroupState(item: ISideNavItem): GroupState {
    const id = this.getGroupId(item)
    let state =
      id !== undefined
        ? this._groupStatesById.get(id)
        : this._groupStatesByItem.get(item)

    if (!state) {
      state = createGroupState()
      if (id !== undefined) {
        this._groupStatesById.set(id, state)
      } else {
        this._groupStatesByItem.set(item, state)
      }
    }

    return state
  }

  /**
   * The item's `id`, unless an earlier item is already using it.
   */
  public getGroupId(item: ISideNavItem): string | undefined {
    const id = canHaveChildren(item) ? item.id : undefined
    return id !== undefined && this._groupsById.get(id) === item
      ? id
      : undefined
  }

  private _applyGroupState(
    item: ISideNavItem,
    source: TheSeamSideNavGroupChangeSource,
  ): void {
    const { expanded } = this._getGroupState(item)
    if (getItemStateProp(item, 'expanded') === expanded) {
      return
    }

    this.setItemStateProp(item, 'expanded', expanded)
    if (!this._settingItems) {
      this._pendingGroupChanges.push({ item, expanded, source })
    }
  }

  private _setItems(items: ISideNavItem[]): void {
    this._items = items
    this._refreshGroups()

    this._settingItems = true
    try {
      this.updateItemsStates(items)
    } finally {
      this._settingItems = false
    }
  }

  /**
   * Apps can add children to existing items without setting new items, so this
   * can't only be done when items are set.
   */
  private _refreshGroups(): void {
    this._groups.clear()
    this._groupsById.clear()
    this._collectGroups(this._items)
  }

  private _collectGroups(items: ISideNavItem[]): void {
    for (const item of items) {
      if (!hasChildren(item)) {
        continue
      }

      this._groups.add(item)
      if (item.id !== undefined) {
        if (!this._groupsById.has(item.id)) {
          this._groupsById.set(item.id, item)
        } else if (!this._warnedIds.has(item.id)) {
          this._warnedIds.add(item.id)
          warn(`Multiple items have the id '${item.id}'. Using the first.`)
        }
      }

      this._collectGroups(item.children)
    }
  }

  private _findGroup(group: TheSeamSideNavGroupRef): ISideNavItem | undefined {
    const item = this._lookUpGroup(group)
    if (item) {
      return item
    }

    this._refreshGroups()
    return this._lookUpGroup(group)
  }

  private _lookUpGroup(
    group: TheSeamSideNavGroupRef,
  ): ISideNavItem | undefined {
    if (typeof group === 'string') {
      return this._groupsById.get(group)
    }

    if (this._groups.has(group)) {
      return group
    }

    // The items may have been replaced since the app got the reference.
    return canHaveChildren(group) && group.id !== undefined
      ? this._groupsById.get(group.id)
      : undefined
  }

  public setGroupExpanded(
    group: TheSeamSideNavGroupRef,
    expanded: boolean,
    source: 'user' | 'app',
  ): void {
    const item = this._findGroup(group)
    if (!item) {
      warn(
        typeof group === 'string'
          ? `No group found with id '${group}'.`
          : `The item is not a group in this side nav.`,
      )
      return
    }

    this._update(() => {
      const state = this._getGroupState(item)
      state.expanded = expanded
      state.openedBy = expanded ? 'choice' : undefined
      this._applyGroupState(item, source)
    })

    this._groupChosen.next({ item, expanded, source })
  }

  public toggleGroup(
    group: TheSeamSideNavGroupRef,
    source: 'user' | 'app',
  ): void {
    this.setGroupExpanded(group, !this.isGroupExpanded(group), source)
  }

  public isGroupExpanded(group: TheSeamSideNavGroupRef): boolean {
    const item = this._findGroup(group)
    return item !== undefined && this._getGroupState(item).expanded
  }

  /**
   * Applies saved state. A group containing the active page stays open. State
   * for an id that isn't in the current items is kept for when it arrives.
   */
  public restoreGroups(groups: Record<string, boolean>): void {
    this._update(() => {
      for (const [id, expanded] of Object.entries(groups)) {
        const state = this._groupStatesById.get(id) ?? createGroupState()
        state.expanded = expanded || state.containsActive
        state.openedBy = expanded
          ? 'choice'
          : state.containsActive
            ? 'route'
            : undefined
        this._groupStatesById.set(id, state)

        const item = this._groupsById.get(id)
        if (item) {
          this._applyGroupState(item, 'preferences')
        }
      }
    })
  }

  private _getNavExtras(item: ISideNavLink): UrlCreationOptions {
    const navigationExtras: UrlCreationOptions = {}
    if (hasProperty(item, 'queryParams')) {
      navigationExtras.queryParams = item.queryParams
    }
    if (hasProperty(item, 'fragment')) {
      navigationExtras.fragment = item.fragment
    }
    if (hasProperty(item, 'queryParamsHandling')) {
      navigationExtras.queryParamsHandling = item.queryParamsHandling
    }
    if (hasProperty(item, 'preserveFragment')) {
      navigationExtras.preserveFragment = item.preserveFragment
    }
    return navigationExtras
  }

  private _getUrl(item: ISideNavLink): string | null {
    const link = item.link

    if (typeof link === 'string') {
      return this._router
        .createUrlTree([link], this._getNavExtras(item))
        .toString()
    } else if (Array.isArray(link)) {
      return this._router
        .createUrlTree(link, this._getNavExtras(item))
        .toString()
    }

    return null
  }

  private _getMatchOptions(item: ISideNavLink): IsActiveMatchOptions {
    const defaultMatchOpts: IsActiveMatchOptions = {
      paths: 'subset',
      queryParams: 'subset',
      fragment: 'ignored',
      matrixParams: 'ignored',
    }

    if (hasProperty(item, 'matchOptions')) {
      return {
        ...defaultMatchOpts,
        ...item.matchOptions,
      }
    }

    return defaultMatchOpts
  }

  public setItemStateProp<K extends keyof ISideNavItemState>(
    item: ISideNavItem,
    prop: K,
    value: ISideNavItemState[K],
  ): void {
    const currentValue = getItemStateProp(item, prop)
    if (currentValue !== value) {
      setItemStateProp(item, prop, value)

      const changed: SideNavItemStateChanged = {
        item,
        prop,
        prevValue: currentValue,
        newValue: value,
      }
      this.itemChanged.next(changed)
    }
  }
}
