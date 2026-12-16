import {
  BooleanInput,
  coerceBooleanProperty,
  coerceNumberProperty,
  NumberInput,
} from '@angular/cdk/coercion'
import {
  CdkDrag,
  CdkDragDrop,
  DragDropModule,
  moveItemInArray,
  transferArrayItem,
} from '@angular/cdk/drag-drop'
import {
  AfterViewInit,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  EventEmitter,
  forwardRef,
  inject,
  Input,
  OnDestroy,
  OnInit,
  Output,
  QueryList,
  TemplateRef,
  ViewChild,
  ViewChildren,
  ViewContainerRef,
  ViewEncapsulation,
} from '@angular/core'
import { AsyncPipe, NgFor } from '@angular/common'
import { BehaviorSubject, Observable, Subject } from 'rxjs'
import {
  auditTime,
  debounceTime,
  distinctUntilChanged,
  finalize,
  map,
  shareReplay,
  startWith,
  switchMap,
  take,
  takeUntil,
  tap,
} from 'rxjs/operators'

import { faLock, faUnlock } from '@fortawesome/free-solid-svg-icons'
import { InputBoolean } from '@theseam/ui-common/core'
import {
  TheSeamElementResizedEvent,
  TheSeamElemResizedDirective,
} from '@theseam/ui-common/shared'
import { THESEAM_WIDGET_ACCESSOR } from '@theseam/ui-common/widget'
import { TheSeamIconModule } from '@theseam/ui-common/icon'
import { TheSeamButtonsModule } from '@theseam/ui-common/buttons'

import { TheSeamBaseLayoutRef } from '../../base-layout/base-layout-ref'
import { THESEAM_BASE_LAYOUT_REF } from '../../base-layout/base-layout-tokens'
import { DashboardWidgetContainerComponent } from '../dashboard-widget-container/dashboard-widget-container.component'

import {
  DashboardWidgetsAccessor,
  THESEAM_DASHBOARD_WIDGETS_ACCESSOR,
} from '../dashboard-widgets-tokens'
import {
  IDashboardWidgetsColumnRecord,
  IDashboardWidgetsItem,
  IDashboardWidgetsItemDef,
} from './dashboard-widgets-item'
import { DashboardWidgetsService } from './dashboard-widgets.service'
import { DashboardWidgetTemplateContainerComponent } from '../dashboard-widget-template-container/dashboard-widget-template-container.component'
import { DashboardWidgetEmptyDirective } from './dashboard-widget-empty.directive'
import { DashboardWidgetPortalOutletDirective } from '../dashboard-widgets/dashboard-widget-portal-outlet.directive'

@Component({
  selector: 'seam-dashboard-widgets',
  templateUrl: './dashboard-widgets.component.html',
  styleUrls: ['./dashboard-widgets.component.scss'],
  providers: [
    {
      provide: THESEAM_WIDGET_ACCESSOR,
      useExisting: forwardRef(() => DashboardWidgetsComponent),
    },
    {
      provide: THESEAM_DASHBOARD_WIDGETS_ACCESSOR,
      useExisting: forwardRef(() => DashboardWidgetsComponent),
    },
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  imports: [
    NgFor,
    AsyncPipe,
    DragDropModule,
    TheSeamIconModule,
    TheSeamButtonsModule,
    TheSeamElemResizedDirective,
    DashboardWidgetTemplateContainerComponent,
    DashboardWidgetContainerComponent,
    DashboardWidgetPortalOutletDirective,
    DashboardWidgetEmptyDirective,
  ],
})
export class DashboardWidgetsComponent
  implements OnInit, OnDestroy, AfterViewInit, DashboardWidgetsAccessor
{
  static ngAcceptInputType_gapSize: NumberInput
  static ngAcceptInputType_numColumns: NumberInput
  static ngAcceptInputType_widgetsDraggable: BooleanInput
  static ngAcceptInputType_dragToggleVisible: BooleanInput
  static ngAcceptInputType_widgets:
    | IDashboardWidgetsItemDef[]
    | undefined
    | null

  private readonly _dashboardWidgets = inject(DashboardWidgetsService)
  private readonly _viewContainerRef = inject(ViewContainerRef)
  private readonly _cdr = inject(ChangeDetectorRef)
  private readonly _baseLayoutRef = inject<TheSeamBaseLayoutRef | null>(
    THESEAM_BASE_LAYOUT_REF,
    { optional: true },
  )

  readonly faLock = faLock
  readonly faUnlock = faUnlock

  public readonly _actionWidgetDragToggleName = 'widget-drag-toggle'

  private readonly _ngUnsubscribe = new Subject<void>()

  @Input()
  get gapSize(): number {
    return this._gapSize.value
  }
  set gapSize(val: number) {
    this._gapSize.next(coerceNumberProperty(val))
  }
  private readonly _gapSize = new BehaviorSubject<number>(30)

  @Input() @InputBoolean() widgetsDraggable = false

  @Input()
  get dragToggleVisible(): boolean {
    return this._dragToggleVisible.value
  }
  set dragToggleVisible(val: boolean) {
    this._dragToggleVisible.next(coerceBooleanProperty(val))
  }
  private _dragToggleVisible = new BehaviorSubject<boolean>(true)

  @Input()
  get numColumns(): number {
    return this._dashboardWidgets.numColumns
  }
  set numColumns(val: number) {
    this._dashboardWidgets.numColumns = coerceNumberProperty(val)
  }

  @Input()
  set widgets(value: IDashboardWidgetsItemDef[]) {
    this._dashboardWidgets.widgets = value || []
  }
  get widgets(): IDashboardWidgetsItemDef[] {
    return this._dashboardWidgets.widgets
  }

  public readonly widgetItems$: Observable<IDashboardWidgetsItem[]>
  public readonly widgetColumns$: Observable<IDashboardWidgetsColumnRecord[]>
  public readonly containers$: Observable<DashboardWidgetContainerComponent[]>

  readonly _gapStyleSize$: Observable<number>

  @ViewChildren(DashboardWidgetContainerComponent)
  containers?: QueryList<DashboardWidgetContainerComponent>
  @ViewChildren(CdkDrag) cdkDragDirectives?: QueryList<CdkDrag>

  @ViewChild('toggleBtnTpl', { static: true }) _toggleBtnTpl?: TemplateRef<any>

  private readonly _containers = new BehaviorSubject<
    DashboardWidgetContainerComponent[]
  >([])
  private readonly _layoutChange = new Subject<void>()

  @Output() readonly widgetsChange = new EventEmitter<IDashboardWidgetsItem[]>()

  private readonly _widthChange = new Subject<number>()

  constructor() {
    this._dashboardWidgets.setViewContainerRef(this._viewContainerRef)

    this.containers$ = this._containers.asObservable()

    this._gapStyleSize$ = this._gapSize.pipe(
      auditTime(0),
      map((size) => size / 2),
      shareReplay({ bufferSize: 1, refCount: true }),
    )

    this._widthChange
      .pipe(
        debounceTime(30),
        tap((width) => {
          if (width > 1300) {
            this.numColumns = 3
          } else if (width > 800) {
            this.numColumns = 2
          } else {
            this.numColumns = 1
          }
        }),
        takeUntil(this._ngUnsubscribe),
      )
      .subscribe()

    this.widgetItems$ = this._dashboardWidgets.widgetItems$
    this.widgetColumns$ = this._dashboardWidgets.widgetColumns$
  }

  ngOnInit() {
    // this._dashboardWidgets.setViewContainerRef(this._viewContainerRef)

    this._layoutChange
      .pipe(
        switchMap(() =>
          this.widgetItems$.pipe(
            take(1),
            tap((widgetItems) => this.widgetsChange.emit(widgetItems)),
            // map(widgetItems => this._dashboardWidgets.toSerializeableItems(widgetItems)),
            // tap(v => console.log('serializable', v)),
            switchMap(() => this._dashboardWidgets.savePreferences()),
          ),
        ),
        takeUntil(this._ngUnsubscribe),
      )
      .subscribe()
  }

  ngOnDestroy() {
    this._unregisterToggleAction()
    this._ngUnsubscribe.next(undefined)
    this._ngUnsubscribe.complete()
  }

  ngAfterViewInit() {
    if (this._baseLayoutRef) {
      this._dragToggleVisible
        .pipe(
          distinctUntilChanged(),
          tap((visible) => {
            const isRegistered = this._isActionToggleActionRegistered()
            if (visible && !isRegistered) {
              this._registerToggleAction()
            } else if (!visible && isRegistered) {
              this._unregisterToggleAction()
            }
          }),
          takeUntil(this._ngUnsubscribe),
        )
        .subscribe()
    }

    this.containers?.changes
      .pipe(
        startWith(undefined),
        map(() => this.containers?.toArray() || []),
        takeUntil(this._ngUnsubscribe),
        finalize(() => this._containers.next([])),
      )
      .subscribe((v) => this._containers.next(v))
  }

  private _registerToggleAction() {
    if (this._baseLayoutRef) {
      // This should probably use a component dynamically created from the
      // config and return a ref to it, instead of using a template.
      if (this._toggleBtnTpl) {
        this._baseLayoutRef.registerAction({
          // type: 'button',
          type: 'template',
          name: this._actionWidgetDragToggleName,
          label: 'Toggle Widget Dragging',
          // exec: () => {
          //   console.log('toggle')
          // },
          template: this._toggleBtnTpl,
        })
      }
    }
  }

  private _unregisterToggleAction() {
    if (this._baseLayoutRef) {
      this._baseLayoutRef.unregisterAction(this._actionWidgetDragToggleName)
    }
  }

  private _isActionToggleActionRegistered() {
    if (!this._baseLayoutRef) {
      return false
    }
    return this._baseLayoutRef.isActionRegistered(
      this._actionWidgetDragToggleName,
    )
  }

  drop(event: CdkDragDrop<string[]>) {
    if (event.previousContainer === event.container) {
      moveItemInArray(
        event.container.data,
        event.previousIndex,
        event.currentIndex,
      )
      this._dashboardWidgets
        .updateOrder()
        .subscribe(() => this._layoutChange.next())
    } else {
      transferArrayItem(
        event.previousContainer.data,
        event.container.data,
        event.previousIndex,
        event.currentIndex,
      )
      this._dashboardWidgets
        .updateOrder()
        .subscribe(() => this._layoutChange.next())
    }
  }

  _containerTrackByFn(index: number, item: IDashboardWidgetsItem) {
    return item.widgetId
  }

  _columnsTrackByFn(index: number, record: IDashboardWidgetsColumnRecord) {
    return record.column
  }

  toggleDragging() {
    this.widgetsDraggable = !this.widgetsDraggable
    this._cdr.detectChanges()
  }

  _resized(event: TheSeamElementResizedEvent) {
    this._widthChange.next(event.size.width)
  }
}
