/** How close to an edge scrolling starts, in pixels. */
const EDGE_SIZE = 60
/** In pixels per frame. */
const MAX_SPEED = 16

/**
 * How fast to scroll when dragging at `y`, in pixels per frame. Negative is up.
 */
export function edgeScrollSpeed(
  y: number,
  top: number,
  bottom: number,
): number {
  const speedFor = (distance: number) =>
    Math.round(MAX_SPEED * Math.min(1 - distance / EDGE_SIZE, 1))

  if (y - top < EDGE_SIZE) {
    return -speedFor(y - top)
  }
  if (bottom - y < EDGE_SIZE) {
    return speedFor(bottom - y)
  }
  return 0
}

/** The closest ancestor that can be scrolled vertically, or the page. */
export function findScroller(element: HTMLElement): Element {
  for (
    let ancestor = element.parentElement;
    ancestor && ancestor !== document.body;
    ancestor = ancestor.parentElement
  ) {
    const isScroller =
      // What `seamOverlayScrollbar` scrolls. Its overflow can be hidden.
      ancestor.classList.contains('os-viewport') ||
      /auto|scroll/.test(getComputedStyle(ancestor).overflowY)
    if (isScroller && ancestor.scrollHeight > ancestor.clientHeight) {
      return ancestor
    }
  }
  return document.scrollingElement ?? document.documentElement
}

/**
 * Scrolls by one frame's worth, if `y` is near the edge of the scroller.
 *
 * Stops at the edge of `content` even if the scroller could go further. The
 * widget being dragged can stick out past the end, which would otherwise make
 * more and more room to scroll.
 */
export function scrollNearEdge(
  scroller: Element,
  content: { readonly top: number; readonly bottom: number },
  y: number,
): void {
  const isPage = scroller === document.scrollingElement
  const { top, bottom } = isPage
    ? { top: 0, bottom: window.innerHeight }
    : scroller.getBoundingClientRect()

  const speed = edgeScrollSpeed(y, top, bottom)
  const distance =
    speed > 0
      ? Math.min(speed, Math.max(content.bottom - bottom, 0))
      : Math.max(speed, Math.min(content.top - top, 0))
  if (distance !== 0) {
    scroller.scrollBy({ top: distance, behavior: 'instant' })
  }
}
