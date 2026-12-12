/**
 * The visual regression run manifest: a machine-readable record of every
 * screenshot comparison made during a test run, meant for the tooling that
 * runs after the tests (PR comment bots, review dashboards, approval tools).
 *
 * The shape is runner-agnostic: a field is required only when every producer
 * can know it, and whatever is the configuration of one tool lives under that
 * tool's own key (`tool.config`, `comparison.options`, an `extra`
 * namespace). Per-entry data is enough to approve a screenshot (paths) and,
 * with the run's `target`, to tell entries of different machines apart once
 * the `entries` arrays of several manifests get merged. Run-level data
 * locates the run (`ci`) and says where it ran and what it captured
 * (`host`, `runner`, `target`).
 *
 * Where a field has a CTRF (ctrf.io) equivalent it carries CTRF's name
 * (`reportFormat`, `specVersion`, `tool`, `summary`, `ci.commit`,
 * `ci.buildId`, `extra`, attachments), so a manifest converts to and from a
 * CTRF report without renaming; see `convert/ctrf.ts`.
 *
 * The normative description of the format is `schema.json` next to this file;
 * these types mirror it. Consumers must ignore keys they do not know.
 */

export type ManifestStatus =
  'passed' | 'failed' | 'missing-baseline' | 'created' | 'updated' | 'approved';

/**
 * Open metadata keyed by namespace (CTRF's `extra`); consumers ignore
 * namespaces they do not know. A tool keeps what only it understands under a
 * namespace named after itself. Conventional namespaces: `design` (`tool`,
 * `file`, `node`, `version` of a design software source) and `storybook`
 * (`args`, `globals`). `visualRegression` is reserved for the CTRF converters.
 * Not part of baseline identity.
 */
export type ManifestExtra = Record<string, Record<string, unknown>>;

/**
 * What wrote the manifest; `name`, `version` and `extra` have the shape of
 * CTRF's `tool`.
 */
export type ManifestTool = {
  name: string;
  version?: string;
  /**
   * The configuration the writer ran with, in its own vocabulary.
   */
  config?: Record<string, unknown>;
  extra?: ManifestExtra;
};

/** Counts over the entries; `needsHuman` is `failed` + `missingBaseline`. */
export type ManifestSummary = {
  entries: number;
  passed: number;
  failed: number;
  missingBaseline: number;
  created: number;
  updated: number;
  approved: number;
  needsHuman: number;
};

/** What a screenshot is a picture of, as opposed to the test that took it. */
export type ManifestSubject = {
  /** Producer's name for the thing, e.g. a Storybook story id. */
  id: string;
  /** Known values: `story`, `page`, `component`, `screen`. */
  kind?: string;
};

export type ManifestImage = {
  /** Path relative to the directory of the manifest file, `/` separators; `null` when the file no longer exists. */
  path: string | null;
  width?: number;
  height?: number;
  /** Provenance of this image, e.g. `design` for a baseline exported from a design file. */
  extra?: ManifestExtra;
};

/** Any other file of an entry (trace, video, DOM snapshot); same shape as a CTRF attachment. */
export type ManifestAttachment = {
  name: string;
  contentType: string;
  /** Relative to the directory of the manifest file, `/` separators. */
  path: string;
  attachmentId?: string;
  extra?: ManifestExtra;
};

export type ManifestBrowser = {
  name: string;
  version?: string;
  family?: string;
  headless?: boolean;
};

/**
 * The machine that ran the tests, which is not necessarily what was captured
 * (see `ManifestTarget`). `os.name` takes the values Node's
 * `process.platform` gives (`linux`, `darwin`, `win32`, ...), `os.version`
 * is the human-readable OS version and `os.release` the kernel release.
 */
export type ManifestHost = {
  os: { name: string; version?: string; release?: string };
  arch?: string;
};

/**
 * The color distance a `colorThreshold` is measured in: `yiq` is pixelmatch's
 * weighted YIQ delta (0..1), `resemble` is Resemble.js's per-channel
 * tolerance, `deltaE` is CIEDE2000.
 */
export type ManifestColorMetric = 'yiq' | 'resemble' | 'deltaE' | (string & {});

/** Which kind of renderer produced the compared pixels. */
export type ManifestRendererBackend =
  'native' | 'docker' | 'cloud' | (string & {});

/**
 * Where the pixels of a screenshot came from, as opposed to `host`, which
 * is where the test ran. Under `native` (a screenshot taken by the test
 * runner's own browser) `browser` repeats `target.browser.name`; non-browser
 * producers describe their renderer with `name` (an app, a device) instead. A Docker
 * or cloud renderer additionally reports its own version and image digest,
 * which together identify the renderer that produced a baseline.
 */
export type ManifestRenderer = {
  backend: ManifestRendererBackend;
  /** What rendered the pixels: a browser, an app or a device. */
  name?: string;
  version?: string;
  /** Browser renderers only. */
  browser?: string;
  browserVersion?: string;
  /** Version of the renderer image; absent under `native`. */
  rendererVersion?: string;
  /** Content digest of the renderer image; absent under `native`. */
  imageDigest?: string;
  /** `true` when an `auto` renderer degraded to `native`, so CI consumers can flag the run. */
  fallback?: boolean;
};

/** sha256 (hex) of the image files as they are on disk, for dedupe and cross-referencing. */
export type ManifestHashes = {
  baseline?: string;
  actual?: string;
  diff?: string;
};

/**
 * What was captured: a page in a browser, an application on a desktop, a
 * mobile device, an emulator or a remote device farm. Every key is optional.
 * The run states it once (`Manifest.target`) and an entry only what differs
 * (`ManifestEntry.target`); `effectiveTarget` merges the two.
 */
export type ManifestTarget = {
  /**
   * Known values: `browser`, `desktop`, `mobile`, `embedded`.
   */
  kind?: string;
  /**
   * Operating system the captured thing ran on, e.g. `linux`, `android`, `ios`.
   */
  os?: { name?: string; version?: string };
  arch?: string;
  /**
   * Absent for desktop and mobile applications.
   */
  browser?: ManifestBrowser;
  /**
   * In CSS pixels; `density` is the device pixel ratio.
   */
  viewport?: { width?: number; height?: number; density?: number };
  device?: {
    model?: string;
    id?: string;
    formFactor?: string;
    orientation?: string;
    /**
     * `true` for an emulator, a simulator or an emulated device profile.
     */
    emulated?: boolean;
  };
  locale?: string;
  theme?: string;
  app?: { id?: string; version?: string; build?: string };
  /**
   * Automation driver, e.g. `appium`, `xcuitest`, `espresso`, `maestro`.
   */
  driver?: string;
  [targetSpecific: string]: unknown;
};

/**
 * The diff engine that produced a `diffRatio`, e.g. pixelmatch 8.0.0.
 */
export type ManifestEngine = { name: string; version?: string };

export type ManifestEntry = {
  /** Screenshot name, equal to the baseline file stem. Unique within a run. */
  name: string;
  /**
   * The test the comparison was made in; absent when there is none or the
   * writer cannot tell which.
   */
  test?: {
    /** Test file path relative to the directory of the manifest file, `/` separators. */
    filePath: string;
    /** Describe blocks and test title, outermost first. */
    titlePath: string[];
    /**
     * Attempt index of the test, `0` for the first attempt; absent when unknown.
     */
    retry?: number;
  };
  status: ManifestStatus;
  comparison: {
    /** Share of differing pixels, 0..1. `0` when no comparison ran. */
    diffRatio: number;
    /**
     * Largest `diffRatio` the comparison accepts, 0..1. A pixel-count limit
     * is stored as a ratio of the image size. Absent when the writer does
     * not know it; `status` stays the source of truth for the outcome.
     */
    maxDiffRatio?: number;
    /** Per-pixel color tolerance the comparison used, on the scale `colorMetric` names. */
    colorThreshold?: number;
    /** Required with `colorThreshold`: the color distance `colorThreshold` is measured in. */
    colorMetric?: ManifestColorMetric;
    /**
     * What produced `diffRatio`; absent when the writer does not know it for certain.
     */
    engine?: ManifestEngine;
    /**
     * The settings the engine ran with, in the engine's own vocabulary.
     */
    options?: Record<string, unknown>;
  };
  images: {
    baseline: ManifestImage & { path: string };
    actual: ManifestImage;
    diff: Pick<ManifestImage, 'path'>;
  };
  /** Other files of the entry: a trace, a video, a DOM snapshot. */
  attachments?: ManifestAttachment[];
  /** `true` whenever the baseline file was (re)written during this run. */
  baselineWritten: boolean;
  /** ISO 8601 timestamp of when the entry was (last) written. */
  recordedAt: string;
  /** Capture plus comparison time in milliseconds, when measured. */
  duration?: number;
  /**
   * What this screenshot is a picture of, where it differs from
   * `Manifest.target`; a top-level key given here replaces the run's.
   */
  target?: ManifestTarget;
  /**
   * Producer-chosen id that tells entries of the same screenshot name apart
   * (device, OS version, density, locale, theme, project...). Part of the
   * baseline identity when merging; absent, identity falls back to
   * `target.os.name` + `target.browser.name` + renderer.
   */
  variant?: string;
  subject?: ManifestSubject;
  extra?: ManifestExtra;
  /** Where the pixels came from; absent only on entries created without a preceding comparison. */
  renderer?: ManifestRenderer;
  /** Hashes of the files listed in `images`; a key is present only when the file exists. */
  hashes?: ManifestHashes;
  /**
   * Human-readable summary, informational only; absent when the writer has
   * nothing to say.
   */
  message?: string;
};

/**
 * CI metadata detected from environment variables. `null` outside CI;
 * `provider: null` when only a generic `CI` flag is set. Keys with a CTRF
 * `environment` equivalent carry its name.
 *
 * On GitHub `pull_request` events `commit` is the synthetic merge commit; tools
 * that write to the PR branch must use `pullRequest.headSha` / `headRef`.
 */
export type ManifestCi = {
  /** `github` and `gitlab` are detected; other ids are free-form. */
  provider: 'github' | 'gitlab' | (string & {}) | null;
  /** `owner/repo` (GitHub) or `group/project` (GitLab). */
  repositoryName?: string;
  repositoryUrl?: string;
  commit?: string;
  ref?: string;
  /** Source branch when known. */
  branchName?: string;
  pullRequest?: {
    number: number;
    headSha?: string;
    headRef?: string;
    baseRef?: string;
  } | null;
  event?: string;
  /** The run or pipeline id. */
  buildId?: string;
  /** The workflow or pipeline name. */
  buildName?: string;
  buildNumber?: string;
  /** Link to the run/job page. */
  buildUrl?: string;
  runAttempt?: string;
  job?: string;
  jobId?: string;
  serverUrl?: string;
};

/**
 * What ran the tests. Only `name` is required; whatever else a runner has to
 * say goes under `extra`.
 */
export type ManifestRunner = {
  name: string;
  version?: string;
  baseUrl?: string | null;
  /** Test files of the run relative to the directory of the manifest file, when known up front. */
  specs?: string[];
  /** Config file path relative to the directory of the manifest file, `/` separators. */
  configFile?: string;
  extra?: ManifestExtra;
};

export type Manifest = {
  reportFormat: 'visual-regression-manifest';
  /**
   * Semver of the format; every change of the shape bumps it.
   */
  specVersion: string;
  /** ISO 8601, when the run started. */
  createdAt: string;
  /** ISO 8601, when the file was last written. */
  updatedAt: string;
  /**
   * Path of the directory that holds the manifest file, inside the
   * repository: `/` separators, `''` for the repository root. Absent when the
   * writer could not tell where the repository starts.
   */
  projectDir?: string;
  /**
   * The machine that ran the tests. Absent when the writer does not know it.
   */
  host?: ManifestHost;
  ci: ManifestCi | null;
  /** What wrote the manifest. */
  tool: ManifestTool;
  /**
   * What ran the tests; absent when no test runner was involved.
   */
  runner?: ManifestRunner;
  /**
   * What the screenshots are pictures of: the default for every entry.
   */
  target?: ManifestTarget;
  summary: ManifestSummary;
  entries: ManifestEntry[];
  extra?: ManifestExtra;
};

/** The run-level part of a manifest: everything but the entries, the summary and the format envelope. */
export type ManifestHeader = Omit<
  Manifest,
  'reportFormat' | 'specVersion' | 'updatedAt' | 'summary' | 'entries'
>;
