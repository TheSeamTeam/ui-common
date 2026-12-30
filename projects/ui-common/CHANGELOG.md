# Changelog

## [2.6.0](https://github.com/TheSeamTeam/ui-common/compare/ui-common-v2.5.0...ui-common-v2.6.0) (2026-12-30)


### Features

* **side-nav:** add configurable widths, group control and saved expansion ([#85](https://github.com/TheSeamTeam/ui-common/issues/85)) ([0cc4de4](https://github.com/TheSeamTeam/ui-common/commit/0cc4de4589c6e77a294258b13e72a4c8edecc1cb))


### Bug Fixes

* **form-field:** convert to signals and fix ignored inputs ([#86](https://github.com/TheSeamTeam/ui-common/issues/86)) ([34294fa](https://github.com/TheSeamTeam/ui-common/commit/34294fa60f520c055e0b851dd4a5f7a2071e6f13))
* **form-field:** keep required indicator beside inline label ([#87](https://github.com/TheSeamTeam/ui-common/issues/87)) ([2faeabb](https://github.com/TheSeamTeam/ui-common/commit/2faeabb4f63e3473af1c5624308d34c04567f5ea))
* **form-field:** render help text below the control ([#80](https://github.com/TheSeamTeam/ui-common/issues/80)) ([9b4db7a](https://github.com/TheSeamTeam/ui-common/commit/9b4db7a791db6e3926b85ae9ad28cab158a002ae))
* **form-field:** support seam-checkbox with seamInput ([#88](https://github.com/TheSeamTeam/ui-common/issues/88)) ([864fb2b](https://github.com/TheSeamTeam/ui-common/commit/864fb2bb32c97f8361dfa62853842edb3493571e))
* **framework:** remove the gap left by empty dashboard widgets ([#83](https://github.com/TheSeamTeam/ui-common/issues/83)) ([5d726da](https://github.com/TheSeamTeam/ui-common/commit/5d726da97633352d9168db02a74826979f53a2eb))
* make InputBoolean and InputNumber work in the published build ([#82](https://github.com/TheSeamTeam/ui-common/issues/82)) ([83a4f7c](https://github.com/TheSeamTeam/ui-common/commit/83a4f7c35d7d9812d251fb16babb766ce4dbe6ad))
* **menu:** follow page order for keyboard navigation ([#84](https://github.com/TheSeamTeam/ui-common/issues/84)) ([cc3aeaf](https://github.com/TheSeamTeam/ui-common/commit/cc3aeaf4963d12cb16255ca04005a7efdee4fae2))
* **menu:** make typeahead work and show keyboard focus ([#89](https://github.com/TheSeamTeam/ui-common/issues/89)) ([380003b](https://github.com/TheSeamTeam/ui-common/commit/380003b94958595dd0ca519bac074088975b2af8))

## [2.5.0](https://github.com/TheSeamTeam/ui-common/compare/ui-common-v2.4.1...ui-common-v2.5.0) (2026-12-10)


### Features

* **graphql:** add app-wide errorHandler to DatatableGraphqlServiceConfig ([#76](https://github.com/TheSeamTeam/ui-common/issues/76)) ([55be34f](https://github.com/TheSeamTeam/ui-common/commit/55be34f703b44be74f78e434342c984f3d0e1353))


### Bug Fixes

* **datatable:** save every column resize and fix width/order resets ([#78](https://github.com/TheSeamTeam/ui-common/issues/78)) ([10e8db7](https://github.com/TheSeamTeam/ui-common/commit/10e8db7e9737f9067e7dbce41f4ae31e3df1fdc2))
* **graphql:** accept a single non-array order clause in mock sorting ([#77](https://github.com/TheSeamTeam/ui-common/issues/77)) ([85310a5](https://github.com/TheSeamTeam/ui-common/commit/85310a5d2c1b746e2fe23ae20cdc1afb5475c101))

## [2.4.1](https://github.com/TheSeamTeam/ui-common/compare/ui-common-v2.4.0...ui-common-v2.4.1) (2026-12-01)


### Bug Fixes

* **datatable:** bump @marklb/ngx-datatable to v21.0.0-alpha.4 to fix pager buttons ([84462a1](https://github.com/TheSeamTeam/ui-common/commit/84462a146830a45a56707dd4ee430ddc33e0df63))

## [2.4.0](https://github.com/TheSeamTeam/ui-common/compare/ui-common-v2.3.0...ui-common-v2.4.0) (2026-11-20)


### Features

* **google-maps:** map improvements for multi-field support ([#72](https://github.com/TheSeamTeam/ui-common/issues/72)) ([798990f](https://github.com/TheSeamTeam/ui-common/commit/798990f3c37556314ef6acbc9edb612e5518da2a))
* **guide:** Add guide ([#73](https://github.com/TheSeamTeam/ui-common/issues/73)) ([ebc17e6](https://github.com/TheSeamTeam/ui-common/commit/ebc17e6da04c1cc6c9762139d04f6ad443c31570))
* **modal:** add canClose guard and fix disableClose for template modals ([#69](https://github.com/TheSeamTeam/ui-common/issues/69)) ([319d2ef](https://github.com/TheSeamTeam/ui-common/commit/319d2ef17c7881fcbf75bd59ca1e8bbc1761eb93))


### Bug Fixes

* **tooltip:** honor placement order with auto, fix harness, preserve aria-describedby ([#71](https://github.com/TheSeamTeam/ui-common/issues/71)) ([ef3b21f](https://github.com/TheSeamTeam/ui-common/commit/ef3b21fa09286700a67b9d7bbb3bfad35a289a70))

## [2.3.0](https://github.com/TheSeamTeam/ui-common/compare/ui-common-v2.2.0...ui-common-v2.3.0) (2026-10-23)


### Features

* **datatable:** Add datatable column height 'auto' as a preference toggle ([#67](https://github.com/TheSeamTeam/ui-common/issues/67)) ([acddd6d](https://github.com/TheSeamTeam/ui-common/commit/acddd6d1f1880d9abc3bae4ba2613d0c803ed426))

## [2.2.0](https://github.com/TheSeamTeam/ui-common/compare/ui-common-v2.1.0...ui-common-v2.2.0) (2026-10-21)


### Features

* **datatable:** add freezeFirstDataColumn config and input ([#65](https://github.com/TheSeamTeam/ui-common/issues/65)) ([cd3a05b](https://github.com/TheSeamTeam/ui-common/commit/cd3a05b3738f2bbbce0d1bf7fc13fc4ea15e4ace))

## [2.1.0](https://github.com/TheSeamTeam/ui-common/compare/ui-common-v2.0.1...ui-common-v2.1.0) (2026-09-18)


### ⚠ BREAKING CHANGES

* add auto-collapse behavior to data-filter-toggle-buttons and fix NG0100 errors on toggle-group option bindings ([#64](https://github.com/TheSeamTeam/ui-common/issues/64))

### Features

* add auto-collapse behavior to data-filter-toggle-buttons and fix NG0100 errors on toggle-group option bindings ([#64](https://github.com/TheSeamTeam/ui-common/issues/64)) ([518ff2d](https://github.com/TheSeamTeam/ui-common/commit/518ff2d3652020b6d49054e8e57d5a61bea448bc))
* **geo-json:** add polygonContains, addHoleToPolygon, polygonHasMinDistinctVertices, and polygonViolatesMinMax ([866f84b](https://github.com/TheSeamTeam/ui-common/commit/866f84b08a01734168a1100bf1c02aec7bd504b7))
* **google-maps:** replace deprecated google.maps.drawing with terra-draw ([866f84b](https://github.com/TheSeamTeam/ui-common/commit/866f84b08a01734168a1100bf1c02aec7bd504b7))


### Bug Fixes

* **geo-json:** make closePolygons idempotent and handle bare geometries ([866f84b](https://github.com/TheSeamTeam/ui-common/commit/866f84b08a01734168a1100bf1c02aec7bd504b7))
* **google-maps:** isolate terra-draw's Data layer from map.data ([866f84b](https://github.com/TheSeamTeam/ui-common/commit/866f84b08a01734168a1100bf1c02aec7bd504b7))
* **utils:** use named imports for shpjs v6 ESM build ([#63](https://github.com/TheSeamTeam/ui-common/issues/63)) ([5cacb1c](https://github.com/TheSeamTeam/ui-common/commit/5cacb1c7b634c563444c57e5425d514be615eae4))

## [2.0.1](https://github.com/TheSeamTeam/ui-common/compare/ui-common-v2.0.0...ui-common-v2.0.1) (2026-06-02)


### Bug Fixes

* **quill:** downgrade quill v2.0.3 to v2.0.2 in ui-common project to match repo ([#58](https://github.com/TheSeamTeam/ui-common/issues/58)) ([55a0583](https://github.com/TheSeamTeam/ui-common/commit/55a0583082bf6091a97485aafafa15e966561d55))

## [2.0.0](https://github.com/TheSeamTeam/ui-common/compare/ui-common-v1.0.2...ui-common-v2.0.0) (2026-06-01)


### ⚠ BREAKING CHANGES

* TheSeamLayoutModule has been removed. Apps importing it should remove the import — TheSeamLayoutService is providedIn root and needs no module. Apps using flex-layout directives via the re-export will need their own migration.
* decimalValidator, integerValidator, and phoneLengthValidator are now factories that return ValidatorFn. Update call sites from validator(control) to validator()(control).

### Features

* add framework form utilities and update tests ([#46](https://github.com/TheSeamTeam/ui-common/issues/46)) ([d31d5b9](https://github.com/TheSeamTeam/ui-common/commit/d31d5b9447e93e80e9d5520cbda44a9ad12ec91f))
* copy and test string cleaning utils from app ([#45](https://github.com/TheSeamTeam/ui-common/issues/45)) ([31a1780](https://github.com/TheSeamTeam/ui-common/commit/31a17807ed6af554318e60020881e364a30ee56a))
* **data-filters:** allow overriding filter name for state differentiation ([#44](https://github.com/TheSeamTeam/ui-common/issues/44)) ([2ce808d](https://github.com/TheSeamTeam/ui-common/commit/2ce808dec1a9916da72a4d9fa2c241c788a96aab))
* **datatable:** add CDK test harnesses, comprehensive tests and minor bug fixes ([#39](https://github.com/TheSeamTeam/ui-common/issues/39)) ([40fe07f](https://github.com/TheSeamTeam/ui-common/commit/40fe07f71023665d4f1a1f2877e2d82d7550e650))
* **datatable:** add datatable refresh ([#52](https://github.com/TheSeamTeam/ui-common/issues/52)) ([62f8b94](https://github.com/TheSeamTeam/ui-common/commit/62f8b94dd5b75f743e6e193e0d763f68d7ff28e4))
* **file-input:** add file-input ([#51](https://github.com/TheSeamTeam/ui-common/issues/51)) ([ee3140f](https://github.com/TheSeamTeam/ui-common/commit/ee3140fd0202ea44be41bff709b5fd6c3027f64e))
* **graphql:** improve create sorts mapper with autoMap ([#41](https://github.com/TheSeamTeam/ui-common/issues/41)) ([e45b23b](https://github.com/TheSeamTeam/ui-common/commit/e45b23bfbb574d6bf136178437b8f18b8438b939))
* improve graphql mocking and add new routing animations ([#37](https://github.com/TheSeamTeam/ui-common/issues/37)) ([7214e6a](https://github.com/TheSeamTeam/ui-common/commit/7214e6aebb4679629b13e7d33f4240e5d9fc4efb))
* **progress:** add segmented-progress-bar ([#48](https://github.com/TheSeamTeam/ui-common/issues/48)) ([ff8bddf](https://github.com/TheSeamTeam/ui-common/commit/ff8bddf26c1361a64104b9c77bc68fe2c4269aea))
* **refreshable:** implement new Refreshable util ([#53](https://github.com/TheSeamTeam/ui-common/issues/53)) ([041f0fb](https://github.com/TheSeamTeam/ui-common/commit/041f0fb862cb70bc6469cd611ce12c04ea2d4846))
* **signature-input:** add standalone signature-input entry point ([#50](https://github.com/TheSeamTeam/ui-common/issues/50)) ([3c3cdfc](https://github.com/TheSeamTeam/ui-common/commit/3c3cdfc932af8ba633c7be5bc8e25acc8f2769df))
* **states-counties-map:** add states-counties-map ([#49](https://github.com/TheSeamTeam/ui-common/issues/49)) ([2a92d4c](https://github.com/TheSeamTeam/ui-common/commit/2a92d4c86d32f0cc50d063f3e74b5cc8f98bddec))


### Bug Fixes

* add style to prevent empty gap when widget hidden ([#43](https://github.com/TheSeamTeam/ui-common/issues/43)) ([1cab3df](https://github.com/TheSeamTeam/ui-common/commit/1cab3dfae2845fc01e1bc3e802c98184efec6b0f))
* **datatable-column-preferences:** fix popover styles and active state for column preferences ([#57](https://github.com/TheSeamTeam/ui-common/issues/57)) ([8ef7a5a](https://github.com/TheSeamTeam/ui-common/commit/8ef7a5a198b57bb6aa519ed5b61a5a83e255371a))


### Code Refactoring

* remove @angular/flex-layout dependency ([#47](https://github.com/TheSeamTeam/ui-common/issues/47)) ([19401a5](https://github.com/TheSeamTeam/ui-common/commit/19401a594cdc54d5b27a6ef044f5acb59428dd76))

## [1.0.2](https://github.com/TheSeamTeam/ui-common/compare/ui-common-v1.0.1...ui-common-v1.0.2) (2026-02-25)


### Bug Fixes

* refactor incomplete graphql features ([#34](https://github.com/TheSeamTeam/ui-common/issues/34)) ([fe4fbbd](https://github.com/TheSeamTeam/ui-common/commit/fe4fbbdbb789932ee252fd201b5dfab83151cae3))
* use explicit import path for jest-preset-angular ([889dab8](https://github.com/TheSeamTeam/ui-common/commit/889dab82cef12815652269ab3375215334397c9c))
