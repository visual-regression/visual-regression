import { rememberManifestDir } from './location';
import { createHash } from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { detectCi, type EnvLike } from './ci';
import {
  IMAGE_SUFFIX,
  MANIFEST_REPORT_FORMAT,
  MANIFEST_SPEC_VERSION,
} from './constants';
import {
  compareText,
  detectProjectDir,
  resolveInProject,
  toProjectRelative,
} from './paths';
import { summarize } from './summary';
import { effectiveTarget } from './target';
import type {
  Manifest,
  ManifestAttachment,
  ManifestCi,
  ManifestColorMetric,
  ManifestEngine,
  ManifestEntry,
  ManifestExtra,
  ManifestHashes,
  ManifestHeader,
  ManifestHost,
  ManifestRenderer,
  ManifestRunner,
  ManifestStatus,
  ManifestSubject,
  ManifestTarget,
  ManifestTool,
} from './types';

export type ImageSize = { width: number; height: number };

/** `tool` of a manifest written without naming its writer: this library. */
export const DEFAULT_TOOL: ManifestTool = {
  name: 'visual-regression-manifest',
};

export type ManifestHeaderInput = {
  /**
   * The directory the relative paths you pass (images, test files,
   * attachments) are resolved against. Not written into the manifest.
   */
  projectRoot: string;
  /**
   * The directory the manifest file is written into: every path in the
   * manifest is relative to it. Defaults to `projectRoot`; `ManifestWriter`
   * uses the directory of its file.
   */
  manifestDir?: string;
  /**
   * Where `manifestDir` is inside the repository (`''` for its root),
   * recorded as the manifest's `projectDir`. Detected when absent: from the
   * checkout directory the CI provider names in `env`, else from the closest
   * `.git` above. `null` leaves it out.
   */
  projectDir?: string | null;
  /**
   * What runs the tests; leave it out when no test runner is involved.
   */
  runner?: ManifestRunner;
  /**
   * What writes the manifest (your plugin, with its version and, under
   * `config`, its configuration); defaults to this library.
   */
  tool?: ManifestTool;
  /** Defaults to the machine this runs on. */
  host?: ManifestHost;
  /**
   * What the screenshots are pictures of: the default for every entry.
   */
  target?: ManifestTarget;
  /** `null` means "not on CI"; when absent, detected from `env`. */
  ci?: ManifestCi | null;
  /** Environment to detect CI from; defaults to `process.env`. */
  env?: EnvLike;
  /** ISO 8601; defaults to now. */
  createdAt?: string;
  extra?: ManifestExtra;
};

export type ManifestEntryInput = {
  /** The `.actual` image, absolute or relative to `projectRoot`. Recording the same path again replaces the entry. */
  actualPath: string;
  /** The baseline image, absolute or relative to `projectRoot`; need not exist. */
  baselinePath: string;
  /** Defaults to the `.diff` sibling of `actualPath`; `null` when the tool writes no diff image. */
  diffPath?: string | null;
  /** Defaults to the actual file stem without `.actual`, i.e. the baseline stem. */
  name?: string;
  /** Test file, absolute or relative to `projectRoot`; empty when unknown. */
  testFile?: string;
  titlePath?: string[];
  retry?: number;
  status: ManifestStatus;
  diffRatio?: number;
  /** Largest accepted `diffRatio`, 0..1; leave out when unknown (see `maxRatioFrom` for pixel-count limits). */
  maxDiffRatio?: number;
  /** Per-pixel color tolerance; needs `colorMetric`. */
  colorThreshold?: number;
  colorMetric?: ManifestColorMetric;
  /**
   * The diff engine that measured `diffRatio`; leave it out unless you know it for certain.
   */
  engine?: ManifestEngine;
  /**
   * The settings the engine ran with, recorded as `comparison.options`.
   */
  engineOptions?: Record<string, unknown>;
  baselineWritten?: boolean;
  message?: string;
  baselineSize?: ImageSize;
  actualSize?: ImageSize;
  /**
   * What this screenshot is a picture of, where it differs from the header's `target`.
   */
  target?: ManifestTarget;
  /** Tells entries of the same screenshot name apart when manifests get merged. */
  variant?: string;
  subject?: ManifestSubject;
  extra?: ManifestExtra;
  /** Provenance of the baseline image, e.g. a `design` namespace for a design-software export. */
  baselineExtra?: ManifestExtra;
  /**
   * Defaults to a `native` renderer derived from the browser of the target.
   */
  renderer?: ManifestRenderer;
  /** ISO 8601; defaults to now. */
  recordedAt?: string;
  /** Capture plus comparison time in milliseconds. */
  duration?: number;
  /** Other files of the entry; paths absolute or relative to `projectRoot`. */
  attachments?: ManifestAttachment[];
};

export type ManifestApproveInput = {
  /** The `.actual` image that was moved over the baseline, absolute or relative to `projectRoot`. */
  actualPath: string;
  /** Defaults to `actualPath` without the `.actual` suffix. */
  baselinePath?: string;
  /** Used only when nothing was recorded for the screenshot before. */
  testFile?: string;
  message?: string;
};

export const now = () => new Date().toISOString();

/**
 * `host` of the machine this process runs on.
 */
export const detectHost = (): ManifestHost => ({
  os: { name: process.platform, version: os.version(), release: os.release() },
  arch: process.arch,
});

const compactProjectDir = (projectDir: string | undefined) =>
  projectDir === undefined ? {} : { projectDir };

const projectDirOf = (input: ManifestHeaderInput) =>
  input.projectDir === undefined
    ? detectProjectDir(
        path.resolve(input.manifestDir ?? input.projectRoot),
        input.env ?? process.env,
      )
    : (input.projectDir ?? undefined);

/**
 * Fills the defaults of a run header: timestamp, host, CI detection, where the manifest is in the repository, this library as the tool.
 */
export const createManifestHeader = (
  input: ManifestHeaderInput,
): ManifestHeader => ({
  createdAt: input.createdAt ?? now(),
  ...compactProjectDir(projectDirOf(input)),
  host: input.host ?? detectHost(),
  ci: input.ci === undefined ? detectCi(input.env ?? process.env) : input.ci,
  tool: input.tool ?? DEFAULT_TOOL,
  ...(input.runner && { runner: input.runner }),
  ...(input.target && { target: input.target }),
  ...(input.extra && { extra: input.extra }),
});

const stemOf = (file: string) => path.basename(file, path.extname(file));

/** Baseline stem of an image path: `home.actual.png` -> `home`, `home.png` -> `home`. */
export const nameFromImagePath = (file: string) => {
  const stem = stemOf(file);
  return stem.endsWith(IMAGE_SUFFIX.actual)
    ? stem.slice(0, -IMAGE_SUFFIX.actual.length)
    : stem;
};

const sibling = (file: string, suffix: string) =>
  path.join(
    path.dirname(file),
    `${nameFromImagePath(file)}${suffix}${path.extname(file)}`,
  );

/** `home.actual.png` -> `home.diff.png`; `null` when the path has no `.actual` suffix. */
export const diffSiblingOf = (actualPath: string) =>
  stemOf(actualPath).endsWith(IMAGE_SUFFIX.actual)
    ? sibling(actualPath, IMAGE_SUFFIX.diff)
    : null;

/** `home.actual.png` -> `home.png`. */
export const baselineSiblingOf = (actualPath: string) =>
  sibling(actualPath, '');

/** `home.png` -> `home.actual.png`. */
export const actualSiblingOf = (baselinePath: string) =>
  sibling(baselinePath, IMAGE_SUFFIX.actual);

const sha256 = (file: string) =>
  createHash('sha256').update(fs.readFileSync(file)).digest('hex');

/** sha256 of the files that exist; a key is present only when the file is. */
export const hashesOf = (files: {
  baseline: string;
  actual: string | null;
  diff: string | null;
}): ManifestHashes => {
  const hashes: ManifestHashes = {};
  for (const key of ['baseline', 'actual', 'diff'] as const) {
    const file = files[key];
    if (file && fs.existsSync(file)) hashes[key] = sha256(file);
  }
  return hashes;
};

/**
 * A screenshot taken by the runner's own browser: the renderer is that browser.
 */
export const nativeRenderer = (
  target: ManifestTarget | undefined,
): ManifestRenderer | undefined =>
  target?.browser && {
    backend: 'native',
    browser: target.browser.name,
    ...(target.browser.version && {
      browserVersion: target.browser.version,
    }),
  };

const sameTitlePath = (a: string[], b: string[]) =>
  a.length === b.length && a.every((part, i) => part === b[i]);

/** The order entries are written in: by test file, then name. */
export const compareEntries = (a: ManifestEntry, b: ManifestEntry) =>
  compareText(a.test?.filePath ?? '', b.test?.filePath ?? '') ||
  compareText(a.name, b.name);

/**
 * Builds a manifest in memory: one run header plus entries keyed by their
 * `.actual` path. Runner-agnostic; a test-runner integration maps its own
 * vocabulary onto `record()` and persists with `writeManifestFile()`, or uses
 * `ManifestWriter`, which does both.
 */
export class ManifestBuilder {
  readonly header: ManifestHeader;
  private readonly byActualPath = new Map<string, ManifestEntry>();

  /** The directory relative inputs are resolved against. */
  readonly projectRoot: string;
  /** The directory the manifest's paths are relative to: where its file goes. */
  readonly manifestDir: string;

  constructor(header: ManifestHeaderInput) {
    this.projectRoot = path.resolve(header.projectRoot);
    this.manifestDir = path.resolve(header.manifestDir ?? this.projectRoot);
    this.header = createManifestHeader(header);
  }

  /** Number of entries recorded so far. */
  get size() {
    return this.byActualPath.size;
  }

  private relative(absolute: string) {
    return toProjectRelative(this.manifestDir, absolute);
  }

  private existingOrNull(absolute: string | null) {
    return absolute && fs.existsSync(absolute) ? this.relative(absolute) : null;
  }

  /** `./a.spec.ts` and `a.spec.ts` are one file: identity must not depend on how a runner spells it. */
  private testFile(file: string | undefined) {
    if (!file) return '';
    return this.relative(resolveInProject(this.projectRoot, file));
  }

  /** Records one comparison. A retried test replaces the entries of its earlier attempts. */
  record(input: ManifestEntryInput): ManifestEntry {
    const actualAbs = resolveInProject(this.projectRoot, input.actualPath);
    const baselineAbs = resolveInProject(this.projectRoot, input.baselinePath);
    const diffAbs =
      input.diffPath === undefined
        ? diffSiblingOf(actualAbs)
        : input.diffPath === null
          ? null
          : resolveInProject(this.projectRoot, input.diffPath);
    // a passing comparison leaves no review images behind, so `.actual` and
    // `.diff` files found next to it are leftovers of an earlier run and must
    // not show up as part of this entry
    const passed = input.status === 'passed';
    const keptActual = passed ? null : actualAbs;
    const keptDiff = passed ? null : diffAbs;
    const filePath = this.testFile(input.testFile);
    const titlePath = input.titlePath ?? [];
    // a comparison with neither a file nor a title has no test to speak of
    const test: ManifestEntry['test'] =
      filePath || titlePath.length > 0
        ? {
            filePath,
            titlePath,
            ...(input.retry !== undefined && { retry: input.retry }),
          }
        : undefined;

    // a retried test regenerates its screenshots from scratch, so entries
    // left by an earlier attempt of the same test are stale
    // (without a known test there is nothing to tell attempts of one test
    // from other tests)
    const retry = test?.retry ?? 0;
    if (test && retry > 0) {
      for (const [key, entry] of this.byActualPath) {
        if (
          entry.test &&
          (entry.test.retry ?? 0) < retry &&
          entry.test.filePath === test.filePath &&
          sameTitlePath(entry.test.titlePath, test.titlePath)
        ) {
          this.byActualPath.delete(key);
        }
      }
    }

    const entry: ManifestEntry = {
      name: input.name ?? nameFromImagePath(actualAbs),
      test,
      status: input.status,
      comparison: {
        diffRatio: input.diffRatio ?? 0,
        ...(input.maxDiffRatio !== undefined && {
          maxDiffRatio: input.maxDiffRatio,
        }),
        ...(input.colorThreshold !== undefined &&
          input.colorMetric && {
            colorThreshold: input.colorThreshold,
            colorMetric: input.colorMetric,
          }),
        ...(input.engine && { engine: input.engine }),
        ...(input.engineOptions && { options: input.engineOptions }),
      },
      images: {
        baseline: {
          path: this.relative(baselineAbs),
          ...input.baselineSize,
          extra: input.baselineExtra,
        },
        actual: {
          path: this.existingOrNull(keptActual),
          ...(keptActual && input.actualSize),
        },
        diff: { path: this.existingOrNull(keptDiff) },
      },
      attachments: input.attachments?.map((attachment) => ({
        ...attachment,
        path: this.relative(
          resolveInProject(this.projectRoot, attachment.path),
        ),
      })),
      baselineWritten: input.baselineWritten ?? false,
      recordedAt: input.recordedAt ?? now(),
      duration: input.duration,
      target: input.target,
      variant: input.variant,
      subject: input.subject,
      extra: input.extra,
      renderer:
        input.renderer ?? nativeRenderer(effectiveTarget(input, this.header)),
      hashes: hashesOf({
        baseline: baselineAbs,
        actual: keptActual,
        diff: keptDiff,
      }),
      message: input.message,
    };
    this.byActualPath.set(actualAbs, entry);
    return entry;
  }

  /** Marks a screenshot as approved: the `.actual` image became the baseline, the diff is gone. */
  approve(input: ManifestApproveInput): ManifestEntry {
    const actualAbs = resolveInProject(this.projectRoot, input.actualPath);
    const baselineAbs = input.baselinePath
      ? resolveInProject(this.projectRoot, input.baselinePath)
      : baselineSiblingOf(actualAbs);
    const existing = this.byActualPath.get(actualAbs);
    const entry: ManifestEntry = {
      name: existing?.name ?? nameFromImagePath(actualAbs),
      test:
        existing?.test ??
        (input.testFile
          ? { filePath: this.testFile(input.testFile), titlePath: [] }
          : undefined),
      status: 'approved',
      comparison: existing?.comparison ?? { diffRatio: 0 },
      images: {
        baseline: {
          ...existing?.images.baseline,
          path: this.relative(baselineAbs),
        },
        actual: { ...existing?.images.actual, path: null },
        diff: { path: null },
      },
      baselineWritten: true,
      recordedAt: now(),
      attachments: existing?.attachments,
      target: existing?.target,
      variant: existing?.variant,
      subject: existing?.subject,
      extra: existing?.extra,
      renderer: existing?.renderer,
      // the approved `.actual` is the baseline now, so only that file exists
      hashes: hashesOf({
        baseline: baselineAbs,
        actual: actualAbs,
        diff: null,
      }),
      message:
        input.message ??
        'Baseline image was replaced with the approved screenshot.',
    };
    this.byActualPath.set(actualAbs, entry);
    return entry;
  }

  /**
   * Drops the entries of one test file, e.g. when the file is about to re-run
   * in an interactive runner that restarts its screenshot counters. Returns
   * whether anything was dropped.
   */
  dropTestFile(file: string): boolean {
    const wanted = this.testFile(file);
    let changed = false;
    for (const [key, entry] of this.byActualPath) {
      if (entry.test?.filePath === wanted) {
        this.byActualPath.delete(key);
        changed = true;
      }
    }
    return changed;
  }

  /** Forgets every entry; the header stays. */
  clear() {
    this.byActualPath.clear();
  }

  /** Entries in the order they are written. */
  entries(): ManifestEntry[] {
    return [...this.byActualPath.values()].sort(compareEntries);
  }

  /** The manifest as it would be written now. */
  toJSON(): Manifest {
    const entries = this.entries();
    const manifest: Manifest = {
      reportFormat: MANIFEST_REPORT_FORMAT,
      specVersion: MANIFEST_SPEC_VERSION,
      createdAt: this.header.createdAt,
      updatedAt: now(),
      ...compactProjectDir(this.header.projectDir),
      host: this.header.host,
      ci: this.header.ci,
      tool: this.header.tool,
      ...(this.header.runner && { runner: this.header.runner }),
      ...(this.header.target && { target: this.header.target }),
      summary: summarize(entries),
      entries,
      ...(this.header.extra && { extra: this.header.extra }),
    };
    return rememberManifestDir(manifest, this.manifestDir);
  }
}
