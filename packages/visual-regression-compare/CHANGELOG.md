# Changelog

## 1.0.0 (2026-12-18)


### ⚠ BREAKING CHANGES

* **manifest:** manifests of `1.0.0-beta.1` are refused. Writers move `platform` to `host`, `entry.platform` and `entry.viewport` to `target`, `options` to `tool.config`, `entry.options.diffConfig` to `comparison.options`, and runner-specific keys to `runner.extra`. Renamed exports: `hostPlatform` is `detectHost`, `platformLabel` is `targetLabel`; the types `ManifestPlatform`, `ManifestEntryPlatform`, `ManifestEntryOptions`, `ManifestViewport` and `ManifestUpload` are removed.

### Features

* **compare:** add visual-regression-compare, a tool-agnostic compare core and CLI ([#19](https://github.com/visual-regression/visual-regression/issues/19)) ([e28e402](https://github.com/visual-regression/visual-regression/commit/e28e40279edbf6e689c354311cd809648f12e874))
* **compare:** per-call options, files at known paths, returned images and an injected manifest writer ([#36](https://github.com/visual-regression/visual-regression/issues/36)) ([ea1fc7f](https://github.com/visual-regression/visual-regression/commit/ea1fc7f1a6f3b8fd9ef60b1afba28b69ebe16892))
* **compare:** record reasons as data with replaceable messages, and make update all unconditional ([#39](https://github.com/visual-regression/visual-regression/issues/39)) ([e933451](https://github.com/visual-regression/visual-regression/commit/e933451643208a3586f25d049c230e1d849f6abc))
* **manifest:** runner-agnostic shape and manifest-relative paths ([#61](https://github.com/visual-regression/visual-regression/issues/61)) ([667c136](https://github.com/visual-regression/visual-regression/commit/667c136fa74affb7d1dcf2921c0fdcac49eb1703))


### Bug Fixes

* **compare:** record the size of a screenshot that was never decoded ([#41](https://github.com/visual-regression/visual-regression/issues/41)) ([97dbaa8](https://github.com/visual-regression/visual-regression/commit/97dbaa88cdbd9c2670bef5d85121c24461a13506))
* **compare:** spell out file extensions in the declaration files ([#38](https://github.com/visual-regression/visual-regression/issues/38)) ([8327b00](https://github.com/visual-regression/visual-regression/commit/8327b003cd2008b8348fa6e59d3246051bae7dff))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * visual-regression-manifest bumped to 1.0.0
