import path from 'path';
import { gitRootOf, isWithin, toPosix } from './paths';
import type { Manifest } from './types';

// a manifest does not say where it is: the reader remembers where it read each one
const dirs = new WeakMap<object, string>();

/** Records the directory `manifest` was read from or written to; returns the manifest. */
export const rememberManifestDir = <T extends object>(
  manifest: T,
  dir: string,
): T => {
  dirs.set(manifest, path.resolve(dir));
  return manifest;
};

/**
 * The directory the paths of `manifest` are relative to: where its file was
 * read from, or the `manifestDir` of the builder that made it. `undefined`
 * for any other object (parsed JSON, a copy).
 */
export const manifestDirOf = (
  manifest: Pick<Manifest, 'entries'>,
): string | undefined => dirs.get(manifest);

/**
 * The directory the paths of `manifest` resolve against: `given`, else where
 * the manifest was read from. Throws when neither is known, because guessing
 * the working directory would read or write the wrong files.
 */
export const baseDirOf = (
  manifest: Pick<Manifest, 'entries'>,
  given: string | undefined,
  option = 'projectRoot',
): string => {
  const dir = given === undefined ? manifestDirOf(manifest) : given;
  if (dir === undefined) {
    throw new TypeError(
      `The manifest does not say where its files are: its paths are relative to the directory of the manifest file, and this manifest was not read from one. Read it with \`readManifestFile\` or pass \`${option}\``,
    );
  }
  return path.resolve(dir);
};

/**
 * The outermost directory a reader of `manifest` may take files from (or an
 * approval may write into), given the directory `baseDir` its paths resolve
 * against. A path of a manifest may start with `../`; this is how far it may
 * reach:
 *
 * - the repository root, when the manifest says where it is in one
 *   (`projectDir`) and `baseDir` ends with that path;
 * - else the closest directory above `baseDir` that holds a `.git`;
 * - else the working directory, when `baseDir` is inside it;
 * - else `baseDir` itself.
 */
export const boundaryDirOf = (
  manifest: Pick<Manifest, 'projectDir'>,
  baseDir: string,
  cwd: string = process.cwd(),
): string => {
  const base = path.resolve(baseDir);
  const segments = (manifest.projectDir ?? '').split('/').filter(Boolean);
  const named =
    manifest.projectDir !== undefined &&
    segments.every((segment) => segment !== '.' && segment !== '..');
  const root = path.resolve(base, ...segments.map(() => '..'));
  if (named && path.join(root, ...segments) === base) return root;
  return (
    gitRootOf(base) ??
    (isWithin(path.resolve(cwd), base) ? path.resolve(cwd) : base)
  );
};

/**
 * The manifest as it has to be written into `toDir` when its paths were
 * relative to `fromDir`: every path is rewritten, and `projectDir` follows
 * (dropped when `toDir` is outside the repository). The files stay where they
 * are.
 */
export const rebaseManifest = (
  manifest: Manifest,
  fromDir: string,
  toDir: string,
): Manifest => {
  const from = path.resolve(fromDir);
  const to = path.resolve(toDir);
  if (from === to) return rememberManifestDir(manifest, to);
  const move = (p: string) => toPosix(path.relative(to, path.resolve(from, p)));
  const moveImage = <T extends { path: string | null }>(image: T): T =>
    image.path === null ? image : { ...image, path: move(image.path) };
  const { projectDir: oldProjectDir, runner, ...rest } = manifest;
  const projectDir =
    oldProjectDir === undefined
      ? undefined
      : path.posix.normalize(
          path.posix.join(oldProjectDir, toPosix(path.relative(from, to))),
        );
  const inRepository =
    projectDir !== undefined &&
    projectDir !== '..' &&
    !projectDir.startsWith('../');
  return rememberManifestDir(
    {
      ...rest,
      ...(inRepository && { projectDir: projectDir === '.' ? '' : projectDir }),
      ...(runner && {
        runner: {
          ...runner,
          ...(runner.specs && { specs: runner.specs.map(move) }),
          ...(runner.configFile && { configFile: move(runner.configFile) }),
        },
      }),
      entries: manifest.entries.map((entry) => ({
        ...entry,
        ...(entry.test && {
          test: {
            ...entry.test,
            filePath: entry.test.filePath && move(entry.test.filePath),
          },
        }),
        images: {
          baseline: moveImage(entry.images.baseline),
          actual: moveImage(entry.images.actual),
          diff: moveImage(entry.images.diff),
        },
        ...(entry.attachments && {
          attachments: entry.attachments.map((a) => ({
            ...a,
            path: move(a.path),
          })),
        }),
      })),
    },
    to,
  );
};
