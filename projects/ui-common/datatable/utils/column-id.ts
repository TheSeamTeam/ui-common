import { TheSeamDatatableColumn } from '../models/table-column'
import { getColumnProp } from './get-column-prop'

/**
 * The `$$id` for a column, derived from its prop so it stays the same each
 * time the column objects are rebuilt.
 *
 * ngx-datatable tracks header and body cells by `$$id`, so a column whose
 * `$$id` changes has all its cells destroyed and created again.
 */
export function columnId(column: TheSeamDatatableColumn): string {
  const prop = getColumnProp(column)
  if (prop === undefined) {
    throw Error(`Column must have 'prop' or 'name' defined.`)
  }
  return `col:${String(prop)}`
}
