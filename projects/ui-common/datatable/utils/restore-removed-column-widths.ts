import { TheSeamDatatableColumn } from '../models/table-column'
import { ColumnsAlterationsChangedEvent } from '../services/columns-alterations-manager.service'
import { getColumnProp } from './get-column-prop'

/**
 * Puts back the defined width of each column whose width alteration `event`
 * removed without replacing it.
 *
 * Only those columns change. ngx-datatable writes the widths it calculates
 * onto the column objects, and the other columns must keep them, so a column
 * the user did not resize keeps its size.
 */
export function restoreRemovedColumnWidths(
  columns: TheSeamDatatableColumn[],
  definedColumns: TheSeamDatatableColumn[],
  event: ColumnsAlterationsChangedEvent,
): void {
  const addedIds = new Set(
    event.changes.filter((c) => c.type === 'added').map((c) => c.alteration.id),
  )
  const removedProps = event.changes
    .filter(
      (c) =>
        c.type === 'removed' &&
        c.alteration.type === 'width' &&
        !addedIds.has(c.alteration.id),
    )
    .map((c) => c.alteration.state.columnProp)

  for (const prop of removedProps) {
    const column = columns.find((c) => getColumnProp(c) === prop)
    const defined = definedColumns.find((c) => getColumnProp(c) === prop)
    if (column && defined) {
      column.width = defined.width
      column.canAutoResize = defined.canAutoResize
    }
  }
}
