import { Component } from '@angular/core'
import { TestBed } from '@angular/core/testing'

import { DashboardWidgetEmptyDirective } from './dashboard-widget-empty.directive'

@Component({
  template: `<div seamDashboardWidgetEmpty></div>`,
  imports: [DashboardWidgetEmptyDirective],
})
class TestHostComponent {}

describe('DashboardWidgetEmptyDirective', () => {
  it('does nothing without ResizeObserver, such as in tests that use jsdom', () => {
    expect(typeof ResizeObserver).toBe('undefined')
    const fixture = TestBed.createComponent(TestHostComponent)
    expect(() => {
      fixture.detectChanges()
      fixture.destroy()
    }).not.toThrow()
  })
})
