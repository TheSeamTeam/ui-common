export interface IconPosition {
  x: number
  y: number
}

/**
 * The icons of top-level items, up to the first title. Items below a title move
 * up when the side nav collapses, because a collapsed title isn't displayed.
 */
function getRootIcons(canvasElement: HTMLElement): HTMLElement[] {
  // Nested items can't be recognized by their level, because it is 0 for all
  // items while the side nav is collapsed.
  const rootItems = Array.from(
    canvasElement.querySelectorAll<HTMLElement>('seam-side-nav-item'),
  ).filter((item) => !item.parentElement?.closest('seam-side-nav-item'))

  const icons: HTMLElement[] = []
  for (const item of rootItems) {
    const icon = item.querySelector<HTMLElement>('.side-nav-item--icon')
    if (icon) {
      icons.push(icon)
    } else if (!item.querySelector('.side-nav-item--divider')) {
      // A title, which has no content to recognize it by while collapsed.
      break
    }
  }
  return icons
}

/**
 * Records the position of each root icon before `action` and on every frame
 * after it, relative to the side nav.
 */
export async function recordRootIconPositions(
  canvasElement: HTMLElement,
  action: () => void,
  durationMs = 400,
): Promise<IconPosition[][]> {
  const nav = canvasElement.querySelector('seam-side-nav') as HTMLElement
  const icons = getRootIcons(canvasElement)
  const positions: IconPosition[][] = icons.map(() => [])

  const record = () => {
    const navRect = nav.getBoundingClientRect()
    icons.forEach((icon, i) => {
      if (!icon.isConnected) {
        throw Error('A root icon was removed while recording its position.')
      }
      const rect = icon.getBoundingClientRect()
      positions[i].push({ x: rect.x - navRect.x, y: rect.y - navRect.y })
    })
  }

  record()
  action()

  const start = performance.now()
  while (performance.now() - start < durationMs) {
    await new Promise((resolve) => requestAnimationFrame(resolve))
    record()
  }

  return positions
}
