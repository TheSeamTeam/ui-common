import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed'
import { ComponentFixture, TestBed } from '@angular/core/testing'
import { NoopAnimationsModule } from '@angular/platform-browser/animations'

import { TheSeamTiledSelectHarness } from '../../testing/tiled-select-harness'
import { TheSeamTiledSelectModule } from '../../tiled-select.module'
import { TheSeamTiledSelectComponent } from './tiled-select.component'

describe('TheSeamTiledSelectComponent', () => {
  let fixture: ComponentFixture<TheSeamTiledSelectComponent>
  let harness: TheSeamTiledSelectHarness

  beforeEach(async () => {
    TestBed.configureTestingModule({
      imports: [TheSeamTiledSelectModule, NoopAnimationsModule],
    })
    fixture = TestBed.createComponent(TheSeamTiledSelectComponent)
    fixture.componentRef.setInput(
      'tiles',
      ['cotton', 'peanuts', 'corn'].map((name) => ({
        name,
        value: name,
        label: name,
        icon: 'assets/images/icons8-cotton-filled-48.png',
        disabled: false,
      })),
    )
    harness = await TestbedHarnessEnvironment.harnessForFixture(
      fixture,
      TheSeamTiledSelectHarness,
    )
  })

  it('should render all tiles', () => {
    const tiles = fixture.nativeElement.querySelectorAll(
      'seam-tiled-select-tile',
    )
    expect(tiles.length).toBe(3)
  })

  it('should select "cotton" tile', async () => {
    const tile = await harness.getTileByName('cotton')
    await (await tile.getButtonElement()).click()
    expect(fixture.componentInstance.value).toBe('cotton')
  })
})
