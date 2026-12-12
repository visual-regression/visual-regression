<p align="center">
  <a href="https://visual-regression.dev">
    <img src="https://visual-regression.dev/brand/mark.svg" alt="visual-regression.dev" width="96" height="96">
  </a>
</p>

<h1 align="center">visual-regression-manifest</h1>
<p align="center">One JSON file per test run that lists every screenshot comparison, built on CTRF. JSON Schema, TypeScript types, reader, writer, merger and converters.</p>

<p align="center">
  <a href="https://www.npmjs.com/package/visual-regression-manifest">
    <img src="https://img.shields.io/npm/v/visual-regression-manifest.svg" alt="NPM version badge">
  </a>
  <a href="https://github.com/visual-regression/visual-regression/blob/main/LICENSE">
    <img src="https://img.shields.io/github/license/visual-regression/visual-regression.svg" alt="license MIT badge">
  </a>
</p>

A run manifest is one JSON file per test run that lists every screenshot comparison the run made. Each entry records the test it came from, whether it passed, failed, created or updated its baseline, the diff ratio, and where the baseline, actual and diff images are. Next to the entries, the file records where the run happened (CI provider, repository, commit, pull request, build id) and what it ran with (tool, runner, browser, engine), so a tool that runs after the tests (a PR comment bot, a review dashboard, an approval tool) reads one file instead of parsing logs or walking the snapshots directory.

The format is runner-agnostic. The same file is written by the [pixsame](https://pixsame.com) Cypress and Playwright integrations and by the converters in this package for tools that write no manifest of their own: Playwright's `toHaveScreenshot`, Vitest's `toMatchScreenshot`, jest-image-snapshot, BackstopJS and [the others in the list](#command-line), down to any tool that leaves image files behind. No field carries one tool's vocabulary: what only one tool knows goes under that tool's own key (`tool.config`, `runner.extra`, `comparison.options`, `extra`).

It is built on [CTRF](https://ctrf.io), the Common Test Report Format: the envelope (`reportFormat`, `specVersion`), `tool`, `summary`, the CI fields and the open `extra` objects carry CTRF's names, so a manifest converts to a CTRF report and back without renaming anything ([`toCtrf` / `fromCtrf`](#ctrf)). This format adds what CTRF has no field for: a visual comparison's three images, its statuses, its diff ratio and its threshold.

A manifest also exports to the reports other tools already read: [Allure results](#allure), where a comparison shows up in Allure's image diff view, and [JUnit XML](#junit-xml), which most CI systems take.

The spec lives at [visual-regression.dev/manifest](https://visual-regression.dev/manifest). This package has no runtime dependencies and needs Node 20.9 or newer. To convert a tool's output without writing code, use [the command line](#command-line).

- [The format](#the-format)
- [Command line](#command-line)
- [Converting from other tools](#converting-from-other-tools)
- [Exporting to CTRF, Allure and JUnit XML](#exporting-to-ctrf-allure-and-junit-xml)
- [Writing manifests](#writing-manifests)
- [Reading manifests](#reading-manifests)
- [Merging the manifests of a run](#merging-the-manifests-of-a-run)
- [Library API](#library-api)
- [Status and contributing](#status-and-contributing)

## The format

A manifest is one JSON object. Its header says what wrote the file, what ran the tests, where, and against what (`tool`, `runner`, `host`, `ci`, `target`), `summary` counts the outcomes, and `entries` holds one object per screenshot comparison: its status, the measured difference, the limits it was checked against and the paths of the baseline, actual and diff images.

The JSON Schema at `https://visual-regression.dev/schema/v1.json` is the normative description. The package ships the same file as `visual-regression-manifest/schema.json` and as the `manifestSchema` export (in the repository it is `src/schema.json`), and the TypeScript types (`Manifest`, `ManifestEntry`, ...) mirror it. [Schema fields](https://visual-regression.dev/manifest/schema) describes every field.

### Example

A trimmed manifest with one failed comparison. The block is annotated for reading: the comments and the trailing commas make it JSONC, and a manifest on disk is plain JSON without either.

```jsonc
{
  "reportFormat": "visual-regression-manifest",
  "specVersion": "1.0.0-beta.3",
  "createdAt": "2026-09-22T10:00:00.000Z",
  "updatedAt": "2026-09-22T10:03:12.481Z",
  "projectDir": "", // where the directory of this file is in the repository; every path below is relative to that directory
  "host": {
    "os": { "name": "linux", "release": "6.8.0-1021-azure" },
    "arch": "x64",
  }, // the machine that ran the tests
  "ci": {
    "provider": "github",
    "repositoryName": "acme/app",
    "repositoryUrl": "https://github.com/acme/app",
    "commit": "0f1e2d…", // on pull_request events: the merge commit
    "pullRequest": {
      "number": 42,
      "headSha": "9a8b7c…",
      "headRef": "feat/new-header",
      "baseRef": "main",
    },
    "buildId": "1234567890",
    "buildName": "CI",
    "buildUrl": "https://github.com/acme/app/actions/runs/1234567890/attempts/1",
    "runAttempt": "1",
  },
  "tool": {
    "name": "@pixsame/cypress-plugin-visual-regression-diff",
    "version": "4.3.0",
    "config": { "maxDiffThreshold": 0.01 }, // its configuration, in its own vocabulary
  }, // what wrote the file
  "runner": {
    "name": "cypress",
    "version": "16.1.0",
    "extra": { "cypress": { "testingType": "e2e" } }, // what only this runner knows
  }, // what ran the tests, when the writer knows
  "target": {
    "os": { "name": "linux" },
    "browser": { "name": "chrome", "version": "130.0.0.0" },
    "viewport": { "width": 1280, "height": 720 },
  }, // what the screenshots show; an entry states only what differs
  "summary": {
    "entries": 1,
    "passed": 0,
    "failed": 1,
    "missingBaseline": 0,
    "created": 0,
    "updated": 0,
    "approved": 0,
    "needsHuman": 1,
  },
  "entries": [
    {
      "name": "home page renders_#0", // the baseline file stem
      "test": {
        "filePath": "cypress/e2e/home.cy.ts",
        "titlePath": ["home page", "renders"],
        "retry": 0,
      },
      "status": "failed",
      "comparison": {
        "diffRatio": 0.0231,
        "maxDiffRatio": 0.01,
        "colorThreshold": 0.1,
        "colorMetric": "yiq",
        "engine": { "name": "pixelmatch", "version": "7.1.0" }, // what compared the images
        "options": { "includeAA": true }, // the engine's other settings, in its own vocabulary
      },
      "images": {
        "baseline": {
          "path": "cypress/e2e/__image_snapshots__/home page renders_#0.png",
          "width": 1280,
          "height": 720,
        },
        "actual": {
          "path": "cypress/e2e/__image_snapshots__/home page renders_#0.actual.png",
          "width": 1280,
          "height": 720,
        },
        "diff": {
          "path": "cypress/e2e/__image_snapshots__/home page renders_#0.diff.png",
        },
      },
      "baselineWritten": false,
      "recordedAt": "2026-09-22T10:03:12.480Z",
      "duration": 840, // ms, when the writer measured it
      "renderer": {
        "backend": "native",
        "browser": "chrome",
        "browserVersion": "130.0.0.0",
      },
      "hashes": { "baseline": "3b7e…", "actual": "9d21…", "diff": "c0ff…" }, // sha256, only for files that exist
      "message": "Image diff factor (2.31%) is bigger than maximum threshold option 1%.",
    },
  ],
}
```

### Statuses

Every entry has one of six statuses. The image columns say what a writer leaves on disk for each, and the last column what the status becomes in a CTRF report:

| `status`           | meaning                                                 | `images.actual.path` | `images.diff.path` | as CTRF `status` |
| ------------------ | ------------------------------------------------------- | -------------------- | ------------------ | ---------------- |
| `passed`           | within the limits                                       | `null`               | `null`             | `passed`         |
| `failed`           | over the limits, actual and diff images kept for review | path                 | path (if any)      | `failed`         |
| `missing-baseline` | no baseline and the tool was told not to create one     | path                 | `null`             | `failed`         |
| `created`          | no baseline, the actual image became the baseline       | `null`               | `null`             | `passed`         |
| `updated`          | baseline overwritten on request                         | `null`               | `null`             | `passed`         |
| `approved`         | baseline replaced from a review UI                      | `null`               | `null`             | `passed`         |

### Limits

A comparison has two limits, and the entry records both next to the measured `diffRatio`:

- `comparison.maxDiffRatio`, the largest share of differing pixels the comparison accepts, from 0 to 1. This is the image-level limit: `maxDiffPixelRatio` in Playwright, `allowedMismatchedPixelRatio` in Vitest, `failureThreshold` in jest-image-snapshot, `errorThreshold` in cypress-visual-regression, `misMatchThreshold` in BackstopJS, `changeThreshold` in Roborazzi, `maxDiffThreshold` in `@pixsame/cypress-plugin-visual-regression-diff`. Tools that take a pixel count (`maxDiffPixels`, `allowedMismatchedPixels`, `failureThreshold` with `failureThresholdType: 'pixel'`) are stored as a ratio of the image size and when both kinds are set the stricter one is stored. A ratio is portable across viewports, a count is not.
- `comparison.colorThreshold`, the per-pixel color tolerance: how far apart two colors may be before the pixel counts as different (pixelmatch's `threshold`). It is only meaningful with `comparison.colorMetric`, which names the scale: `yiq` (pixelmatch's weighted YIQ delta, 0 to 1: Playwright, Vitest's `pixelmatch` comparator, jest-image-snapshot and the pixsame plugin), `resemble` (Resemble.js's per-channel tolerance, BackstopJS) or `deltaE` (CIEDE2000, looks-same). The value is open: use your own string when none fits. A number on a different scale is not comparable, so a writer that does not know the metric leaves both out.

`comparison.engine` names what compared the images (`pixelmatch`, `resemble`, `odiff`, `looks-same`, or your own name) and, when the writer knows it, the version. The engine's other settings go under `comparison.options` in the engine's own vocabulary. A writer that is not certain of the engine leaves it out, and never guesses a version.

All of these are optional. A missing `maxDiffRatio` means the writer does not know the limit, not that the tolerance is zero. `status` stays the outcome to trust: a ratio computed from a pixel count can disagree with the tool by a rounding error at the boundary.

### Rules

Every writer and reader follows these:

- Every path is relative to the directory of the manifest file, with `/` separators, and may start with `../`. A manifest holds no absolute path of the machine that wrote it, so the file and its images can be moved together (a CI artifact, another checkout) and still be read. A reader resolves the paths against the directory it read the file from.
- `projectDir` is where that directory is inside the repository (`""` for the repository root): joined with it, a path of the manifest is a path in the repository, which is what a tool that commits approved baselines needs. A writer leaves it out when it cannot tell where the repository starts.
- `failed` and `missing-baseline` need a human. Copying `images.actual.path` over `images.baseline.path` approves them. `baselineWritten` says whether the working tree changed, whatever the status. `summary.needsHuman` counts them, so a consumer can decide without reading the entries.
- `tool` wrote the file, `runner` ran the tests. A test-runner plugin reports itself as `tool` and the test runner as `runner`, a converter reports itself as `tool` and the tool it converted from as `runner`. A writer that does not know what ran the tests leaves `runner` out.
- A field is required only when every writer can know it, and what is one tool's configuration lives under that tool's own key: the writer's under `tool.config`, the runner's under `runner.extra` in a key named after the runner, the comparison engine's under `comparison.options`, and anything else of an entry under its `extra` in a key named after the tool.
- `host` is the machine that ran the tests, `target` is what the screenshot shows, `renderer` is where the pixels came from. `host` is optional: a writer that does not know the machine, such as a converter reading another tool's report, leaves it out. `host.os.name` is a plain lower-case name, the value Node gives as `process.platform` (`linux`, `darwin`, `win32`). Under `native` the renderer is the test browser itself. Entries with different renderers are different baselines.
- `target` is stated once for the run and again on an entry only for what differs. The entry's value replaces the run's for each top-level key it has (`os`, `browser`, `viewport`, `device`, ...), and the result is the entry's effective target ([`effectiveTarget`](#reading-manifests)). `target.viewport` is in CSS pixels and `density` is the device pixel ratio.
- Everything in `target` is optional. Desktop and mobile tools leave `target.browser` out and say what they captured with the rest (`kind`, `device`, `os`, `locale`, `theme`, `app`, `driver`). `host` is the machine that ran the tests, not necessarily the device on the screenshot. `renderer.backend` is an open string (`native`, `docker`, `cloud`, or your own, e.g. `device`); `renderer.name` names what rendered the pixels.
- `variant` is the baseline identity you control. Entries of the same screenshot name with a different `variant` (`iphone-16-ios18-dark`) never overwrite each other when manifests are merged. Without one, identity is the effective `target.os.name` + `target.browser.name` + renderer.
- `subject` says what was captured, `extra` carries tool-specific detail. `subject` is a tool-neutral `{ id, kind }` (for example a Storybook story id with kind `story`) for tools that group or match entries by the thing shown rather than by the test. `extra` is an open object keyed by namespace, on the run, an entry, an image or an attachment: `design` (`tool`, `file`, `node`, `version` of the design-software source a baseline was exported from) and `storybook` (`args`, `globals`) are the conventional ones; `visualRegression` is reserved for the CTRF converters. Neither takes part in baseline identity, and readers ignore namespaces they do not know.
- `attachments` are any other files of an entry (a trace, a video, a DOM snapshot), in CTRF's attachment shape (`name`, `contentType`, `path`).
- Baseline, actual and diff share one image extension (PNG for every current writer); `.actual` and `.diff` go before it.
- An entry is complete together with the header of its own manifest, so the entries of several manifests (a matrix of machines, one file per worker, e2e + component) can be merged: `mergeManifests` gives every merged entry its effective target.
- `test` is optional as a whole: a tool that only compares folders of images has no test to name. With it, `filePath` and `titlePath` are required.
- One file per writer process, named `visual-regression-manifest[.<label>].json`, rewritten after every comparison, so it is complete even when the run is aborted. `/visual-regression-manifest{,.*}.json` (`MANIFEST_FILE_GLOB`) finds all of them in an artifact and nothing named merely alike. Merging warns when one run reports the same screenshot identity twice with different results; give such entries a distinct `variant`.
- Consumers ignore keys they do not know.
- On GitHub `pull_request` events `ci.commit` is the temporary merge commit; use `ci.pullRequest.headSha` / `headRef` to write to the branch. `ci.buildId` and `ci.runAttempt` locate the workflow artifact.

### Versioning and stability

The format is at version `1.0.0-beta.3`. Writers put that into `specVersion` (the `MANIFEST_SPEC_VERSION` export), and the schema of major version 1 is the one published at `/schema/v1.json`.

- Every change to the shape bumps `specVersion`, also between two pre-releases.
- A reader of a stable version accepts every version with the same major. The major is bumped on breaking changes only.
- A pre-release version is read only by the release that writes it. The reader and the validator of this package refuse a manifest of any other pre-release, and of any other major, with one error that names both versions (`specVersionMismatch` is the check on its own).
- A reader ignores keys it does not know, so a field can be added without breaking it.
- `1.0.0-beta.3` is a pre-release: the format has not been declared stable, and no list of fields that are frozen until `1.0.0` exists yet. Until then the shape can change between pre-releases of the package, so read a manifest with the reader and the viewer of the release that wrote it, pin the package version if you depend on the exact shape, and follow or join the discussion in the repository ([Status and contributing](#status-and-contributing)).

## Command line

The package ships a `visual-regression-manifest` command that runs the [converters](#converting-from-other-tools) without a script and [exports](#exporting-to-ctrf-allure-and-junit-xml) a manifest to other report formats. It needs Node 20.9 or newer; the viewer in the last line below needs Node 22.12 or newer. Until the first stable release, the command is in the `beta` release of the package on npm, so name that tag when you run it: `npx visual-regression-manifest@beta` (and `npx visual-regression-viewer@beta`). Run it in the project the tool ran in:

```bash
# tools that write a JSON report: pass the report
npx visual-regression-manifest convert playwright report.json --max-diff-ratio 0.01

# tools that leave folders of images: the project root is scanned
npx visual-regression-manifest convert lost-pixel

# then review it
npx visual-regression-viewer .
```

The manifest is written to `visual-regression-manifest.<tool>.json` in the project root. `-o <dir>` writes it into another folder and `-o <file>.json` to that file; its paths are relative to the folder it is written into, so [the viewer](https://visual-regression.dev/viewer) finds the images from wherever the file is. `-p, --project-root <dir>` names the project when you are not in it.

| `convert <tool>`            | Converts                                                                  | Reads                                                  | Flags besides `-p`, `-o`, `--options`                                    |
| --------------------------- | ------------------------------------------------------------------------- | ------------------------------------------------------ | ------------------------------------------------------------------------ |
| `playwright`                | [Playwright `toHaveScreenshot`](#playwrights-tohavescreenshot)            | the JSON report                                        | `--max-diff-ratio`, `--max-diff-pixels`, `--color-threshold`             |
| `vitest`                    | [Vitest `toMatchScreenshot`](#vitests-tomatchscreenshot)                  | the project root                                       | `--max-diff-ratio`, `--max-diff-pixels`, `--color-threshold`             |
| `jest-image-snapshot`       | [jest-image-snapshot](#jest-image-snapshot-and-cypress-image-snapshot)    | the project root                                       | `--max-diff-ratio`, `--max-diff-pixels`, `--color-threshold`             |
| `cypress-image-snapshot`    | [cypress-image-snapshot](#jest-image-snapshot-and-cypress-image-snapshot) | `cypress/snapshots` in the project root                | `--max-diff-ratio`, `--max-diff-pixels`, `--color-threshold`             |
| `cypress-visual-regression` | [cypress-visual-regression](#cypress-visual-regression)                   | the project root                                       | `--max-diff-ratio`, `--max-diff-pixels`, `--color-threshold`             |
| `cypress-image-diff`        | [cypress-image-diff-js](#cypress-image-diff-js)                           | the JSON report                                        | `--color-threshold`                                                      |
| `backstopjs`                | [BackstopJS](#backstopjs)                                                 | `backstop_data/json_report/jsonReport.json` by default | none                                                                     |
| `roborazzi`                 | [Roborazzi](#roborazzi)                                                   | the `results-summary.json`                             | `--max-diff-ratio`                                                       |
| `reg-cli`                   | [reg-cli and reg-suit](#reg-cli-and-reg-suit)                             | `reg.json` by default                                  | `--max-diff-ratio`, `--max-diff-pixels`, `--color-threshold`, `--update` |
| `lost-pixel`                | [Lost Pixel](#lost-pixel)                                                 | the project root                                       | `--max-diff-ratio` (its `threshold`), `--update`                         |
| `loki`                      | [Loki](#loki)                                                             | the project root                                       | `--configurations chrome.laptop,chrome.iphone7`                          |
| `allure`                    | [Allure results](#allure-results)                                         | the results folder, `allure-results` by default        | `--max-diff-ratio`, `--max-diff-pixels`, `--color-threshold`             |
| `ctrf`                      | [CTRF reports](#ctrf-reports)                                             | the CTRF report                                        | `--lenient`                                                              |

A tool that is not in the table converts with a few lines of script when it leaves a baseline and, on failure, an actual and a diff image: see [plain image files](#plain-image-files) and, for anything else, [Write your own converter](https://visual-regression.dev/manifest/write-a-converter).

The flags are the options of the converters, described [for each tool](#converting-from-other-tools): the limits are what your tool was configured with, because the files it leaves behind do not say. A flag the tool does not take is refused. Everything else a converter accepts (`baselineDir`, `snapshotPathTemplate`, `runner`, ...) goes into `--options` as a JSON object, which is merged over what the flags set:

```bash
npx visual-regression-manifest convert lost-pixel --options '{"baselineDir":"shots/baseline"}'
```

A report has to lie inside the project root. The command exits with 1 and prints the reason when it cannot convert.

### Exporting

`export` goes the other way and writes a manifest as a report other tools read:

```bash
# an Allure results folder, for `allure generate`
npx visual-regression-manifest export allure visual-regression-manifest.json

# a JUnit XML report, for the test tab of your CI
npx visual-regression-manifest export junit visual-regression-manifest.json -o reports/visual.xml
```

| Format   | Writes                                                    | `-o` default                  |
| -------- | --------------------------------------------------------- | ----------------------------- |
| `allure` | [Allure results](#allure), next to the ones in the folder | `allure-results`              |
| `junit`  | one [JUnit XML](#junit-xml) file                          | `visual-regression-junit.xml` |

Both write into the current directory unless `-o` says otherwise. The Allure export reads the images from where the manifest's paths point, starting at the directory of the manifest file; when the images are somewhere else (a manifest downloaded without them), `-p, --project-root <dir>` says which directory the paths resolve against. The JUnit export reads no images and takes no `-p`; its options (`name`, `attachmentPaths`) go into `--options` as a JSON object.

## Converting from other tools

For a tool that writes no manifest, a converter builds one from what the tool leaves behind: a JSON report, folders of images, or both. Each section below says what to run, what the converter reads and what the tool's output cannot tell it. The limits (`maxDiffRatio`, `colorThreshold`) are what your tool was configured with; its files rarely say, so you pass them as options. A converter names `comparison.engine` only when the tool's documentation settles it (pixelmatch for Playwright, cypress-visual-regression and cypress-image-diff-js, Resemble.js for BackstopJS, your `diffingEngine` for Loki) and never states a version, which no report carries. The same converters run from the [command line](#command-line) without a script.

> [!NOTE]
> Every converter except Loki's is tested against the real tool in the repository's [`examples/converters`](https://github.com/visual-regression/visual-regression/tree/main/examples/converters): the tool records baselines, one comparison is made to fail, one baseline is removed, and the converted manifest is checked against the files the tool left behind. Loki's converter is tested against its documented folder layout.

### Playwright's `toHaveScreenshot`

Run with the JSON reporter and convert the report:

```bash
npx playwright test --reporter=json > report.json
```

```ts
import fs from 'fs';
import {
  fromPlaywrightReport,
  writeManifestFile,
} from 'visual-regression-manifest';

const manifest = fromPlaywrightReport(
  JSON.parse(fs.readFileSync('report.json', 'utf8')),
  {
    projectRoot: process.cwd(), // the report's rootDir is your testDir, not the project
    maxDiffRatio: 0.01, // your maxDiffPixelRatio; or maxDiffPixels: 100, converted with each image's size
    // colorThreshold: 0.2, // your pixelmatch `threshold` (colorMetric defaults to 'yiq')
    // the report carries none of these, so they come from your config
    // snapshotPathTemplate / snapshotDir: only when changed in playwright.config
    // browsers: { chromium: { name: 'chromium', version: '130' } } for the browser versions in `target.browser`
  },
);
writeManifestFile(
  'test-results/visual-regression-manifest.playwright.json',
  manifest,
);
```

Only comparisons that left a trace can be recovered: `failed` (expected, actual and diff attachments), `created` (the written baseline and the actual) and `missing-baseline` (with `updateSnapshots: 'none'` nothing is attached, the entry comes from the error naming the file). A passing `toHaveScreenshot` leaves no trace in the report, and of a retried test only the last attempt counts. Baseline paths are computed from the snapshot path template because the report only lists the copies in `test-results`; the diff ratio is parsed from the assertion message.

### Vitest's `toMatchScreenshot`

Vitest (browser mode) keeps references in `__screenshots__/<test file>/` next to the tests and writes `<name>-actual-<browser>-<platform>.png` and `<name>-diff-...png` under `.vitest/attachments/<test file dir>/<test file>/` at the project root for failed comparisons. The converter scans the project for both:

```ts
import { fromVitestScreenshots } from 'visual-regression-manifest';

const manifest = fromVitestScreenshots({
  projectRoot: process.cwd(),
  maxDiffRatio: 0.01, // your allowedMismatchedPixelRatio; or maxDiffPixels for allowedMismatchedPixels
  // colorThreshold: 0.2, // your comparatorOptions.threshold (Vitest's `pixelmatch` comparator)
  // roots: ['src', 'tests'], screenshotsDirName, attachmentsDir: when changed
});
```

A reference without attachments passed, attachments without a reference are `missing-baseline` (on CI Vitest writes no reference but a `<name>-reference-...png` attachment; elsewhere it writes the reference, and the files look like a passed comparison), and the browser and platform are read off the file name (`button-chromium-darwin`).

### jest-image-snapshot and cypress-image-snapshot

Baselines are `<id>.png` in `__image_snapshots__/`, where `<id>` is your `customSnapshotIdentifier` or `<test file>-<test name>-<n>-snap`; failures leave `<id>-diff.png` (a baseline | diff | received composite unless `onlyDiff`) in `__image_snapshots__/__diff_output__/`, plus `<id>-received.png` in `__image_snapshots__/__received_output__/` when `storeReceivedOnFailure` is on:

```ts
import { fromJestImageSnapshots } from 'visual-regression-manifest';

const manifest = fromJestImageSnapshots({
  projectRoot: process.cwd(),
  runner: { name: 'cypress' }, // for cypress-image-snapshot; defaults to jest
  maxDiffRatio: 0.01, // your failureThreshold with failureThresholdType 'percent'; or maxDiffPixels with 'pixel'
  // colorThreshold: 0.1, // your customDiffConfig.threshold
  // snapshotsDirName, diffDirName, receivedDirName, snapshotPostfix, diffPostfix, receivedPostfix: when customized
});
```

The received image is the entry's `actual` when it exists; the diff composite is the entry's `diff` image either way. A trailing `-snap` is dropped from the entry name.

cypress-image-snapshot keeps one folder per spec file under `cypress/snapshots/` (next to Cypress's screenshots folder), with `<name>.snap.png` baselines and `__diff_output__/<name>.diff.png` diffs; point the converter at that folder:

```ts
const manifest = fromJestImageSnapshots({
  projectRoot: process.cwd(),
  runner: { name: 'cypress' },
  snapshotsDir: 'cypress/snapshots',
  snapshotPostfix: '.snap',
  diffPostfix: '.diff',
});
```

The spec folder becomes the entry's test file.

### cypress-visual-regression

Reads the `base`, `actual` and `diff` folders (`cypress/snapshots/...` by default), nested by spec file; the actual screenshots sit below the spec prefix Cypress adds, which the converter matches to the base images:

```ts
import { fromCypressVisualRegression } from 'visual-regression-manifest';

const manifest = fromCypressVisualRegression({
  projectRoot: process.cwd(),
  maxDiffRatio: 0.05, // your errorThreshold; or maxDiffPixels when it counts pixels
  // baseDirectory, actualDirectory, diffDirectory, generateDiff: when changed
});
```

Cypress writes an actual image for every comparison, so a diff image is what marks a failure (`visualRegressionGenerateDiff: 'fail'`, the default); pass `generateDiff` when the run used another mode.

### cypress-image-diff-js

The plugin keeps `baseline/`, `comparison/` and `diff/` folders under `<ROOT_DIR>/cypress-image-diff-screenshots/` and, with `JSON_REPORT` in its config (on by default), writes a JSON report per run into `<ROOT_DIR>/cypress-image-diff-html-report/` (`report_<date>.json`, or `<FILENAME>.json`):

```ts
import fs from 'fs';
import { fromCypressImageDiff } from 'visual-regression-manifest';

const manifest = fromCypressImageDiff(
  JSON.parse(
    fs.readFileSync('cypress-image-diff-html-report/report.json', 'utf8'),
  ),
  {
    projectRoot: process.cwd(), // the report's paths are relative to the Cypress working directory
    // colorThreshold: 0.1, // your COMPARISON_OPTIONS.threshold (pixelmatch; the plugin's default)
    // reportDir, screenshotsDir: when the report was moved or ROOT_DIR is set
  },
);
```

One entry per `compareSnapshot`, named after the screenshot (`<spec name>-<name>` unless `exactName` or a `nameTemplate` was used), in the spec that took it; the report's browser becomes the run's `target.browser` and its Cypress version the `runner` version. The plugin's "percentage" is the square root of the share of differing pixels, and so is its `testThreshold`; the converter squares both back into `diffRatio` and `maxDiffRatio` and keeps the plugin's own numbers under `extra.cypressImageDiff`. The report leaves a path empty when the file did not exist, so the converter derives it from the folder layout. A failed test without a baseline is `missing-baseline` (`FAIL_ON_MISSING_BASELINE`); by default the plugin copies the comparison to the baseline instead and the test passes.

### BackstopJS

With `"report": ["json"]` BackstopJS writes `backstop_data/json_report/jsonReport.json`. Its paths are relative to that directory:

```ts
import fs from 'fs';
import { fromBackstopReport } from 'visual-regression-manifest';

const manifest = fromBackstopReport(
  JSON.parse(
    fs.readFileSync('backstop_data/json_report/jsonReport.json', 'utf8'),
  ),
  { projectRoot: process.cwd() }, // reportDir: when json_report was moved
);
```

One entry per scenario and viewport (`titlePath: [label, viewportLabel]`, `variant: viewportLabel`), the mismatch percentage as `diffRatio`, `misMatchThreshold` as `maxDiffRatio`, a `Reference file not found` error as `missing-baseline`, and the scenario's `url`, `selector` and the raw `diff` block under `extra.backstop`.

### Roborazzi

`compareRoborazzi*` and `recordRoborazzi*` write `build/test-results/roborazzi/<variant>/results-summary.json` with absolute paths:

```ts
import fs from 'fs';
import { fromRoborazziResults } from 'visual-regression-manifest';

const manifest = fromRoborazziResults(
  JSON.parse(
    fs.readFileSync(
      'build/test-results/roborazzi/debug/results-summary.json',
      'utf8',
    ),
  ),
  { projectRoot: process.cwd(), maxDiffRatio: 0.01 }, // your changeThreshold
);
```

`changed` is `failed` (with `diff_percentage` as the ratio and the `_compare` composite as the diff image), `added` is `missing-baseline`, `unchanged` is `passed` and `recorded` is `updated`. The run carries an emulated Android `target` and its entries a `robolectric` renderer; `context_data` lands under `extra.roborazzi`.

### reg-cli and reg-suit

reg-cli compares a folder of actual images with a folder of expected ones and writes a JSON report (`-J`, `reg.json` by default) listing the items by file name; reg-suit runs it under the hood:

```bash
npx reg-cli actual expected diff -J reg.json
```

```ts
import fs from 'fs';
import { fromRegCli } from 'visual-regression-manifest';

const manifest = fromRegCli(JSON.parse(fs.readFileSync('reg.json', 'utf8')), {
  projectRoot: process.cwd(),
  // the report carries no ratios and no thresholds, so they come from your options
  maxDiffRatio: 0.01, // your --thresholdRate; or maxDiffPixels for --thresholdPixel
  // colorThreshold: 0.1, // your --matchingThreshold (pixelmatch)
  // reportDir: when reg.json was moved; actualDir, expectedDir, diffDir: when the report names URLs (--urlPrefix)
  // update: true, // the run was -U
});
```

The report's folders are relative to the report file. `failedItems` are `failed` with the diff image from the diff folder, `newItems` (an actual image with no expected one) are `missing-baseline`, `passedItems` are `passed`; after a `-U` run, which copies the failed and new actuals over the expected images, pass `update: true` to get `updated` and `created` instead. `deletedItems`, expected images with no actual, have no entry, as the manifest has no status for a baseline nothing was compared against; they are listed under `extra.regCli.deletedItems` on the manifest. Entries are named by the item path without its extension, so nested folders stay apart.

### Lost Pixel

In its `generateOnly` mode Lost Pixel keeps `.lostpixel/baseline/`, `.lostpixel/current/` (emptied and rewritten on every run) and `.lostpixel/difference/` (one image per shot over its threshold). Run it with `LOST_PIXEL_GENERATE_META=true` to also get `.lostpixel/current/meta.json`, every comparison's pixel difference and verdict:

```ts
import { fromLostPixel } from 'visual-regression-manifest';

const manifest = fromLostPixel({
  projectRoot: process.cwd(),
  threshold: 0, // your `threshold`: a 0..1 share of the pixels, or a pixel count from 1 up
  // update: true, // the run was `lost-pixel update`
  // baselineDir, currentDir, differenceDir: your imagePathBaseline/Current/Difference, when changed
  // meta: 'path/to/meta.json' or false: when it was moved, or to ignore one
});
```

A current image without a baseline is `missing-baseline`; with a baseline, `meta.json` decides between `passed` and `failed` (and carries the `diffRatio`), or without it the difference image does. After `lost-pixel update`, which writes the baselines of changed and new shots, pass `update: true`: a changed shot is `updated` and a shot missing from `meta.json` (it had no baseline to compare against) is `created`; without the meta file a created baseline looks like a passed shot. A baseline with no current image was not shot in this run and gets no entry (listed under `extra.lostPixel.baselinesWithoutShot`). The breakpoint and browser labels Lost Pixel puts in file names (`home__[w320px|chromium]`) become the entry's `variant` and `target.browser`.

### Loki

Loki keeps `.loki/reference/`, `.loki/current/` and `.loki/difference/` with one `<configuration>_<kind>_<story>.png` per story and configuration, and writes no report:

```ts
import { fromLoki } from 'visual-regression-manifest';

const manifest = fromLoki({
  projectRoot: process.cwd(),
  configurations: ['chrome.laptop', 'chrome.iphone7'], // the keys of your loki `configurations`
  // tolerance: 2.3, // your chromeTolerance (pixelmatch's color threshold, in percent)
  // diffingEngine: 'looks-same', // when not pixelmatch, whose limit is "no differing pixel" (maxDiffRatio 0)
  // referenceDir, currentDir, differenceDir: when changed
});
```

A current image with a difference image is `failed`, without one `passed`, and without a reference `missing-baseline` (`requireReference`, Loki's default on CI; elsewhere it writes the reference and the story passes). A reference with no current image was not shot in this run and gets no entry; those files are listed under `extra.loki.referencesWithoutShot`. Entries are named after the files; a recognized configuration becomes the `variant`. File names follow the slug of Loki's default `fileNameFormatter` (checked against its source, not against a run); a custom formatter needs no `configurations`, the entries just get no `variant`. Loki needs Storybook plus Chrome, which the converter examples do not drive, so this converter is tested against the documented layout and not against a real run.

### Allure results

`fromAllureResults` reads an Allure results folder and makes one entry per image diff attachment, the attachment Allure's adapters write for a screenshot comparison and the [Allure export](#allure) of this package writes too. The attachment is the same in every Allure adapter, whatever the framework and language; the converter is run against the results of `allure-playwright` only:

```ts
import { fromAllureResults } from 'visual-regression-manifest';

const manifest = fromAllureResults({
  projectRoot: process.cwd(),
  resultsDir: 'allure-results', // the default
  maxDiffRatio: 0.01, // what your tool was configured with
});
```

Allure keeps the images inside the attachment, and a manifest lists image files, so this converter, unlike the others, writes files: the images go into `visual-regression-images` inside the results folder (`imagesDir` to put them elsewhere in the project). The manifest's baseline is that copy, not the file your tool compares against: the manifest is good for reviewing a run, not for approving one.

A diff without an expected image is `missing-baseline`; any other is `failed`, or `passed` when the test passed; a `visualRegression.status` label wins over both. The variant is the `variant` parameter, else the test's parameters joined (a Playwright project, a browser). Only the last attempt of a retried test is converted. Allure records no diff ratio: it is `0` unless a `diffRatio` parameter says otherwise. A comparison that left no image diff attachment (a passing one, mostly) has no entry, and the test file is not known. That also holds for results `writeAllureResults` wrote: reading them back keeps the names, statuses, ratios and variants of the entries that have an actual image, and nothing else.

### CTRF reports

`fromCtrf` reads a [CTRF](https://ctrf.io) report. One made by [`toCtrf`](#ctrf) converts back without loss; with `lenient` the visual tests of other reporters convert too:

```ts
import fs from 'fs';
import { fromCtrf } from 'visual-regression-manifest';

const manifest = fromCtrf(
  JSON.parse(fs.readFileSync('ctrf-report.json', 'utf8')),
  { lenient: true, projectRoot: process.cwd() }, // both only for reports `toCtrf` did not write; projectRoot is where the manifest will be written
);
```

A report made by `toCtrf` comes back as the manifest it was made from, apart from the entry order, which is re-sorted, and the summary, which is recomputed. Its paths stay relative to the directory of the manifest it was made from, so write the manifest there (or pass it through `rebaseManifest`). From a report of another reporter (`{ lenient: true, projectRoot }`), the converter takes the three images from attachments named or tagged `baseline`/`expected`, `actual` and `diff`, and the status from `rawStatus` or from which images exist; absolute paths become relative to `projectRoot`, the directory the manifest will be written into (a report with an absolute path and no `projectRoot` is refused); one outside it is left out with a warning (`onWarning`, default `process.emitWarning`) and a test whose baseline is outside is skipped. A test without a baseline attachment has no entry, and a baseline the run just wrote looks like a failed comparison: a plain CTRF report cannot tell them apart.

### Plain image files

For any tool that leaves a baseline and, on failure, an actual and a diff image next to it:

```ts
import { fromImageTriples } from 'visual-regression-manifest';

const manifest = fromImageTriples({
  projectRoot: process.cwd(),
  runner: { name: 'my-tool' },
  triples: baselines.map((baseline) => ({ baseline })), // actual/diff default to `.actual`/`.diff` siblings
});
```

The status is inferred from which files exist (`inferStatus`), image sizes are read from the PNG headers, and every field can be given explicitly (`actual`, `diff`, `name`, `testFile`, `titlePath`, `status`, `diffRatio`, ...).

## Exporting to CTRF, Allure and JUnit XML

A manifest exports to the reports other tools already read. A CTRF report keeps everything and converts back. Allure results show each comparison in Allure's image diff view. JUnit XML reaches the test tab of most CI systems and keeps the least. The Allure and JUnit exports also run from the [command line](#exporting).

> [!NOTE]
> The Allure export is tested against the real `allure generate` in the repository's [`examples/converters`](https://github.com/visual-regression/visual-regression/tree/main/examples/converters). The JUnit export is not tested against a CI system.

### CTRF

[CTRF](https://ctrf.io) is the test results format a growing number of reporters write and CI integrations read (PR summaries, Slack messages, dashboards). A manifest becomes a CTRF report with one test of `type: "visual"` per entry, named after the screenshot, with the baseline, actual and diff images as attachments and everything CTRF has no field for under `extra.visualRegression`:

```ts
import fs from 'fs';
import { readManifestFile, toCtrf, fromCtrf } from 'visual-regression-manifest';

const manifest = readManifestFile('visual-regression-manifest.json');
fs.writeFileSync('ctrf-report.json', JSON.stringify(toCtrf(manifest), null, 2));

// and back: a report made by `toCtrf` converts without loss
const same = fromCtrf(JSON.parse(fs.readFileSync('ctrf-report.json', 'utf8')));
```

| manifest                                                                                                        | CTRF                                                                                           |
| --------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `tool`                                                                                                          | `results.tool`, `generatedBy`                                                                  |
| `createdAt`, `updatedAt`                                                                                        | `summary.start`, `summary.stop`, `timestamp`                                                   |
| `summary`                                                                                                       | `summary.tests/passed/failed` (via the [status table](#statuses)); verbatim in `summary.extra` |
| `ci.commit`, `branchName`, `repositoryName`, `repositoryUrl`, `buildId`, `buildName`, `buildNumber`, `buildUrl` | `environment.<same name>`; `ci.buildId` also as the root `runId`                               |
| `host.os.name`, `release`, `version`                                                                            | `environment.osPlatform`, `osRelease`, `osVersion`                                             |
| the rest of `ci` and `host`                                                                                     | `environment.extra.visualRegression.{ci, host}`                                                |
| `tool.config`                                                                                                   | `results.tool.extra.visualRegression.config`                                                   |
| `specVersion`, `projectDir`, `runner`, `target`                                                                 | `results.extra.visualRegression`                                                               |
| entry `name`, `test.titlePath`, `test.filePath`, `message`, `duration`, `test.retry`                            | `test.name`, `suite`, `filePath`, `message`, `duration`, `retries`                             |
| `status`                                                                                                        | `test.status` (via the [status table](#statuses)) and `test.rawStatus` (verbatim)              |
| `recordedAt`                                                                                                    | `test.stop` (and `start` when `duration` is known)                                             |
| the effective `target.browser`, `target.device.model`                                                           | `test.browser`, `test.device`                                                                  |
| `images.baseline/actual/diff`, `attachments`                                                                    | `test.attachments[]`, with `extra.visualRegression.role`, sizes and hashes on the images       |
| `test`, `comparison`, `images`, `hashes`, `variant`, `renderer`, `target`, `subject`, ...                       | `test.extra.visualRegression`                                                                  |
| any other `extra` namespace                                                                                     | the same namespace on the CTRF object                                                          |

Reading a CTRF report back is [`fromCtrf`](#ctrf-reports).

### Allure

[Allure Report](https://allurereport.org) shows a screenshot comparison in its own view (expected, actual, diff, overlay, side by side) when a test carries an image diff attachment. A manifest becomes an Allure results folder with one test per entry:

```ts
import {
  readManifestFile,
  writeAllureResults,
} from 'visual-regression-manifest';

const manifest = readManifestFile('visual-regression-manifest.json');
writeAllureResults('allure-results', manifest);
// then: npx allure generate allure-results
```

| manifest                                                                                                                                | Allure result                                                                                                              |
| --------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| entry `name`                                                                                                                            | `name`, the last part of `fullName`                                                                                        |
| `status`                                                                                                                                | `status`: `failed` and `missing-baseline` are `failed`, the rest `passed`; verbatim in the `visualRegression.status` label |
| `message`                                                                                                                               | `statusDetails.message`                                                                                                    |
| `test.filePath`, `test.titlePath`                                                                                                       | the `parentSuite`, `suite` and `subSuite` labels, `titlePath`                                                              |
| `images` of an entry with an actual image                                                                                               | one `application/vnd.allure.image.diff` attachment holding the images (the actual image alone when there is no baseline)   |
| the baseline of an entry without an actual image, `attachments`                                                                         | plain attachments, copied into the folder                                                                                  |
| `variant`                                                                                                                               | the `variant` parameter                                                                                                    |
| `comparison.diffRatio`, `maxDiffRatio`, `colorThreshold`, `colorMetric`, the browser, the OS and the viewport of the effective `target` | parameters left out of the test's history                                                                                  |
| `recordedAt`, `duration`                                                                                                                | `stop`, `start`                                                                                                            |
| `runner.name`, when the manifest names a runner                                                                                         | the `framework` label                                                                                                      |

The images are embedded in the attachment, so the results folder stands on its own. The files are added to whatever results the folder holds, and an entry always gets the same file names: exporting a run again overwrites its own files, but the files of entries that are gone stay until you empty the folder. `toAllureResults` gives the same files in memory, all at once; use `writeAllureResults` for a run with many or large images.

The manifest says which files are read (its paths, resolved against the directory it was read from), so export a manifest only when you trust where it comes from. The export reads regular files inside the repository that directory is in (by the manifest's `projectDir`, else by the closest `.git`), without one inside the working directory when the manifest is in it, else inside that directory alone (`boundaryDirOf`), and nothing else: a file that cannot be read, is not an image where one is due, or lies outside (by its path or through a link) is left out with a warning (`onWarning`, default `process.emitWarning`). The option `projectRoot` names the directory the paths resolve against when the images are not where the manifest file is; a manifest that was not read with `readManifestFile` (parsed JSON, a copy) needs it, and is refused without it. Everything else in the manifest (hashes, renderer, CI, the tool's configuration) has no place in Allure results and is not written.

Reading an Allure results folder is [`fromAllureResults`](#allure-results).

### JUnit XML

Most CI systems read JUnit XML: the test tabs of GitLab and Jenkins, pull request annotations, flaky test dashboards. `toJUnit` gives a manifest as one report with a `<testsuite>` per test file and a `<testcase>` per entry:

```ts
import fs from 'fs';
import { readManifestFile, toJUnit } from 'visual-regression-manifest';

const manifest = readManifestFile('visual-regression-manifest.json');
fs.writeFileSync('visual-regression-junit.xml', toJUnit(manifest));
```

`failed` and `missing-baseline` entries carry a `<failure>` with the entry's message (or one made from the diff ratio and the limit); every other status passes. JUnit XML has no place for a comparison, so this export loses most of it, and a manifest cannot be read back from the report:

- The status, the diff ratio, the limit and the variant are `<properties>` of the test case (`visualRegression.status`, ...), which most readers ignore.
- The images are `[[ATTACHMENT|path]]` lines in `<system-out>`, the convention GitLab and the Jenkins JUnit Attachments plugin read. The diff comes first, then the actual image, then the baseline, and nothing says which is which. A reader copies the files these lines name, so a path that leaves the project is never written.
- The test cases carry `<properties>` and a `file` attribute, which lenient readers accept and a strict JUnit schema does not.

`attachmentPaths` chooses the paths: `'repository'` (the default) writes them relative to the repository root, which GitLab expects, and as the manifest has them when it has no `projectDir`; `'absolute'` writes them under the directory the manifest was read from (or the `projectRoot` option), which Jenkins expects; `false` leaves the lines out. `name` names the root `<testsuites>` (default: the manifest's `tool.name`). An entry without a test goes into a suite named after the runner, or after the tool when the manifest names no runner.

## Writing manifests

Test-runner integrations use `ManifestWriter`: a builder bound to a file that rewrites it atomically on every change. For runs with thousands of screenshots pass `{ writeDelayMs: 200 }` as the third argument to coalesce the rewrites; pending changes are written on `flush()` and when the process exits (not if it is killed outright, which is why the default is `0`). A `passed` entry never lists `.actual` or `.diff` files, even when leftovers of an earlier run sit next to it, and test files are recorded normalized (`./a.spec.ts` and `a.spec.ts` are one file).

```ts
import {
  ManifestWriter,
  getManifestFileName,
} from 'visual-regression-manifest';

const writer = new ManifestWriter(
  `output/${getManifestFileName('my-runner')}`,
  {
    projectRoot: process.cwd(), // what the paths you record are relative to; not written into the file
    tool: { name: 'my-visual-plugin', version: '1.0.0' }, // what writes the file
    // ...and its configuration, verbatim: tool: { ..., config: { maxDiffRatio: 0.01 } }
    runner: { name: 'my-runner', version: '2.0.0' }, // what runs the tests; what only it knows goes under `extra`
    target: {
      os: { name: process.platform },
      browser: { name: 'chromium', version: '130' },
      viewport: { width: 1280, height: 720 },
    }, // what the screenshots of this run show
    // host, ci and projectDir are detected (GitHub Actions, GitLab CI, the closest .git) unless given
  },
);

writer.record({
  actualPath: 'shots/home.actual.png', // also the key: recording it again replaces the entry
  baselinePath: 'shots/home.png',
  // diffPath defaults to the `.diff` sibling; pass `null` when you write none
  testFile: 'e2e/home.spec.ts',
  titlePath: ['home', 'renders'],
  retry: 0, // a retry replaces the entries of the earlier attempts of that test
  status: 'failed',
  diffRatio: 0.02,
  maxDiffRatio: 0.01, // or leave it out when you do not know it
  colorThreshold: 0.1, // pixelmatch's per-pixel tolerance...
  colorMetric: 'yiq', // ...and the scale it is on
  engine: { name: 'pixelmatch', version: '7.1.0' }, // what compared the images, when you know
  engineOptions: { includeAA: true }, // its other settings, written as `comparison.options`
  baselineWritten: false,
  duration: 840,
  actualSize: { width: 780, height: 1688 },
  target: { viewport: { width: 390, height: 844, density: 2 } }, // only what differs from the run's
  attachments: [
    { name: 'trace', contentType: 'application/zip', path: 'trace.zip' },
  ],
  message: '2% of pixels differ',
});
writer.approve({ actualPath: 'shots/home.actual.png' }); // after moving the actual over the baseline
writer.dropTestFile('e2e/home.spec.ts'); // before re-running a file in an interactive runner
writer.reset(); // start of a run: forget everything, delete the file
```

`ManifestBuilder` is the same without the file (`toJSON()` gives the manifest), and `writeManifestFile` is the atomic write on its own. The paths you record are absolute or relative to `projectRoot`; the writer turns them into paths relative to the directory of its file, wherever that is. A builder does the same for `manifestDir`, the directory the manifest will be written into (default: `projectRoot`), and `writeManifestFile` refuses a manifest whose paths are relative to another directory than the one it is asked to write into: `rebaseManifest(manifest, fromDir, toDir)` rewrites the paths for the new place. The writer `null`s images that do not exist, hashes the ones that do, derives a `native` renderer from the browser of the entry's effective target, keeps `summary` up to date and sorts entries by test file and name.

## Reading manifests

A consumer (a PR bot, a review page, an approval tool) starts from files: one manifest, or every manifest below a folder such as an unpacked CI artifact.

```ts
import {
  readManifestFiles,
  readManifestFile,
  parseManifest,
  ManifestParseError,
} from 'visual-regression-manifest';

// every manifest below a directory (an unpacked CI artifact), sorted by path
const found = readManifestFiles('artifacts/test');
// -> [{ file: '.../visual-regression-manifest.e2e.json', manifest: {...} }, ...]

// one file
const manifest = readManifestFile(
  'cypress/screenshots/visual-regression-manifest.e2e.json',
);

// already-parsed JSON from anywhere (a zip entry, an HTTP body)
try {
  const manifest = parseManifest(
    json,
    'test.zip:visual-regression-manifest.e2e.json',
  );
} catch (error) {
  if (error instanceof ManifestParseError)
    console.error(error.message, error.issues);
}
```

`parseManifest` validates against the shipped schema with a small built-in interpreter (cross-checked against Ajv in the test suite); `validateManifest` returns the issues without throwing and `isManifest` is the type guard. Unknown keys pass through untouched. A manifest of a format version this package does not read is refused with one issue that names both versions ([Versioning and stability](#versioning-and-stability)).

The paths of a manifest are relative to the directory of its file. `readManifestFile` and `readManifestFiles` remember that directory (`manifestDirOf(manifest)`), and the exports that read files use it. A manifest from `parseManifest` has no directory: pass `projectRoot` to those exports.

An entry states only the part of `target` that differs from the run's, so read it through `effectiveTarget`:

```ts
import { effectiveTarget } from 'visual-regression-manifest';

for (const entry of manifest.entries) {
  const target = effectiveTarget(entry, manifest);
  // target?.browser?.name, target?.viewport?.width, target?.device?.model, ...
}
```

## Merging the manifests of a run

A run usually produces several manifests. `mergeManifests` concatenates them into one list keyed by screenshot name, test file, target (OS and browser) and renderer, with a later CI attempt winning over an earlier one, and prepares what an approval tool needs:

```ts
import { mergeManifests, selectEntries } from 'visual-regression-manifest';

const run = mergeManifests(
  found.map(({ file, manifest }) => ({ manifest, label: file })),
  { headSha: pr.head.sha, buildId: workflowRun.id, repositoryName: 'acme/app' },
);

run.counts; // { passed: 40, failed: 2, 'missing-baseline': 1, created: 0, updated: 0, approved: 0 }
run.needsHuman; // the failed and missing-baseline entries
run.warnings; // manifests written for another commit/run/repository, renderer fallbacks
for (const {
  entry,
  target, // the entry's effective target
  repoPaths,
  keyHash,
  unapprovableReason,
  collidesWith,
} of run.needsHuman) {
  // repoPaths: baseline/actual/diff relative to the repository root, from the manifest's `projectDir`
  // (`null` when they escape it); `projectRootHint` is the `projectDir` of a manifest that has none
  // keyHash: a short stable id for buttons and commands
  // collidesWith: other entries writing the same baseline file (two targets, one path)
}

// `/approve-visuals home_#0 "about_#0 (darwin / chrome)"`
const { entries, unknown } = selectEntries(run, { names: ['home_#0'] });
```

Any object with a `manifest` property is a source; extra properties (an artifact id, a zip path) come back on `MergedEntry.source` with their type.

## Library API

Everything is exported from the package root; the schema is also at `visual-regression-manifest/schema.json`.

| export                                                                                                                                                                                                                                        | purpose                                                                    |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| `manifestSchema`, `./schema.json`                                                                                                                                                                                                             | the JSON Schema                                                            |
| `Manifest`, `ManifestEntry`, `ManifestStatus`, `ManifestCi`, `ManifestRunner`, ...                                                                                                                                                            | the types                                                                  |
| `MANIFEST_REPORT_FORMAT`, `MANIFEST_SPEC_VERSION`, `MANIFEST_FILE_PREFIX`, `MANIFEST_FILE_GLOB`, `getManifestFileName`, `isManifestFileName`, `IMAGE_SUFFIX`                                                                                  | the format's constants and naming conventions                              |
| `MANIFEST_STATUSES`, `NEEDS_HUMAN_STATUSES`, `needsHuman`, `summarize`, `countByStatus`                                                                                                                                                       | status vocabulary and counts                                               |
| `parseManifest`, `parseManifestJson`, `validateManifest`, `isManifest`, `ManifestParseError`, `validateAgainst`, `specVersionMismatch`                                                                                                        | validation                                                                 |
| `readManifestFile`, `readManifestFiles`, `findManifestFiles`, `manifestDirOf`, `boundaryDirOf`                                                                                                                                                | files, the directory a manifest was read from, how far its paths may reach |
| `effectiveTarget`                                                                                                                                                                                                                             | the target of an entry: the run's, with what the entry states over it      |
| `mergeManifests`, `selectEntries`, `entryKey`, `keyHash`, `targetLabel`, `rendererLabel`                                                                                                                                                      | merging                                                                    |
| `projectDirInRepo`, `detectProjectDir`, `toRepoPath`, `toProjectRelative`, `resolveInProject`, `isSafeRelativePath`, `toPosix`, `rebaseManifest`                                                                                              | path helpers for writers and approval tools                                |
| `ManifestWriter`, `ManifestBuilder`, `writeManifestFile`, `createManifestHeader`, `DEFAULT_TOOL`                                                                                                                                              | writing                                                                    |
| `detectHost`, `nativeRenderer`, `hashesOf`, `compareEntries`, `nameFromImagePath`, `actualSiblingOf`, `baselineSiblingOf`, `diffSiblingOf`                                                                                                    | what the writer fills in, for code that builds entries itself              |
| `detectCi`                                                                                                                                                                                                                                    | the `ci` block from environment variables (GitHub Actions, GitLab CI)      |
| `maxRatioFrom`, `entryLimits`                                                                                                                                                                                                                 | a ratio and a pixel-count limit as one `maxDiffRatio`                      |
| `readPngSize`                                                                                                                                                                                                                                 | width and height from a PNG header                                         |
| `fromPlaywrightReport`, `fromVitestScreenshots`, `fromJestImageSnapshots`, `fromCypressVisualRegression`, `fromCypressImageDiff`, `fromBackstopReport`, `fromRoborazziResults`, `fromRegCli`, `fromLostPixel`, `fromLoki`, `fromImageTriples` | [converters from other tools](#converting-from-other-tools)                |
| `inferStatus`, `parseVitestScreenshotName`, `lokiSlug`, `DEFAULT_SNAPSHOT_PATH_TEMPLATE`                                                                                                                                                      | helpers of those converters                                                |
| `toCtrf`, `fromCtrf`, `toCtrfStatus`, `EXTRA_NAMESPACE`                                                                                                                                                                                       | [CTRF](#ctrf)                                                              |
| `toAllureResults`, `writeAllureResults`, `fromAllureResults`, `toAllureStatus`, `ALLURE_IMAGE_DIFF_TYPE`, `ALLURE_STATUS_LABEL`                                                                                                               | [Allure results](#allure)                                                  |
| `toJUnit`                                                                                                                                                                                                                                     | [JUnit XML](#junit-xml)                                                    |

## Status and contributing

The manifest is a proposed standard, not an official one: an open, MIT-licensed format with a JSON Schema, this reference library and converters, maintained by the [pixsame](https://pixsame.com) team in the [visual-regression](https://github.com/visual-regression/visual-regression) repository and meant to stay useful to every visual regression tool.

- The format is at `1.0.0-beta.3`, a pre-release: see [Versioning and stability](#versioning-and-stability).
- The pixsame Cypress plugin writes it; for other tools this package [converts](#converting-from-other-tools) their output.
- It is built on CTRF, which has no fields for a screenshot comparison yet. The proposal to add them upstream is drafted in [`docs/ctrf-proposal.md`](https://github.com/visual-regression/visual-regression/blob/main/packages/visual-regression-manifest/docs/ctrf-proposal.md).

Changes to the format, converters for your tool's output and corrections are welcome as an issue or a pull request. [CONTRIBUTING](https://github.com/visual-regression/visual-regression/blob/main/CONTRIBUTING.md) has the conventions, and [Write your own converter](https://visual-regression.dev/manifest/write-a-converter) walks through adding a tool.

## License

MIT
