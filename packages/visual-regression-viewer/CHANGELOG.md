# Changelog

## 1.0.0 (2026-12-18)


### ⚠ BREAKING CHANGES

* **manifest:** manifests of `1.0.0-beta.1` are refused. Writers move `platform` to `host`, `entry.platform` and `entry.viewport` to `target`, `options` to `tool.config`, `entry.options.diffConfig` to `comparison.options`, and runner-specific keys to `runner.extra`. Renamed exports: `hostPlatform` is `detectHost`, `platformLabel` is `targetLabel`; the types `ManifestPlatform`, `ManifestEntryPlatform`, `ManifestEntryOptions`, `ManifestViewport` and `ManifestUpload` are removed.

### Features

* **manifest:** runner-agnostic shape and manifest-relative paths ([#61](https://github.com/visual-regression/visual-regression/issues/61)) ([667c136](https://github.com/visual-regression/visual-regression/commit/667c136fa74affb7d1dcf2921c0fdcac49eb1703))
* **site:** merge tool tables into one expandable list, drop diff engines ([#15](https://github.com/visual-regression/visual-regression/issues/15)) ([905bc37](https://github.com/visual-regression/visual-regression/commit/905bc3734b58492b2b7cc276ce64cddba3ff0e25))
* **viewer:** add --fail-on-diff, --summary and --open ([#31](https://github.com/visual-regression/visual-regression/issues/31)) ([33c652c](https://github.com/visual-regression/visual-regression/commit/33c652c6c87a9361dfecd238830ccbab1c81cea7))
* **viewer:** add the visual-regression-viewer package ([#7](https://github.com/visual-regression/visual-regression/issues/7)) ([ed4729e](https://github.com/visual-regression/visual-regression/commit/ed4729e32840fd724333b5a48d76d25d25344573))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * visual-regression-manifest bumped to 1.0.0
