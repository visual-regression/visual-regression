import { createHash } from 'crypto';
import fs from 'fs';
import path from 'path';
import {
  boundaryDirOf,
  isSafeRelativePath,
  mergeManifests,
  readManifestFile,
  selectEntries,
  summarize,
  writeManifestFile,
  type Manifest,
  type ManifestEntry,
  type MergedEntry,
} from 'visual-regression-manifest';

export type ApproveOptions = {
  /** Manifest files to read (the run may have several). */
  manifests: string[];
  /**
   * A repository to apply the manifest's paths to, when the images are not
   * where the manifest is (a manifest downloaded from CI, applied to a local
   * checkout). By default the paths resolve against the directory of each
   * manifest file.
   */
  repoRoot?: string;
  /** Every entry that needs a human (default), or entries by name (`name` or `name (platform label)`). */
  names?: string[];
  /** Only entries of this test file (as the manifest has it). */
  testFile?: string;
  /** Approve although the baseline or the actual file changed since the run. */
  force?: boolean;
  /** Report what would happen without touching any file. */
  dryRun?: boolean;
};

export type Skipped = { entry: ManifestEntry; reason: string };

export type ApproveResult = {
  approved: ManifestEntry[];
  skipped: Skipped[];
  /**
   * Baseline files written: what to commit. Relative to the repository root
   * (`repoRoot`, else the one the manifest is in), and without one to the
   * working directory when the manifest is in it, else to the manifest's
   * directory.
   */
  files: string[];
  warnings: string[];
  unknown: string[];
};

const sha256 = (file: string) =>
  createHash('sha256').update(fs.readFileSync(file)).digest('hex');

type Located = {
  /** The directory the manifest's paths resolve against. */
  base: string;
  /** Nothing outside this directory is read, written or deleted; `files` are relative to it. */
  boundary: string;
};

const posixRelative = (from: string, to: string) =>
  path.relative(from, to).split(path.sep).join('/');

/**
 * Where the files of the manifest read from `dir` are. By default where the
 * manifest lies: its paths resolve against its own directory. With
 * `repoRoot`, in that repository: at the manifest's `projectDir`, else where
 * the manifest file lies below that root; `undefined` when neither says
 * where, as approve would otherwise rewrite files in a tree the caller did
 * not point it at.
 */
const locate = (
  manifest: Manifest,
  dir: string,
  repoRoot: string | undefined,
): Located | undefined => {
  if (repoRoot === undefined) {
    return { base: dir, boundary: boundaryDirOf(manifest, dir) };
  }
  const below = posixRelative(repoRoot, dir);
  const projectDir =
    manifest.projectDir ??
    (below === '' || isSafeRelativePath(below) ? below : undefined);
  return projectDir === undefined
    ? undefined
    : { base: path.join(repoRoot, projectDir), boundary: repoRoot };
};

const isWithin = (boundary: string, file: string) => {
  const relative = path.relative(boundary, file);
  return (
    relative !== '..' &&
    !relative.startsWith(`..${path.sep}`) &&
    !path.isAbsolute(relative)
  );
};

/**
 * Applies the approvals of a run: copies each selected entry's actual image
 * over its baseline, deletes the actual and diff files and rewrites the
 * entry in its manifest as `approved`. Works on any manifest.
 */
export const approve = ({
  manifests,
  repoRoot,
  names,
  testFile,
  force = false,
  dryRun = false,
}: ApproveOptions): ApproveResult => {
  const root = repoRoot === undefined ? undefined : path.resolve(repoRoot);
  const sources = manifests.map((file) => {
    const original = readManifestFile(file);
    const located = locate(original, path.dirname(path.resolve(file)), root);
    return {
      file,
      label: file,
      located,
      original,
      // merged by where its files really are, so that what is out of reach is told apart
      manifest: located
        ? {
            ...original,
            projectDir: posixRelative(located.boundary, located.base),
          }
        : original,
    };
  });
  const run = mergeManifests(sources);
  const picked = selectEntries(run, names ? { names } : 'all');
  const explicit = names !== undefined;
  const chosen = testFile
    ? picked.entries.filter((m) => m.entry.test?.filePath === testFile)
    : picked.entries;

  const result: ApproveResult = {
    approved: [],
    skipped: [],
    files: [],
    warnings: run.warnings,
    unknown: picked.unknown,
  };
  const changed = new Set<(typeof sources)[number]>();

  const skip = (m: MergedEntry<(typeof sources)[number]>, reason: string) =>
    result.skipped.push({ entry: m.entry, reason });

  for (const m of chosen) {
    const { entry, source } = m;
    if (m.unapprovableReason) {
      skip(
        m,
        m.unapprovableReason.includes('outside the repository')
          ? `cannot be approved: ${m.unapprovableReason} (${source.located?.boundary ?? root}); run approve from a directory that holds the manifest and its images, or inside their repository`
          : `cannot be approved: ${m.unapprovableReason}`,
      );
      continue;
    }
    if (!explicit && m.collidesWith.length > 0) {
      skip(m, 'writes the same baseline as another entry; name one to approve');
      continue;
    }
    const { located } = source;
    if (!located) {
      skip(
        m,
        `the manifest ${source.file} is outside the repository root ${root} and does not say where it belongs in it (no \`projectDir\`); leave --repo-root out to approve the files next to the manifest`,
      );
      continue;
    }
    const { base, boundary } = located;
    if (!entry.images.actual.path) {
      skip(m, 'the run kept no actual image for it');
      continue;
    }
    const resolve = (relative: string | null) => {
      // an absolute path in a manifest is never followed
      if (relative === null || /^([\\/]|[a-zA-Z]:)|\\/.test(relative)) {
        return null;
      }
      const file = path.resolve(base, relative);
      return isWithin(boundary, file) ? file : null;
    };
    const actual = resolve(entry.images.actual.path);
    const baseline = resolve(entry.images.baseline.path);
    if (!actual || !baseline) {
      skip(m, 'its paths are outside the repository');
      continue;
    }
    const diff = resolve(entry.images.diff.path);

    if (!fs.existsSync(actual)) {
      skip(m, 'the actual image is gone');
      continue;
    }
    if (!force) {
      if (entry.hashes?.actual && entry.hashes.actual !== sha256(actual)) {
        skip(m, 'the actual image changed since the run (stale)');
        continue;
      }
      const baselineNow = fs.existsSync(baseline)
        ? sha256(baseline)
        : undefined;
      // a manifest without hashes says nothing about the baseline, except
      // that a missing one must still be missing
      const expected = entry.hashes?.baseline;
      const stale =
        entry.status === 'missing-baseline'
          ? baselineNow !== undefined
          : expected !== undefined && baselineNow !== expected;
      if (stale) {
        skip(m, 'the baseline changed since the run (stale)');
        continue;
      }
    }

    if (!dryRun) {
      fs.mkdirSync(path.dirname(baseline), { recursive: true });
      fs.copyFileSync(actual, baseline);
      fs.rmSync(actual, { force: true });
      if (diff) fs.rmSync(diff, { force: true });
      Object.assign(entry, {
        status: 'approved',
        images: {
          // the approved screenshot is the baseline now, with its size
          baseline: {
            ...entry.images.baseline,
            width: entry.images.actual.width ?? entry.images.baseline.width,
            height: entry.images.actual.height ?? entry.images.baseline.height,
          },
          actual: { path: null },
          diff: { path: null },
        },
        baselineWritten: true,
        recordedAt: new Date().toISOString(),
        hashes: { baseline: sha256(baseline) },
        message: 'Baseline image was replaced with the approved screenshot.',
      } satisfies Partial<ManifestEntry>);
      changed.add(source);
    }
    result.approved.push(entry);
    result.files.push(posixRelative(boundary, baseline));
  }

  for (const { file, original } of changed) {
    original.summary = summarize(original.entries);
    original.updatedAt = new Date().toISOString();
    writeManifestFile(file, original);
  }
  return result;
};
