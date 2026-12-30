import { NoopAnimationsModule } from '@angular/platform-browser/animations'
import { provideRouter } from '@angular/router'

import { createComponentFactory, Spectator } from '@ngneat/spectator/jest'

import { HorizontalNavComponent } from './horizontal-nav.component'

describe('HorizontalNavComponent', () => {
  let spectator: Spectator<HorizontalNavComponent>
  const createComponent = createComponentFactory({
    component: HorizontalNavComponent,
    imports: [NoopAnimationsModule],
    providers: [provideRouter([])],
  })

  beforeEach(() => {
    spectator = createComponent({
      props: {
        childAction: 'expand',
        items: [
          { label: 'Foo', itemType: 'link', link: '/foo' },
          {
            label: 'Group',
            itemType: 'basic',
            children: [
              { label: 'Bar', itemType: 'link', link: '/foo/bar' },
              {
                label: 'Nested Group',
                itemType: 'basic',
                children: [
                  { label: 'Baz', itemType: 'link', link: '/foo/bar/baz' },
                ],
              },
            ],
          },
          { label: 'Not', itemType: 'link', link: '/not' },
        ],
      },
    })
  })

  function itemCount(level: number): number {
    return spectator.queryAll(`seam-nav-item[data-hier-level="${level}"]`)
      .length
  }

  function toggleGroup(level: number): void {
    spectator.click(
      `seam-nav-item[data-hier-level="${level}"] > div > button.nav-item`,
    )
  }

  it('should only render top level items initially', () => {
    expect(itemCount(0)).toBe(3)
    expect(itemCount(1)).toBe(0)
  })

  it('should render nested items as their parents are expanded', () => {
    toggleGroup(0)
    expect(itemCount(1)).toBe(2)
    expect(itemCount(2)).toBe(0)

    toggleGroup(1)
    expect(itemCount(0)).toBe(3)
    expect(itemCount(1)).toBe(2)
    expect(itemCount(2)).toBe(1)
  })
})
