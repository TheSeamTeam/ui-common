import { TheSeamDatatableColumn } from '../models/table-column'
import { freezeFirstDataColumn } from './freeze-first-data-column'

describe('freezeFirstDataColumn', () => {
  const columns = (): TheSeamDatatableColumn[] => [
    { prop: '$$__checkbox__', checkboxable: true, $$id: 'id-checkbox' },
    { prop: 'name', name: 'Name', $$id: 'id-name' },
    { prop: 'age', name: 'Age', $$id: 'id-age' },
    { prop: 'color', name: 'Color', frozenRight: true, $$id: 'id-color' },
  ]

  it('should freeze leading utility columns and the first data column', () => {
    const result = freezeFirstDataColumn(columns())

    expect(result.map((c) => !!c.frozenLeft)).toEqual([
      true,
      true,
      false,
      false,
    ])
  })

  it('should keep frozenRight on columns it does not freeze', () => {
    const result = freezeFirstDataColumn(columns())

    expect(result.find((c) => c.prop === 'color')?.frozenRight).toBe(true)
  })

  it('should keep each column $$id', () => {
    // ngx-datatable tracks header cells and drag subscriptions by `$$id`, and
    // the datatable matches header elements back to columns. Changing it here
    // makes a column look like a different column.
    const result = freezeFirstDataColumn(columns())

    expect(result.map((c) => c.$$id)).toEqual([
      'id-checkbox',
      'id-name',
      'id-age',
      'id-color',
    ])
  })

  it('should not mutate the input columns', () => {
    const input = columns()

    freezeFirstDataColumn(input)

    expect(input).toEqual(columns())
  })

  it('should not let leading utility columns be dragged', () => {
    const result = freezeFirstDataColumn(columns())

    expect(result[0].draggable).toBe(false)
  })
})
