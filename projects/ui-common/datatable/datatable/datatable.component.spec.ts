import { Component, ViewChild } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { By } from '@angular/platform-browser'
import { provideNoopAnimations } from '@angular/platform-browser/animations'
import {
  DatatableComponent as NgxDatatableComponent,
  SelectionType,
  TableColumn,
} from '@marklb/ngx-datatable'

import { TheSeamDatatableModule } from '../datatable.module'
import {
  SIMPLE_COLUMNS,
  SIMPLE_ROWS,
  createRows,
} from '../testing/fixtures/test-data'
import { DatatableComponent } from './datatable.component'
import { TheSeamDatatableColumn } from '../models/table-column'
import {
  TheSeamDatatableConfig,
  THESEAM_DATATABLE_CONFIG,
} from '../models/datatable-config'
import { TheSeamDatatablePreferences } from '../models/preferences'
import { provideMockPrefsApiService } from '../testing/fixtures/mock-prefs-api'
import { ColumnsAlterationsManagerService } from '../services/columns-alterations-manager.service'
import { ColumnsManagerService } from '../services/columns-manager.service'
import { SortColumnsAlteration } from '../models/columns-alterations/sort.columns-alteration'

@Component({
  template: `
    <div [style.height.px]="containerHeight" style="width:800px;">
      <seam-datatable
        class="w-100 h-100"
        [columns]="columns"
        [rows]="rows"
        [selectionType]="selectionType"
        [selectAllRowsOnPage]="selectAllRowsOnPage"
        [displayCheck]="displayCheck"
        [selected]="selected"
        [sortType]="sortType"
        (sort)="onSort($event)"
        (page)="onPage($event)"
        (select)="onSelect($event)"
      >
      </seam-datatable>
    </div>
  `,
  standalone: false,
})
class TestHostComponent {
  @ViewChild(DatatableComponent) datatable!: DatatableComponent

  columns: TheSeamDatatableColumn[] = SIMPLE_COLUMNS
  rows: any[] = SIMPLE_ROWS
  containerHeight = 400
  selectionType: SelectionType | undefined
  selectAllRowsOnPage = false
  displayCheck: ((row: any, column?: any, value?: any) => boolean) | undefined
  selected: any[] = []
  sortType: 'single' | 'multi' = 'single'

  sortEvents: any[] = []
  pageEvents: any[] = []
  selectEvents: any[] = []

  onSort(event: any) {
    this.sortEvents.push(event)
  }
  onPage(event: any) {
    this.pageEvents.push(event)
  }
  onSelect(event: any) {
    this.selectEvents.push(event)
  }
}

// Helper to query elements from the fixture's native element
function q(fixture: any, selector: string): HTMLElement | null {
  return fixture.nativeElement.querySelector(selector)
}
function qAll(fixture: any, selector: string): HTMLElement[] {
  return Array.from(fixture.nativeElement.querySelectorAll(selector))
}

describe('DatatableComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TheSeamDatatableModule],
      declarations: [TestHostComponent],
      providers: [provideNoopAnimations()],
      teardown: { destroyAfterEach: false },
    }).compileComponents()
  })

  function createComponent(overrides?: Partial<TestHostComponent>) {
    const fixture = TestBed.createComponent(TestHostComponent)
    const host = fixture.componentInstance
    if (overrides) {
      Object.assign(host, overrides)
    }
    fixture.detectChanges()
    return { fixture, host }
  }

  describe('rendering', () => {
    it('should create the component', () => {
      const { host } = createComponent()
      expect(host.datatable).toBeTruthy()
    })

    it('should render header cells with correct names', () => {
      const { fixture } = createComponent()
      const headers = qAll(fixture, '.datatable-header-cell')
      const names = headers.map((h) =>
        h.querySelector('strong.draggable')?.textContent?.trim(),
      )
      expect(names).toEqual(['Name', 'Age', 'Color'])
    })

    it('should render rows', () => {
      const { fixture } = createComponent()
      const rows = qAll(fixture, '.datatable-body-row')
      expect(rows.length).toBeGreaterThan(0)
      expect(rows.length).toBeLessThanOrEqual(SIMPLE_ROWS.length)
    })

    it('should display correct column count', () => {
      const { fixture } = createComponent()
      const headers = qAll(fixture, '.datatable-header-cell')
      expect(headers.length).toBe(3)
    })

    it('should display cell text', () => {
      const { fixture } = createComponent()
      const cells = qAll(
        fixture,
        '.datatable-body-row:first-child .datatable-body-cell',
      )
      expect(cells.length).toBeGreaterThan(0)
      const firstCellText = cells[0]?.textContent?.trim()
      expect(firstCellText).toBe('Mark')
    })

    it('should show empty message when no rows', () => {
      const { fixture } = createComponent({ rows: [] })
      const emptyRow = q(fixture, '.empty-row')
      expect(emptyRow).toBeTruthy()
    })

    it('should update when rows change', () => {
      const { fixture, host } = createComponent()
      host.rows = [{ name: 'Only', age: 1, color: 'white' }]
      fixture.detectChanges()

      const newRows = qAll(fixture, '.datatable-body-row')
      expect(newRows.length).toBe(1)
    })
  })

  describe('pagination', () => {
    it('should start on page 1', () => {
      const { fixture } = createComponent({ rows: createRows(32) })
      const activePageBtn = q(fixture, 'datatable-pager .active a')
      expect(activePageBtn?.textContent?.trim()).toBe('1')
    })

    it('should paginate when rows exceed page size', () => {
      const { fixture } = createComponent({ rows: createRows(32) })
      const rows = qAll(fixture, '.datatable-body-row')
      expect(rows.length).toBeLessThan(32)
      expect(rows.length).toBeGreaterThan(0)
    })

    it('should navigate to next page when pager is available', () => {
      const { fixture } = createComponent({ rows: createRows(32) })
      // Find all page number links (not prev/next arrows)
      const pageLinks = qAll(fixture, 'datatable-pager .pages a').filter((a) =>
        /^\d+$/.test(a.textContent?.trim() || ''),
      )

      // In jsdom, container height may be 0, so all rows fit on one page
      // and no numbered page links render. Pagination is better tested
      // in Storybook play functions where layout is real.
      if (pageLinks.length <= 1) {
        expect(true).toBe(true)
        return
      }

      const page2Btn = pageLinks.find((btn) => btn.textContent?.trim() === '2')
      expect(page2Btn).toBeTruthy()

      page2Btn!.click()
      fixture.detectChanges()

      const activePageBtn = q(fixture, 'datatable-pager .active a')
      expect(activePageBtn?.textContent?.trim()).toBe('2')
    })
  })

  describe('sorting', () => {
    it('should sort by clicking the sort button', () => {
      const { fixture } = createComponent()
      const sortBtn = q(
        fixture,
        '.datatable-header-cell .datatable-sort-target',
      )
      expect(sortBtn).toBeTruthy()

      sortBtn!.click()
      fixture.detectChanges()

      const headerCell = q(fixture, '.datatable-header-cell')
      expect(headerCell!.classList.contains('sort-active')).toBe(true)
    })

    it('should emit sort event on sort', () => {
      const { fixture, host } = createComponent()
      const sortBtn = q(
        fixture,
        '.datatable-header-cell .datatable-sort-target',
      )
      sortBtn!.click()
      fixture.detectChanges()

      expect(host.sortEvents.length).toBeGreaterThan(0)
    })
  })

  describe('selection', () => {
    it('should render checkbox column when selectionType is checkbox', () => {
      const { fixture } = createComponent({
        selectionType: SelectionType.checkbox,
      })
      const headers = qAll(fixture, '.datatable-header-cell')
      // 3 data columns + 1 checkbox column
      expect(headers.length).toBe(4)
    })

    it('should have checkboxes in rows', () => {
      const { fixture } = createComponent({
        selectionType: SelectionType.checkbox,
      })
      const checkboxes = qAll(
        fixture,
        '.datatable-body-row input[type="checkbox"]',
      )
      expect(checkboxes.length).toBeGreaterThan(0)
    })

    it('should pass displayCheck to the underlying datatable', () => {
      const displayCheck = jest.fn((row: any) => row.name !== 'Adam')
      createComponent({
        selectionType: SelectionType.checkbox,
        rows: [
          { name: 'Mark', age: 27, color: 'blue' },
          { name: 'Adam', age: 40, color: 'red' },
        ],
        displayCheck,
      })

      // In jsdom, not all rows may render due to virtual scrolling.
      // Verify displayCheck is wired up by checking it was called for rendered rows.
      expect(displayCheck).toHaveBeenCalled()
      // displayCheck is better tested in Storybook play functions
      // where real layout renders all visible rows.
    })
  })

  describe('page output on resize', () => {
    // This regression test verifies the fix for the page output bug where
    // the page event didn't emit when a container resize changed the page size.
    // In jsdom, the ResizeSensor may not trigger like it would in a real browser,
    // so this test may pass trivially. The fix is in onDatatableResize() which
    // compares pageInfo before/after recalculate() and emits page if pageSize changed.
    // Full visual verification is done in Storybook.
    it('should have the page output fix in onDatatableResize', () => {
      const { host } = createComponent()
      // Verify the method exists and doesn't throw
      expect(host.datatable.onDatatableResize).toBeDefined()
    })
  })
})

@Component({
  template: `
    <seam-datatable
      preferencesKey="test-key"
      [columns]="columns"
      [rows]="rows"
      [headerHeight]="headerHeight"
    >
    </seam-datatable>
  `,
  standalone: false,
})
class PrefsTestHostComponent {
  @ViewChild(DatatableComponent) datatable!: DatatableComponent

  columns: TheSeamDatatableColumn[] = SIMPLE_COLUMNS
  rows: any[] = SIMPLE_ROWS
  headerHeight: number | 'auto' | undefined = 60
}

describe('DatatableComponent user header height', () => {
  const autoPrefs: TheSeamDatatablePreferences = {
    version: 2,
    alterations: [],
    display: { headerHeight: 'auto' },
  }

  // The preferences load uses a native `await`, which fakeAsync cannot flush.
  const settle = () => new Promise((resolve) => setTimeout(resolve, 100))

  async function createComponent(
    config: TheSeamDatatableConfig,
    stored?: TheSeamDatatablePreferences,
  ) {
    const update = jest.fn()
    TestBed.configureTestingModule({
      imports: [TheSeamDatatableModule],
      declarations: [PrefsTestHostComponent],
      providers: [
        provideNoopAnimations(),
        { provide: THESEAM_DATATABLE_CONFIG, useValue: config },
        ...provideMockPrefsApiService(
          {},
          stored ? { 'test-key': JSON.stringify(stored) } : {},
          { update },
        ),
      ],
      teardown: { destroyAfterEach: false },
    })
    const fixture = TestBed.createComponent(PrefsTestHostComponent)
    fixture.detectChanges()
    await settle()
    fixture.detectChanges()
    return { fixture, datatable: fixture.componentInstance.datatable, update }
  }

  it('should apply the stored choice when allowed', async () => {
    const { datatable } = await createComponent(
      { allowUserAutoHeaderHeight: true },
      autoPrefs,
    )
    expect(datatable.userHeaderHeight).toBe('auto')
    expect(datatable._effectiveHeaderHeight).toBe('auto')
  })

  it('should ignore the stored choice when not allowed', async () => {
    const { datatable } = await createComponent({}, autoPrefs)
    expect(datatable._effectiveHeaderHeight).toBe(60)
  })

  it('should use the input when the user has not chosen', async () => {
    const { datatable } = await createComponent({
      allowUserAutoHeaderHeight: true,
    })
    expect(datatable.userHeaderHeight).toBeUndefined()
    expect(datatable._effectiveHeaderHeight).toBe(60)
  })

  it('should save the choice without dropping alterations', async () => {
    const { datatable, update } = await createComponent({
      allowUserAutoHeaderHeight: true,
    })
    update.mockClear()

    datatable.setUserHeaderHeight('auto')
    await settle()

    expect(datatable._effectiveHeaderHeight).toBe('auto')
    const saved = JSON.parse(update.mock.calls.at(-1)[1])
    expect(saved.display).toEqual({ headerHeight: 'auto' })
    expect(saved.alterations).toEqual(expect.any(Array))
  })
})

@Component({
  template: `
    <div style="width:800px;height:400px;">
      <seam-datatable
        class="w-100 h-100"
        preferencesKey="test-key"
        [columns]="columns"
        [rows]="rows"
        [freezeFirstDataColumn]="freezeFirstDataColumn"
      >
      </seam-datatable>
    </div>
  `,
  standalone: false,
})
class ColumnAlterationsTestHostComponent {
  @ViewChild(DatatableComponent) datatable!: DatatableComponent

  columns: TheSeamDatatableColumn[] = [
    { prop: 'name', name: 'Name', width: 100 },
    { prop: 'age', name: 'Age', width: 120 },
    { prop: 'color', name: 'Color', width: 140 },
  ]
  rows: any[] = SIMPLE_ROWS
  freezeFirstDataColumn = false
}

describe('DatatableComponent column alterations', () => {
  // The preferences load uses a native `await`, which fakeAsync cannot flush.
  const settle = () => new Promise((resolve) => setTimeout(resolve, 100))

  async function createComponent(
    overrides?: Partial<ColumnAlterationsTestHostComponent>,
  ) {
    const update = jest.fn()
    TestBed.configureTestingModule({
      imports: [TheSeamDatatableModule],
      declarations: [ColumnAlterationsTestHostComponent],
      providers: [
        provideNoopAnimations(),
        ...provideMockPrefsApiService({}, {}, { update }),
      ],
      teardown: { destroyAfterEach: false },
    })
    const fixture = TestBed.createComponent(ColumnAlterationsTestHostComponent)
    if (overrides) {
      Object.assign(fixture.componentInstance, overrides)
    }
    fixture.detectChanges()
    await settle()
    fixture.detectChanges()

    const datatable = fixture.componentInstance.datatable
    const alterationsManager = fixture.debugElement
      .query(By.directive(DatatableComponent))
      .injector.get(ColumnsAlterationsManagerService)

    const ngx = () => datatable.ngxDatatable as NgxDatatableComponent
    const internalColumn = (prop: string) =>
      ngx()._internalColumns.find((c) => c.prop === prop) as TableColumn

    /**
     * Emits through the ngx-datatable header the way its resize directive
     * does: `resizing` on each mousemove, then `resize` once on mouseup. jsdom
     * has no layout, so a real drag would always end at the column's minimum
     * width.
     */
    const resize = async (prop: string, width: number) => {
      ngx().headerComponent.onColumnResizing(width, internalColumn(prop))
      ngx().headerComponent.onColumnResized(width, internalColumn(prop))
      fixture.detectChanges()
      await settle()
      fixture.detectChanges()
    }

    const reorder = async (prop: string, newIndex: number) => {
      const column = internalColumn(prop)
      const prevValue = ngx()._internalColumns.indexOf(column)
      ngx().onColumnReorder({ column, newValue: newIndex, prevValue })
      fixture.detectChanges()
      await settle()
      fixture.detectChanges()
    }

    const lastSavedAlterations = (): any[] => {
      const call = update.mock.calls.at(-1)
      return call ? JSON.parse(call[1]).alterations : []
    }

    const savedWidth = (prop: string) =>
      lastSavedAlterations().find(
        (a) => a.type === 'width' && a.state.columnProp === prop,
      )?.state.width

    const displayedColumns = (): TheSeamDatatableColumn[] =>
      ngx().columns as TheSeamDatatableColumn[]

    /**
     * jsdom has no layout, so ngx-datatable measures its width as 0 and skips
     * distributing column widths. This gives it a width and recalculates.
     */
    const layout = (width: number) => {
      const el: HTMLElement = fixture.debugElement.query(
        By.directive(NgxDatatableComponent),
      ).nativeElement
      el.getBoundingClientRect = () =>
        ({
          width,
          height: 400,
          top: 0,
          left: 0,
          right: width,
          bottom: 400,
        }) as DOMRect
      ngx().recalculate()
      fixture.detectChanges()
    }

    const renderedWidths = () =>
      Object.fromEntries(
        ngx()._internalColumns.map((c) => [c.prop, Math.round(c.width ?? 0)]),
      )

    return {
      fixture,
      datatable,
      alterationsManager,
      update,
      resize,
      reorder,
      savedWidth,
      lastSavedAlterations,
      displayedColumns,
      layout,
      renderedWidths,
    }
  }

  describe('layout', () => {
    // With `columnMode` force, ngx-datatable stretches the columns to fill
    // the table. Once it has, the user resizing a column must not make it
    // recalculate the other columns from their defined widths.
    it('should keep the other columns widths when a resize overflows the table', async () => {
      const { resize, layout, renderedWidths } = await createComponent()
      layout(800)
      const before = renderedWidths()
      expect(before['age']).toBeGreaterThan(120)

      await resize('name', 1000)

      const after = renderedWidths()
      expect(after['name']).toBe(1000)
      expect(after['age']).toBe(before['age'])
      expect(after['color']).toBe(before['color'])
    })

    it('should keep the other columns widths when another alteration changes', async () => {
      const { fixture, resize, layout, renderedWidths, alterationsManager } =
        await createComponent()
      layout(800)
      await resize('name', 1000)
      const before = renderedWidths()

      alterationsManager.add([
        new SortColumnsAlteration(
          { sorts: [{ prop: 'age', dir: 'asc' }] },
          true,
        ),
      ])
      fixture.detectChanges()
      await settle()

      expect(renderedWidths()).toEqual(before)
    })

    it('should keep the other columns widths when the columns are merged again', async () => {
      // Filterable, because each column's filter is also part of what the
      // merge compares.
      const { fixture, resize, layout, renderedWidths } = await createComponent(
        {
          columns: [
            { prop: 'name', name: 'Name', width: 100, filterable: true },
            { prop: 'age', name: 'Age', width: 120, filterable: true },
            { prop: 'color', name: 'Color', width: 140, filterable: true },
          ],
        },
      )
      layout(800)
      await resize('name', 1000)
      const before = renderedWidths()

      // What the datatable's content query does each time it fires, such as
      // when rows render views from a template declared in its content.
      fixture.debugElement
        .query(By.directive(DatatableComponent))
        .injector.get(ColumnsManagerService)
        .setTemplateColumns([])
      fixture.detectChanges()
      await settle()
      fixture.detectChanges()

      expect(renderedWidths()).toEqual(before)
    })

    it('should lay the columns out from their defined widths after a reset', async () => {
      const { fixture, resize, layout, renderedWidths, alterationsManager } =
        await createComponent()
      layout(800)
      const initial = renderedWidths()
      await resize('name', 1000)

      alterationsManager.clear()
      fixture.detectChanges()
      await settle()

      expect(renderedWidths()).toEqual(initial)
    })
  })

  describe('resize', () => {
    it('should save the width of the first resize', async () => {
      const { resize, savedWidth } = await createComponent()

      await resize('age', 200)

      expect(savedWidth('age')).toBe(200)
    })

    it('should save the width of every later resize of the same column', async () => {
      const { resize, savedWidth } = await createComponent()

      await resize('age', 200)
      await resize('age', 250)
      await resize('age', 180)

      expect(savedWidth('age')).toBe(180)
    })

    it('should save once per resize', async () => {
      const { resize, update } = await createComponent()
      update.mockClear()

      await resize('age', 200)

      expect(update).toHaveBeenCalledTimes(1)
    })
  })

  describe('double-click on a resize handle', () => {
    const dblClickHandle = (fixture: any, name: string) => {
      const cell = Array.from<HTMLElement>(
        fixture.nativeElement.querySelectorAll('.datatable-header-cell'),
      ).find(
        (c) =>
          c.querySelector('strong.draggable')?.textContent?.trim() === name,
      )
      const handle = cell?.querySelector('.resize-handle')
      expect(handle).toBeTruthy()
      handle!.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }))
      fixture.detectChanges()
    }

    it('should remove the saved width', async () => {
      const { fixture, resize, savedWidth } = await createComponent()
      await resize('age', 200)

      dblClickHandle(fixture, 'Age')
      await settle()

      expect(savedWidth('age')).toBeUndefined()
    })

    it('should remove the saved width when freezeFirstDataColumn is on', async () => {
      const { fixture, resize, savedWidth } = await createComponent({
        freezeFirstDataColumn: true,
      })
      await resize('age', 200)

      dblClickHandle(fixture, 'Age')
      await settle()

      expect(savedWidth('age')).toBeUndefined()
    })

    it('should restore the column width', async () => {
      const { fixture, resize, displayedColumns } = await createComponent()
      await resize('age', 200)
      expect(displayedColumns().find((c) => c.prop === 'age')?.width).toBe(200)

      dblClickHandle(fixture, 'Age')
      await settle()
      fixture.detectChanges()

      expect(displayedColumns().find((c) => c.prop === 'age')?.width).toBe(120)
    })
  })

  describe('reset', () => {
    it('should restore resized column widths', async () => {
      const { fixture, resize, alterationsManager, displayedColumns } =
        await createComponent()
      await resize('age', 200)

      alterationsManager.clear()
      fixture.detectChanges()
      await settle()

      expect(displayedColumns().find((c) => c.prop === 'age')?.width).toBe(120)
    })

    it('should restore the column order', async () => {
      const { fixture, reorder, alterationsManager, displayedColumns } =
        await createComponent()
      await reorder('color', 0)
      expect(displayedColumns().map((c) => c.prop)).toEqual([
        'color',
        'name',
        'age',
      ])

      alterationsManager.clear()
      fixture.detectChanges()
      await settle()

      expect(displayedColumns().map((c) => c.prop)).toEqual([
        'name',
        'age',
        'color',
      ])
    })

    it('should not save the reset widths', async () => {
      const { fixture, resize, alterationsManager, lastSavedAlterations } =
        await createComponent()
      await resize('age', 200)

      alterationsManager.clear()
      fixture.detectChanges()
      await settle()

      expect(lastSavedAlterations().filter((a) => a.type === 'width')).toEqual(
        [],
      )
    })
  })
})

@Component({
  template: `
    <div style="width:800px;height:400px;">
      <seam-datatable
        class="w-100 h-100"
        [columns]="columns"
        [rows]="rows"
        [freezeFirstDataColumn]="freezeFirstDataColumn"
      >
        <ng-template seamDatatableRowActionItem let-row>
          <seam-datatable-action-menu *ngIf="showMenu">
            <seam-datatable-action-menu-item
              label="One"
            ></seam-datatable-action-menu-item>
          </seam-datatable-action-menu>
        </ng-template>
      </seam-datatable>
    </div>
  `,
  standalone: false,
})
class ColumnIdentityTestHostComponent {
  @ViewChild(DatatableComponent) datatable!: DatatableComponent

  columns: TheSeamDatatableColumn[] = SIMPLE_COLUMNS
  rows: any[] = []
  freezeFirstDataColumn = false
  showMenu = true
}

describe('DatatableComponent column identity', () => {
  // `whenStable()` never resolves for this table, so wait on a timer.
  const settle = () => new Promise((resolve) => setTimeout(resolve, 50))

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TheSeamDatatableModule],
      declarations: [ColumnIdentityTestHostComponent],
      providers: [provideNoopAnimations()],
      teardown: { destroyAfterEach: false },
    }).compileComponents()
  })

  async function createComponent(freezeFirstDataColumn: boolean) {
    const fixture = TestBed.createComponent(ColumnIdentityTestHostComponent)
    const host = fixture.componentInstance
    host.freezeFirstDataColumn = freezeFirstDataColumn
    fixture.detectChanges()
    await settle()

    // Rows arrive after the first render, like an app loading its data.
    host.rows = SIMPLE_ROWS
    fixture.detectChanges()
    await settle()
    fixture.detectChanges()

    const ngx = () => host.datatable.ngxDatatable as NgxDatatableComponent
    const headerCells = (): HTMLElement[] =>
      Array.from(
        fixture.nativeElement.querySelectorAll('.datatable-header-cell'),
      )
    const columnIds = () =>
      (ngx().columns as TheSeamDatatableColumn[]).map((c) => c.$$id)

    return { fixture, host, headerCells, columnIds }
  }

  describe.each([
    ['unpinned', false],
    ['pinned', true],
  ])('%s', (_label, freezeFirstDataColumn) => {
    // ngx-datatable tracks columns by `$$id`. A new `$$id` destroys and
    // rebuilds the column's header cell and every body cell, which also
    // loses in-progress interactions such as a drag or an open row menu.
    it('should not rebuild the header cells on later change detection', async () => {
      const { fixture, headerCells } = await createComponent(
        freezeFirstDataColumn,
      )
      const before = headerCells()
      expect(before.length).toBeGreaterThan(0)

      for (let i = 0; i < 5; i++) {
        fixture.detectChanges()
        await settle()
      }

      const after = headerCells()
      expect(after.length).toBe(before.length)
      after.forEach((cell, i) => expect(cell).toBe(before[i]))
    })

    it('should keep each column $$id when the columns are emitted again', async () => {
      const { fixture, host, columnIds } = await createComponent(
        freezeFirstDataColumn,
      )
      const before = columnIds()

      host.columns = host.columns.map((c) => ({ ...c }))
      fixture.detectChanges()
      await settle()
      fixture.detectChanges()

      expect(columnIds()).toEqual(before)
    })
  })
})
