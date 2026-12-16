import { edgeScrollSpeed } from './grid-auto-scroll'

describe('edgeScrollSpeed', () => {
  it('is zero away from the edges', () => {
    expect(edgeScrollSpeed(300, 0, 600)).toBe(0)
    expect(edgeScrollSpeed(60, 0, 600)).toBe(0)
    expect(edgeScrollSpeed(540, 0, 600)).toBe(0)
  })

  it('increases toward the edge, and stays at its highest past it', () => {
    expect(edgeScrollSpeed(30, 0, 600)).toBe(-8)
    expect(edgeScrollSpeed(0, 0, 600)).toBe(-16)
    expect(edgeScrollSpeed(-50, 0, 600)).toBe(-16)
    expect(edgeScrollSpeed(570, 0, 600)).toBe(8)
    expect(edgeScrollSpeed(700, 0, 600)).toBe(16)
  })

  it('measures from where the edges are', () => {
    expect(edgeScrollSpeed(130, 100, 700)).toBe(-8)
  })
})
