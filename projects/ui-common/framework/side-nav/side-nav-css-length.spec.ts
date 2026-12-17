import { coerceSideNavCssLength } from './side-nav-css-length'

describe('coerceSideNavCssLength', () => {
  it('treats numbers and unitless strings as pixels', () => {
    expect(coerceSideNavCssLength(300, '260px')).toBe('300px')
    expect(coerceSideNavCssLength('300', '260px')).toBe('300px')
    expect(coerceSideNavCssLength(0, '260px')).toBe('0px')
  })

  it('keeps strings with a unit', () => {
    expect(coerceSideNavCssLength('20rem', '260px')).toBe('20rem')
    expect(coerceSideNavCssLength('calc(10vw + 2px)', '260px')).toBe(
      'calc(10vw + 2px)',
    )
  })

  it('uses the fallback for empty values', () => {
    expect(coerceSideNavCssLength(null, '260px')).toBe('260px')
    expect(coerceSideNavCssLength(undefined, '260px')).toBe('260px')
    expect(coerceSideNavCssLength('', '260px')).toBe('260px')
    expect(coerceSideNavCssLength(NaN, '260px')).toBe('260px')
  })
})
