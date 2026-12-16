import { isDevMode } from '@angular/core'
import {
  defaultIfEmpty,
  defer,
  map,
  Observable,
  ReplaySubject,
  take,
} from 'rxjs'

import { ITheSeamDashboardWidgetsPreferencesAccessor } from '../dashboard-widgets/dashboard-widgets-preferences-accessor'
import {
  TheSeamDashboardGridItem,
  TheSeamDashboardGridRange,
} from './dashboard-grid.models'
import {
  emptyGridPreferences,
  parseGridPreferences,
  TheSeamDashboardGridPreferences,
  withHiddenItems,
} from './grid-preferences'

const KEY_PREFIX = 'dashboard-grid:'

type Layouts = TheSeamDashboardGridPreferences['layouts']
/** `null` means the range's layout should be removed. */
type Change = readonly TheSeamDashboardGridItem[] | null

/**
 * Loads and saves the layouts of one dashboard.
 *
 * All ranges are stored in one value, so every save includes what was stored
 * for the other ranges. Until that is known, nothing is written.
 *
 * Saves aren't tied to any subscription. They finish even if the component that
 * asked for them is destroyed.
 */
export class GridPreferencesStore {
  private readonly _key: string

  /** What is stored, as far as we know. */
  private _stored: Layouts = {}
  private _status: 'unknown' | 'loading' | 'loaded' | 'protected' = 'unknown'

  private readonly _unsaved = new Map<TheSeamDashboardGridRange, Change>()
  private _isSaving = false

  constructor(
    private readonly _accessor: ITheSeamDashboardWidgetsPreferencesAccessor | null,
    preferencesKey: string | undefined,
  ) {
    this._key = `${KEY_PREFIX}${preferencesKey}`
    if (!preferencesKey) {
      this._accessor = null
    }
  }

  /** Emits once, then completes. Emits empty preferences if loading fails. */
  public load(): Observable<TheSeamDashboardGridPreferences> {
    const result = new ReplaySubject<TheSeamDashboardGridPreferences>(1)
    this._read(() => {
      result.next({ ...emptyGridPreferences(), layouts: this._stored })
      result.complete()
      if (this._unsaved.size > 0 && this._status === 'loaded') {
        this._write()
      }
    })
    return result.asObservable()
  }

  /** Saves a range's layout, or removes it if `items` is null. */
  public save(range: TheSeamDashboardGridRange, items: Change): void {
    if (!this._accessor) {
      return
    }

    this._unsaved.set(range, items)

    if (this._status === 'protected') {
      this._warn('they were saved by a newer version')
    } else if (this._status === 'unknown') {
      this._read(() => {
        if (this._status === 'loaded') {
          this._write()
        } else {
          this._warn('the saved layouts could not be loaded')
        }
      })
    } else if (this._status === 'loaded' && !this._isSaving) {
      this._write()
    }
  }

  private _read(done: () => void): void {
    if (!this._accessor) {
      done()
      return
    }

    this._status = 'loading'
    const accessor = this._accessor
    // `defer` also catches errors that aren't emitted, but thrown.
    defer(() => accessor.get(this._key))
      .pipe(
        take(1),
        defaultIfEmpty(''),
        map((value) => parseGridPreferences(value)),
      )
      .subscribe({
        next: (parsed) => {
          this._status = parsed.status === 'newer' ? 'protected' : 'loaded'
          this._stored =
            parsed.status === 'ok' ? parsed.preferences.layouts : {}
          done()
        },
        error: () => {
          this._status = 'unknown'
          done()
        },
      })
  }

  private _write(): void {
    const changes = new Map(this._unsaved)
    const layouts = { ...this._stored }
    for (const [range, items] of changes) {
      if (items) {
        layouts[range] = {
          items: withHiddenItems(items, this._stored[range]?.items),
        }
      } else {
        delete layouts[range]
      }
    }

    const finish = () => {
      this._isSaving = false
      const hasNewChanges = [...this._unsaved].some(
        ([range, items]) => changes.get(range) !== items,
      )
      if (hasNewChanges) {
        this._write()
      }
    }

    this._isSaving = true
    const accessor = this._accessor!
    const value = JSON.stringify({ ...emptyGridPreferences(), layouts })
    defer(() => accessor.update(this._key, value))
      .pipe(take(1), defaultIfEmpty(''))
      .subscribe({
        next: () => {
          this._stored = layouts
          for (const [range, items] of changes) {
            if (this._unsaved.get(range) === items) {
              this._unsaved.delete(range)
            }
          }
          finish()
        },
        error: () => {
          // Kept in `_unsaved`, so the next save includes them.
          this._warn('saving failed')
          finish()
        },
      })
  }

  private _warn(reason: string): void {
    if (isDevMode()) {
      // eslint-disable-next-line no-console
      console.warn(
        `[TheSeamDashboardGridComponent] Layout changes for '${this._key}' are not saved, because ${reason}.`,
      )
    }
  }
}
