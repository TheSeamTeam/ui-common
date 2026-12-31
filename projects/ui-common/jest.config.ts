import type { Config } from 'jest'
import { createCjsPreset } from 'jest-preset-angular/presets/index.js'

import { pathsToModuleNameMapper } from 'ts-jest'
// In the following statement, replace `./tsconfig` with the path to your `tsconfig` file
// which contains the path mapping (ie the `compilerOptions.paths` option):
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { compilerOptions } = require('./tsconfig.spec.json')

// ESM-only packages that Jest must transform (file-type, shpjs, d3, and their deps).
const esmPackages = [
  'file-type',
  '@tokenizer/inflate',
  'token-types',
  '@borewit/text-codec',
  'strtok3',
  'uint8array-extras',
  'shpjs',
  'but-unzip',
  'parsedbf',
  'wkt-parser',
  'd3-geo',
  'd3-selection',
  'd3-array',
  'internmap',
  'marked',
  'ngx-markdown',
  'quill',
  'ngx-quill',
  'quill-mention',
  'lodash-es',
  'parchment',
  'polylabel',
  'tinyqueue',
]

// NOTE: `tsconfig.spec.json` includes `*/public-api.ts` to keep the library source
// in ts-jest's initial program. ts-jest resolves that program with our `bundler`
// resolution, but compiles with `node10`, which cannot find packages that only
// define `exports`, such as `file-type`, unless they were already resolved.
export default {
  ...createCjsPreset(),
  transformIgnorePatterns: [
    `node_modules/(?!(.*\\.mjs$|@angular/common/locales/.*\\.js$|${esmPackages.join('|')}))`,
  ],
  displayName: 'ui-common',
  // preset: 'jest-preset-angular',
  setupFilesAfterEnv: ['<rootDir>/setup-jest.ts'],
  // globalSetup: 'jest-preset-angular/global-setup',
  moduleNameMapper: pathsToModuleNameMapper(compilerOptions.paths, {
    prefix: '<rootDir>/',
  }),
} satisfies Config
