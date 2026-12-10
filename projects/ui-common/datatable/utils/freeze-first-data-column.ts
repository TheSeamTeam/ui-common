import { TheSeamDatatableColumn } from '../models/table-column'

function isLeadingUtility(column: TheSeamDatatableColumn): boolean {
  return (
    !!column.checkboxable ||
    column.prop === '$$__checkbox__' ||
    (!column.name && !String(column.prop).startsWith('$$'))
  )
}

/**
 * Sets `frozenLeft` on the first visible data column and on all leading utility
 * columns (checkbox, document-link icons). Call on the already-filtered visible
 * column list; does not reorder the array, so alteration indices stay intact.
 */
export function freezeFirstDataColumn(
  columns: TheSeamDatatableColumn[],
): TheSeamDatatableColumn[] {
  const first = columns.find(
    (c) => !isLeadingUtility(c) && !!c.name && !c.hidden,
  )
  return columns.map((c) => {
    const pinned = isLeadingUtility(c) || c === first
    return {
      ...c,
      frozenLeft: pinned || (!c.name && !!c.frozenLeft),
      frozenRight: pinned ? false : c.frozenRight,
      draggable: isLeadingUtility(c) ? false : c.draggable,
    }
  })
}
