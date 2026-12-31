/// <reference types="node" />

import { execFileSync } from 'child_process'
import { existsSync, readFileSync } from 'fs'
import { resolve } from 'path'

const root = resolve(__dirname, '../../../..')
const variablesPath = resolve(__dirname, '_variables.scss')

/** Apps depend on these names, so changing one is a breaking change. */
const VARIABLES = [
  'font-size',
  'font-weight',
  'padding',
  'min-width',
  'max-width',
  'text-align',
  'white-space',
  'gap',
  'color',
  'bg',
  'hover-color',
  'hover-bg',
  'active-color',
  'active-bg',
  'active-font-weight',
  'disabled-color',
  'border-width',
  'border-color',
  'border-radius',
  'indicator-size',
  'indicator-color',
  'divider-width',
  'divider-color',
  'focus-outline',
  'panel-bg',
  'panel-padding',
  'panel-border-width',
  'panel-border-color',
  'panel-border-radius',
].map((name) => `seam-tabs-${name}`)

/**
 * Compiles with the Sass CLI, because Jest's jsdom environment resolves the
 * browser build of Sass, which can't read files.
 */
function compile(scss: string): string {
  return execFileSync(
    process.execPath,
    [
      resolve(root, 'node_modules/sass/sass.js'),
      '--stdin',
      '--quiet',
      '--load-path=.',
      '--load-path=node_modules',
    ],
    { input: scss, cwd: root, encoding: 'utf8' },
  )
}

describe('tabs theme', () => {
  it('has the documented variables', () => {
    const declared = existsSync(variablesPath)
      ? Array.from(
          readFileSync(variablesPath, 'utf8').matchAll(
            /^\$(seam-tabs-[\w-]+):/gm,
          ),
          (match) => match[1],
        )
      : []
    expect(declared.sort()).toEqual([...VARIABLES].sort())
  })

  it('uses every variable, and accepts a CSS var() for each', () => {
    const css = compile(`
      .story-theme {
        ${VARIABLES.map((name) => `$${name}: var(--${name}, 1px);`).join('\n')}
        @import 'projects/ui-common/tabs/tabs-theme';
      }
    `)
    const unused = VARIABLES.filter((name) => !css.includes(`var(--${name},`))
    expect(unused).toEqual([])
  })
})
