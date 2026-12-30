import type { TheSeamPreferencesBase } from '@theseam/ui-common/services'

export interface TheSeamSideNavPreferences extends TheSeamPreferencesBase {
  version: 1
  navExpanded?: boolean
  groups?: { [id: string]: boolean }
}

export const EMPTY_SIDE_NAV_PREFERENCES: TheSeamSideNavPreferences = {
  version: 1,
}

/**
 * Keeps only the valid parts of stored preferences. An unknown version is
 * treated as empty.
 */
export function sanitizeSideNavPreferences(
  value: unknown,
): TheSeamSideNavPreferences {
  const preferences: TheSeamSideNavPreferences = {
    ...EMPTY_SIDE_NAV_PREFERENCES,
  }

  if (!isRecord(value) || value['version'] !== preferences.version) {
    return preferences
  }

  if (typeof value['navExpanded'] === 'boolean') {
    preferences.navExpanded = value['navExpanded']
  }

  if (isRecord(value['groups'])) {
    const groups = Object.entries(value['groups']).filter(
      (entry): entry is [string, boolean] => typeof entry[1] === 'boolean',
    )
    if (groups.length > 0) {
      preferences.groups = Object.fromEntries(groups)
    }
  }

  return preferences
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
