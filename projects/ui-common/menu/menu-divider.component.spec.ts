import { TestBed } from '@angular/core/testing'

import { MenuDividerComponent } from './menu-divider.component'
import { TheSeamMenuModule } from './menu.module'

describe('MenuDividerComponent', () => {
  it('should create', () => {
    TestBed.configureTestingModule({ imports: [TheSeamMenuModule] })
    const fixture = TestBed.createComponent(MenuDividerComponent)
    fixture.detectChanges()
    expect(fixture.nativeElement.classList).toContain('dropdown-divider')
  })
})
