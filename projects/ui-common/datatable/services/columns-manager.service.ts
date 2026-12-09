import {
  Injectable,
  KeyValueChanges,
  KeyValueDiffer,
  KeyValueDiffers,
  TemplateRef,
} from '@angular/core'
import {
  BehaviorSubject,
  combineLatest,
  defer,
  EMPTY,
  Observable,
  of,
  Subject,
} from 'rxjs'
import {
  auditTime,
  map,
  shareReplay,
  startWith,
  switchMap,
} from 'rxjs/operators'

import {
  DataTableColumnCellTreeToggle,
  DataTableColumnDirective,
  DataTableColumnHeaderDirective,
  SelectionType,
  TableColumn,
  TableColumnProp,
} from '@marklb/ngx-datatable'

import { hasProperty, notNullOrUndefined } from '@theseam/ui-common/utils'

import {
  DatatableColumnComponent,
  isColumnBoundToProp,
} from '../datatable-column/datatable-column.component'
import { DatatableRowActionItemDirective } from '../directives/datatable-row-action-item.directive'
import { TheSeamDatatableColumn } from '../models/table-column'
import { createActionMenuColumn } from '../utils/create-action-menu-column'
import { createCheckboxColumn } from '../utils/create-checkbox-column'
import { getColumnProp } from '../utils/get-column-prop'
import { columnId } from '../utils/column-id'
import { setColumnDefaults } from '../utils/set-column-defaults'
import { translateTemplateColumns } from '../utils/translate-templates'
import { DatatableColumnChangesService } from './datatable-column-changes.service'
import { ColumnsFiltersService } from './columns-filters.service'
import { ColumnsDataFilter } from '../models/columns-data-filter'
import { ActionItemColumnPosition } from '../models/action-item-column-position'

enum ColumnsTypes {
  Input,
  Template,
  Result,
}

export type InternalColumnsGetter = () => TableColumn[]

@Injectable()
export class ColumnsManagerService {
  private readonly _updateColumns = new Subject<void>()

  private readonly _inputColumns = new BehaviorSubject<
    TheSeamDatatableColumn[]
  >([])
  private readonly _templateColumns = new BehaviorSubject<
    DatatableColumnComponent[]
  >([])

  private readonly _inpColDiffersMap = new Map<
    TableColumnProp,
    KeyValueDiffer<any, any>
  >()
  private readonly _tplColDiffersMap = new Map<
    TableColumnProp,
    KeyValueDiffer<any, any>
  >()
  private readonly _resultColDiffersMap = new Map<
    TableColumnProp,
    KeyValueDiffer<any, any>
  >()
  private _colPropsDiffer?: KeyValueDiffer<any, any>

  /** The last merge's columns, by prop. */
  private _previousColumns = new Map<TableColumnProp, TheSeamDatatableColumn>()

  private _internalColumnsGetter?: InternalColumnsGetter

  private _selectionType: SelectionType | undefined
  private _rowActionItem: DatatableRowActionItemDirective | undefined
  private _actionMenuCellTpl:
    | TemplateRef<DataTableColumnDirective<any>>
    | undefined
  private _actionItemColumnPosition: ActionItemColumnPosition | undefined
  private _blankHeaderTpl:
    | TemplateRef<DataTableColumnHeaderDirective>
    | undefined
  private _treeToggleTpl: TemplateRef<DataTableColumnCellTreeToggle> | undefined
  private _headerTpl: TemplateRef<DataTableColumnHeaderDirective> | undefined
  private _cellTypeSelectorTpl:
    | TemplateRef<DataTableColumnDirective<any>>
    | undefined

  // TODO: Consider making this a columns changed obervable, to make changes more predictable.
  public readonly columns$: Observable<TheSeamDatatableColumn[]>

  constructor(
    private readonly _differs: KeyValueDiffers,
    private readonly _columnChangesService: DatatableColumnChangesService,
    private readonly _columnsFilters: ColumnsFiltersService,
  ) {
    const templateColumns$ =
      this._columnChangesService.columnInputChanges$.pipe(
        startWith(undefined),
        switchMap(() => {
          return this._templateColumns
            .asObservable()
            .pipe(map(translateTemplateColumns))
        }),
      )

    this.columns$ = defer(() => {
      let isFirst = true
      return combineLatest([
        this._inputColumns.asObservable(),
        templateColumns$,
        this._updateColumns
          .asObservable()
          .pipe(auditTime(0), startWith(undefined)),
      ]).pipe(
        switchMap(([inputColumns, templateColumns]) => {
          const cols = this._mergeColumns(inputColumns, templateColumns)

          const hasColumnsChanged = this._hasColumnsChanged(cols)

          // TODO: Look for columns added/removed and remove the removed columns
          // differs, not just changes to columns.
          const hasAddedOrRemovedColumns = this._hasAddedOrRemovedColumns(cols)

          // NOTE: Both checks need to be run, even though only one needs to be
          // true, because their differs need to be called.
          if (hasColumnsChanged || hasAddedOrRemovedColumns || isFirst) {
            isFirst = false
            // Update the filters service with the new columns
            this._columnsFilters.setColumns(cols)
            return of(cols)
          }

          return EMPTY
        }),
      )
    }).pipe(shareReplay({ refCount: true, bufferSize: 1 }))
  }

  public setInputColumns(columns: TheSeamDatatableColumn[]): void {
    this._inputColumns.next(columns)
  }

  public setTemplateColumns(columns: DatatableColumnComponent[]): void {
    this._templateColumns.next(columns)
  }

  public setInternalColumnsGetter(getter: InternalColumnsGetter | null): void {
    this._internalColumnsGetter = getter || undefined
    this._updateColumns.next(undefined)
  }

  public setSelectionType(selectionType: SelectionType | undefined): void {
    const changed = this._selectionType !== selectionType
    this._selectionType = selectionType
    if (changed) {
      this._updateColumns.next(undefined)
    }
  }

  public getSelectionType(): SelectionType | undefined {
    return this._selectionType
  }

  public setRowActionItem(
    rowActionItem: DatatableRowActionItemDirective | undefined,
  ): void {
    const changed = this._rowActionItem !== rowActionItem
    this._rowActionItem = rowActionItem
    if (changed) {
      this._updateColumns.next(undefined)
    }
  }

  public setActionItemColumnPosition(
    actionItemColumnPosition: ActionItemColumnPosition | undefined,
  ) {
    const changed = this._actionItemColumnPosition !== actionItemColumnPosition
    this._actionItemColumnPosition = actionItemColumnPosition
    if (changed) {
      this._updateColumns.next(undefined)
    }
  }

  public setActionMenuCellTpl(
    actionMenuCellTpl: TemplateRef<DataTableColumnDirective<any>> | undefined,
  ): void {
    const changed = this._actionMenuCellTpl !== actionMenuCellTpl
    this._actionMenuCellTpl = actionMenuCellTpl
    if (changed) {
      this._updateColumns.next(undefined)
    }
  }

  public setBlankHeaderTpl(
    blankHeaderTpl: TemplateRef<DataTableColumnHeaderDirective> | undefined,
  ): void {
    const changed = this._blankHeaderTpl !== blankHeaderTpl
    this._blankHeaderTpl = blankHeaderTpl
    if (changed) {
      this._updateColumns.next(undefined)
    }
  }

  public setTreeToggleTpl(
    treeToggleTpl: TemplateRef<DataTableColumnCellTreeToggle> | undefined,
  ): void {
    const changed = this._treeToggleTpl !== treeToggleTpl
    this._treeToggleTpl = treeToggleTpl
    if (changed) {
      this._updateColumns.next(undefined)
    }
  }

  public setHeaderTpl(
    headerTpl: TemplateRef<DataTableColumnHeaderDirective> | undefined,
  ): void {
    const changed = this._headerTpl !== headerTpl
    this._headerTpl = headerTpl
    if (changed) {
      this._updateColumns.next(undefined)
    }
  }

  public setCellTypeSelectorTpl(
    cellTypeSelectorTpl: TemplateRef<DataTableColumnDirective<any>> | undefined,
  ): void {
    const changed = this._cellTypeSelectorTpl !== cellTypeSelectorTpl
    this._cellTypeSelectorTpl = cellTypeSelectorTpl
    if (changed) {
      this._updateColumns.next(undefined)
    }
  }

  private _mergeColumns(
    inputColumns: TheSeamDatatableColumn[],
    templateColumns: DatatableColumnComponent[],
  ): TheSeamDatatableColumn[] {
    const cols: TheSeamDatatableColumn[] = []

    // Add the first column checkbox if 'checkbox' selection is enabled.
    if (this._shouldAddCheckboxColumn()) {
      cols.push(createCheckboxColumn())
    }

    // Column needs to be provided in the inputColumns, so iterate the
    // inputColumns.
    for (const inpCol of inputColumns) {
      const prop = getColumnProp(inpCol)
      if (!notNullOrUndefined(prop)) {
        throw Error(`Column may have 'prop' or 'name' defined.`)
      }

      const internalCol = this._getInternalColumn(prop)

      const inpColDif = this._getColDif(inpCol, ColumnsTypes.Input)
      if (notNullOrUndefined(inpColDif)) {
        this._updateColDif(inpColDif, internalCol, inpCol)
      }

      const tplCol = this._getTemplateColumnByProp(prop, templateColumns)
      if (tplCol !== undefined) {
        const tplColDif = this._getColDif(tplCol, ColumnsTypes.Template)
        if (notNullOrUndefined(tplColDif)) {
          this._updateColDif(tplColDif, internalCol, tplCol)
        }
      }

      // Preserve or create filter for this column
      const existingFilter = this._getExistingFilter(internalCol, inpCol)

      const _col: TheSeamDatatableColumn = {
        ...(internalCol || {}),
        ...inpCol,
        // TODO: Rethink this, because I don't know if this is correct.
        ...((tplCol as any) || {}),
      }
      // Store filter directly on column object
      ;(_col as any).$$filter =
        existingFilter ||
        this._getPreviousFilter(prop, _col) ||
        this._createColumnFilter(inpCol)

      if (this._shouldAddTreeToggleColumn(_col)) {
        _col.treeToggleTemplate = this._treeToggleTpl
      }

      if (this._shouldAddHeaderTemplate(_col)) {
        _col.headerTemplate = this._headerTpl as any // TODO: Fix type
      }

      if (this._shouldAddCellTypeSelectorTpl(_col)) {
        _col.cellTemplate = this._cellTypeSelectorTpl as any // TODO: Fix type
      }

      cols.push(_col)
    }

    if (this._shouldAddRowActionColumn()) {
      const actionMenuColumn = createActionMenuColumn(
        this._actionMenuCellTpl,
        this._blankHeaderTpl,
        this._rowActionColumnIsFrozenLeft(),
        this._rowActionColumnIsFrozenRight(),
      )

      if (this._rowActionColumnIsStaticLeft()) {
        cols.unshift(actionMenuColumn)
      } else {
        cols.push(actionMenuColumn)
      }
    }

    // ngx-datatable tracks columns by `$$id`, and a new `$$id` destroys and
    // rebuilds the column's header cell and every body cell. Every merge
    // builds new column objects, and `setColumnDefaults` gives a random
    // `$$id` to any column without one, so it is set here from the prop to
    // keep it the same across merges.
    for (const col of cols) {
      col.$$id = columnId(col)
    }

    // Make sure the default for any missing props are set.
    // TODO: Determine if this should be done earlier, because I don't like
    // how this is done after dif checks.
    setColumnDefaults(cols)

    this._previousColumns = new Map(cols.map((c) => [getColumnProp(c)!, c]))

    return cols
  }

  /**
   * The previous merge's filter for the column, if its filter would be built
   * the same way.
   *
   * A new filter object makes the merged column differ from the last one, so
   * the columns are emitted again even though nothing changed. Each emission
   * gives ngx-datatable new column objects, which loses the widths it
   * calculated.
   */
  private _getPreviousFilter(
    prop: TableColumnProp,
    column: TheSeamDatatableColumn,
  ): ColumnsDataFilter | undefined {
    const previous = this._previousColumns.get(prop)
    const filter = (previous as any)?.$$filter as ColumnsDataFilter | undefined
    if (!previous || !filter) {
      return undefined
    }

    const sameDefinition =
      previous.filterable === column.filterable &&
      previous.filterOptions === column.filterOptions &&
      previous.cellType === column.cellType

    return sameDefinition ? filter : undefined
  }

  private _getInternalColumns(): TableColumn[] | undefined {
    if (this._internalColumnsGetter === undefined) {
      return undefined
    }

    return this._internalColumnsGetter()
  }

  private _getInternalColumn(prop: TableColumnProp): TableColumn | undefined {
    const internalCols = this._getInternalColumns()

    if (internalCols === undefined) {
      return undefined
    }

    return internalCols.find((c) => getColumnProp(c) === prop)
  }

  private _findColumnByProp<
    T extends TheSeamDatatableColumn | DatatableColumnComponent,
  >(prop: TableColumnProp, columns: T[]): T | undefined {
    return columns.find((c) => getColumnProp(c) === prop)
  }

  private _getTemplateColumnByProp<
    T extends TheSeamDatatableColumn | DatatableColumnComponent,
  >(prop: TableColumnProp, columns: T[]): T | undefined {
    const tplCol = this._findColumnByProp<T>(prop, columns)
    if (tplCol === undefined) {
      return undefined
    }
    const _tplCol: any = {}
    for (const key in tplCol) {
      if (
        Object.prototype.hasOwnProperty.call(tplCol, key) &&
        isColumnBoundToProp(tplCol as DatatableColumnComponent, key)
      ) {
        _tplCol[key] = tplCol[key as keyof T]
      }
    }
    return _tplCol
  }

  private _getDifMapForColumnsType(
    columnsType: ColumnsTypes,
  ): Map<TableColumnProp, KeyValueDiffer<any, any>> {
    switch (columnsType) {
      case ColumnsTypes.Input:
        return this._inpColDiffersMap
      case ColumnsTypes.Template:
        return this._tplColDiffersMap
      case ColumnsTypes.Result:
        return this._resultColDiffersMap
    }
  }

  private _getColumnDiffer(
    prop: TableColumnProp,
    colsType: ColumnsTypes,
  ): KeyValueDiffer<string, any> {
    const difMap = this._getDifMapForColumnsType(colsType)
    if (difMap === null) {
      throw Error(`Invalid columns type.`)
    }

    if (!difMap.has(prop)) {
      difMap.set(prop, this._differs.find({}).create())
    }

    const differ = difMap.get(prop)
    if (differ === undefined) {
      throw Error(`Differ not found. New differ should have been created.`)
    }

    return differ
  }

  private _getColDif(
    col: TheSeamDatatableColumn | DatatableColumnComponent,
    colsType: ColumnsTypes,
  ): KeyValueChanges<string, any> | null {
    const prop = getColumnProp(col)
    if (prop === undefined) {
      throw Error(`Column prop not found.`)
    }

    return this._getColumnDiffer(prop, colsType).diff(col)
  }

  private _updateColDif(
    colDif: KeyValueChanges<string, any>,
    internalColumn: TableColumn | undefined,
    col: TheSeamDatatableColumn | DatatableColumnComponent,
  ): void {
    colDif.forEachRemovedItem((r) => {
      if (
        internalColumn &&
        Object.prototype.hasOwnProperty.call(internalColumn, r.key)
      ) {
        const k = r.key as keyof TableColumn
        delete internalColumn[k]
      }
    })
    colDif.forEachAddedItem((r) => ((col as any)[r.key] = r.currentValue))
    colDif.forEachChangedItem((r) => ((col as any)[r.key] = r.currentValue))
  }

  private _hasAddedOrRemovedColumns(
    columns: TheSeamDatatableColumn[],
  ): boolean {
    if (!this._colPropsDiffer) {
      this._colPropsDiffer = this._differs.find([]).create()
    }

    const props = columns.map((c) => getColumnProp(c))
    return this._colPropsDiffer.diff(props) !== null
  }

  private _hasColumnsChanged(columns: TheSeamDatatableColumn[]): boolean {
    let colChanged = false
    for (const col of columns) {
      const resultDif = this._getColDif(col, ColumnsTypes.Result)
      if (resultDif) {
        // NOTE: Can't return early, because the differs need to be updated.
        colChanged = true
      }
    }
    return colChanged
  }

  private _shouldAddCheckboxColumn(): boolean {
    return this._selectionType === SelectionType.checkbox
  }

  private _shouldAddRowActionColumn(): boolean {
    return this._rowActionItem !== undefined
  }

  private _rowActionColumnIsFrozenLeft(): boolean {
    return this._actionItemColumnPosition === 'frozenLeft'
  }

  private _rowActionColumnIsFrozenRight(): boolean {
    return this._actionItemColumnPosition === 'frozenRight'
  }

  private _rowActionColumnIsStaticLeft(): boolean {
    return this._actionItemColumnPosition === 'staticLeft'
  }

  private _rowActionColumnIsStaticRight(): boolean {
    return this._actionItemColumnPosition === 'staticRight'
  }

  private _shouldAddTreeToggleColumn(column: TheSeamDatatableColumn): boolean {
    return (
      column.isTreeColumn !== undefined &&
      column.isTreeColumn &&
      (!hasProperty(column, 'treeToggleTemplate') ||
        !notNullOrUndefined(column.treeToggleTemplate))
    )
  }

  private _shouldAddHeaderTemplate(column: TheSeamDatatableColumn): boolean {
    return !hasProperty(column, 'headerTemplate')
  }

  private _shouldAddCellTypeSelectorTpl(
    column: TheSeamDatatableColumn,
  ): boolean {
    return hasProperty(column, 'cellType')
  }

  private _getExistingFilter(
    internalCol: TableColumn | undefined,
    inputCol: TheSeamDatatableColumn,
  ): ColumnsDataFilter | undefined {
    // Check if internal column has existing filter (from NgxDatatable)
    if (internalCol && (internalCol as any).$$filter) {
      return (internalCol as any).$$filter
    }

    // Check if input column has existing filter (from previous merge)
    if ((inputCol as any).$$filter) {
      return (inputCol as any).$$filter
    }

    return undefined
  }

  private _createColumnFilter(
    column: TheSeamDatatableColumn,
  ): ColumnsDataFilter | undefined {
    if (!column.filterable) {
      return undefined
    }

    return (
      this._columnsFilters.createColumnDataFilter(column, null) || undefined
    )
  }
}
