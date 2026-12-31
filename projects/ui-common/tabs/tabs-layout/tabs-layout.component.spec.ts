import {
  ChangeDetectionStrategy,
  Component,
  EnvironmentProviders,
  signal,
} from '@angular/core'
import { ComponentFixture, TestBed } from '@angular/core/testing'

import {
  provideTheSeamTabs,
  TheSeamTabsDirection,
  TheSeamTabsOverflow,
} from '../tabs-config'
import { TheSeamRoutedTabsComponent } from '../routed-tabs/routed-tabs.component'
import { TheSeamTabsLayoutComponent } from './tabs-layout.component'
import { TheSeamTabsPanelDirective } from './tabs-panel.directive'

let contentInstances = 0

@Component({
  selector: 'seam-test-content',
  template: '',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class TestContentComponent {
  readonly id = ++contentInstances
}

@Component({
  imports: [TheSeamRoutedTabsComponent],
  template: `<nav
    seamRoutedTabs
    [direction]="direction()"
    [overflow]="overflow()"
  ></nav>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class TestNavComponent {
  readonly direction = signal<TheSeamTabsDirection | undefined | null>(
    undefined,
  )
  readonly overflow = signal<TheSeamTabsOverflow | undefined | null>(undefined)
}

@Component({
  imports: [
    TheSeamRoutedTabsComponent,
    TheSeamTabsLayoutComponent,
    TheSeamTabsPanelDirective,
    TestContentComponent,
  ],
  template: `
    <seam-tabs-layout [direction]="direction()">
      <nav id="outer" seamRoutedTabs direction="horizontal"></nav>
      <div seamTabsPanel>
        <seam-test-content />
        <nav id="inner" seamRoutedTabs></nav>
      </div>
    </seam-tabs-layout>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class TestLayoutComponent {
  readonly direction = signal<TheSeamTabsDirection | undefined | null>(
    'vertical',
  )
}

function classesOf(fixture: ComponentFixture<unknown>, selector: string) {
  const element = fixture.nativeElement.querySelector(selector) as HTMLElement
  return Array.from(element.classList)
}

describe('TheSeamRoutedTabsComponent direction and overflow', () => {
  function setup(...providers: EnvironmentProviders[]) {
    TestBed.configureTestingModule({ providers })
    const fixture = TestBed.createComponent(TestNavComponent)
    fixture.detectChanges()
    return fixture
  }

  it('is horizontal and scrolls by default', () => {
    const classes = classesOf(setup(), 'nav')
    expect(classes).toEqual(
      expect.arrayContaining([
        'seam-tabs',
        'seam-tabs--horizontal',
        'seam-tabs--scroll',
      ]),
    )
    expect(classes).not.toContain('seam-tabs--in-layout')
  })

  it('uses the configured direction', () => {
    const classes = classesOf(
      setup(provideTheSeamTabs({ direction: 'vertical' })),
      'nav',
    )
    expect(classes).toContain('seam-tabs--vertical')
    expect(classes).not.toContain('seam-tabs--scroll')
    expect(classes).not.toContain('seam-tabs--wrap')
  })

  it('prefers the direction input over the config', () => {
    const fixture = setup(provideTheSeamTabs({ direction: 'vertical' }))
    fixture.componentInstance.direction.set('horizontal')
    fixture.detectChanges()
    expect(classesOf(fixture, 'nav')).toContain('seam-tabs--horizontal')
  })

  it('uses the configured direction when the input is null', () => {
    const fixture = setup(provideTheSeamTabs({ direction: 'vertical' }))
    fixture.componentInstance.direction.set(null)
    fixture.detectChanges()
    expect(classesOf(fixture, 'nav')).toContain('seam-tabs--vertical')
  })

  it('prefers the overflow input over the config', () => {
    const fixture = setup(provideTheSeamTabs({ overflow: 'wrap' }))
    expect(classesOf(fixture, 'nav')).toContain('seam-tabs--wrap')
    fixture.componentInstance.overflow.set('scroll')
    fixture.detectChanges()
    expect(classesOf(fixture, 'nav')).toContain('seam-tabs--scroll')
  })
})

describe('TheSeamTabsLayoutComponent', () => {
  function setup(...providers: EnvironmentProviders[]) {
    TestBed.configureTestingModule({ providers })
    const fixture = TestBed.createComponent(TestLayoutComponent)
    fixture.detectChanges()
    return fixture
  }

  it('gives its direction to its nav, over the input of the nav', () => {
    const fixture = setup()
    expect(classesOf(fixture, 'seam-tabs-layout')).toEqual(
      expect.arrayContaining([
        'seam-tabs-layout',
        'seam-tabs-layout--vertical',
      ]),
    )
    expect(classesOf(fixture, '#outer')).toEqual(
      expect.arrayContaining(['seam-tabs--vertical', 'seam-tabs--in-layout']),
    )
    expect(classesOf(fixture, '[seamTabsPanel]')).toContain('seam-tabs-panel')
  })

  it('uses the configured direction when it has no input', () => {
    const fixture = setup(provideTheSeamTabs({ direction: 'vertical' }))
    fixture.componentInstance.direction.set(undefined)
    fixture.detectChanges()
    expect(classesOf(fixture, 'seam-tabs-layout')).toContain(
      'seam-tabs-layout--vertical',
    )
    expect(classesOf(fixture, '#outer')).toContain('seam-tabs--vertical')
  })

  it('does not affect a nav nested in its panel', () => {
    const classes = classesOf(setup(), '#inner')
    expect(classes).toContain('seam-tabs--horizontal')
    expect(classes).not.toContain('seam-tabs--in-layout')
  })

  it('changes direction without recreating the panel content', () => {
    const fixture = setup()
    const instancesBefore = contentInstances
    const content = fixture.nativeElement.querySelector('seam-test-content')

    fixture.componentInstance.direction.set('horizontal')
    fixture.detectChanges()

    expect(classesOf(fixture, '#outer')).toContain('seam-tabs--horizontal')
    expect(contentInstances).toBe(instancesBefore)
    expect(fixture.nativeElement.querySelector('seam-test-content')).toBe(
      content,
    )
  })
})
