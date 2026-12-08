import { HideColumnColumnsAlteration } from '../models/columns-alterations/hide-column.columns-alteration'
import { WidthColumnsAlteration } from '../models/columns-alterations/width.columns-alteration'
import { TheSeamDatatableColumn } from '../models/table-column'
import { restoreRemovedColumnWidths } from './restore-removed-column-widths'

describe('restoreRemovedColumnWidths', () => {
  const defined = (): TheSeamDatatableColumn[] => [
    { prop: 'name', width: 100, canAutoResize: true },
    { prop: 'age', width: 120, canAutoResize: true },
  ]

  // As ngx-datatable and the width alterations leave them.
  const current = (): TheSeamDatatableColumn[] => [
    { prop: 'name', width: 500, canAutoResize: false },
    { prop: 'age', width: 267, canAutoResize: true },
  ]

  const width = (prop: string, w?: number) =>
    new WidthColumnsAlteration(
      { columnProp: prop, width: w, canAutoResize: w === undefined },
      true,
    )

  it('should restore the defined width of a removed width alteration', () => {
    const columns = current()

    restoreRemovedColumnWidths(columns, defined(), {
      changes: [{ type: 'removed', alteration: width('name', 500) }],
    })

    expect(columns[0]).toEqual({
      prop: 'name',
      width: 100,
      canAutoResize: true,
    })
  })

  it('should leave the other columns widths alone', () => {
    const columns = current()

    restoreRemovedColumnWidths(columns, defined(), {
      changes: [{ type: 'removed', alteration: width('name', 500) }],
    })

    expect(columns[1]).toEqual(current()[1])
  })

  it('should not restore a width alteration that was replaced', () => {
    const columns = current()

    restoreRemovedColumnWidths(columns, defined(), {
      changes: [
        { type: 'removed', alteration: width('name', 500) },
        { type: 'added', alteration: width('name', 600) },
      ],
    })

    expect(columns).toEqual(current())
  })

  it('should ignore other alteration types', () => {
    const columns = current()

    restoreRemovedColumnWidths(columns, defined(), {
      changes: [
        {
          type: 'removed',
          alteration: new HideColumnColumnsAlteration(
            { columnProp: 'name', hidden: true },
            true,
          ),
        },
      ],
    })

    expect(columns).toEqual(current())
  })
})
