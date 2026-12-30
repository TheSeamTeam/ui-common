import { inject, Injectable, isDevMode } from '@angular/core'
import { catchError, defer, EMPTY, map, Observable, take } from 'rxjs'

import { TheSeamPreferencesManagerService } from '@theseam/ui-common/services'

import {
  EMPTY_SIDE_NAV_PREFERENCES,
  sanitizeSideNavPreferences,
  TheSeamSideNavPreferences,
} from './side-nav-preferences'
import { THESEAM_SIDE_NAV_PREFERENCES_ACCESSOR } from './side-nav-tokens'

type Choices = Omit<TheSeamSideNavPreferences, 'version'>

interface Connection {
  key: string
  /** Choices made before loading finished. */
  pending: Choices
  /** What is stored. Not set until loading succeeds. */
  stored?: TheSeamSideNavPreferences
}

/**
 * Loads a side nav's preferences once, then saves the choices made after that.
 *
 * Every save replaces the whole stored value, so nothing is saved until loading
 * succeeds.
 */
@Injectable()
export class SideNavPreferencesService {
  private readonly _manager = inject(TheSeamPreferencesManagerService)
  private readonly _accessor = inject(THESEAM_SIDE_NAV_PREFERENCES_ACCESSOR, {
    optional: true,
  })

  private _connection: Connection | undefined

  /**
   * Emits the saved preferences once, without anything chosen since connecting,
   * then completes. Completes without emitting when there is no accessor or
   * loading fails.
   */
  public connect(key: string): Observable<TheSeamSideNavPreferences> {
    const accessor = this._accessor
    if (!accessor) {
      return EMPTY
    }

    return defer(() => {
      const connection: Connection = { key, pending: {} }
      this._connection = connection

      return this._manager
        .preferences(key, accessor, EMPTY_SIDE_NAV_PREFERENCES)
        .pipe(
          take(1),
          map((value) =>
            this._loaded(connection, sanitizeSideNavPreferences(value)),
          ),
        )
    }).pipe(
      catchError((err) => {
        this._connection = undefined
        logError(err)
        return EMPTY
      }),
    )
  }

  public disconnect(): void {
    this._connection = undefined
  }

  public saveNavExpanded(expanded: boolean): void {
    this._save({ navExpanded: expanded })
  }

  public saveGroupExpanded(id: string, expanded: boolean): void {
    this._save({ groups: { [id]: expanded } })
  }

  private _loaded(
    connection: Connection,
    saved: TheSeamSideNavPreferences,
  ): TheSeamSideNavPreferences {
    const { pending } = connection
    connection.stored = saved
    if (Object.keys(pending).length > 0) {
      this._save(pending)
    }

    return sanitizeSideNavPreferences({
      ...saved,
      navExpanded:
        pending.navExpanded === undefined ? saved.navExpanded : undefined,
      groups: Object.fromEntries(
        Object.entries(saved.groups ?? {}).filter(
          ([id]) => pending.groups?.[id] === undefined,
        ),
      ),
    })
  }

  private _save(choices: Choices): void {
    const connection = this._connection
    if (!connection) {
      return
    }

    if (!connection.stored) {
      connection.pending = mergeChoices(connection.pending, choices)
      return
    }

    connection.stored = mergeChoices(connection.stored, choices)
    try {
      this._manager.update(connection.key, connection.stored)
    } catch (err) {
      logError(err)
    }
  }
}

function mergeChoices<T extends Choices>(target: T, choices: Choices): T {
  const merged = { ...target, ...choices }
  if (choices.groups) {
    merged.groups = { ...target.groups, ...choices.groups }
  }
  return merged
}

function logError(err: unknown): void {
  if (isDevMode()) {
    // eslint-disable-next-line no-console
    console.error('[seam-side-nav] Preferences error.', err)
  }
}
