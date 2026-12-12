import fs from 'fs';
import path from 'path';
import { detectCheckoutDir, type EnvLike } from './ci';
import type { Manifest } from './types';

/** Code-point order: unlike `localeCompare`, the same on every host and ICU version. */
export const compareText = (a: string, b: string) =>
  a < b ? -1 : a > b ? 1 : 0;

/** `/`-separated form of a path; a no-op on POSIX. */
export const toPosix = (p: string, sep: string = path.sep) =>
  sep === '/' ? p : p.split(sep).join('/');

/** Resolves `p` against the directory `projectRoot` and returns the normalized absolute path. */
export const resolveInProject = (projectRoot: string, p: string) =>
  path.normalize(path.resolve(projectRoot, p));

/** The manifest form of an absolute path: relative to `dir` (the directory of the manifest file), `/` separators (may start with `../`). */
export const toProjectRelative = (dir: string, absolute: string) =>
  toPosix(path.relative(dir, absolute));

/** POSIX, relative, no `..`, `.` or empty segments, no drive letters, backslashes or NUL. */
export const isSafeRelativePath = (p: string) => {
  if (!p || p.includes('\u0000') || p.includes('\\')) return false;
  if (p.startsWith('/') || /^[a-zA-Z]:/.test(p)) return false;
  return p.split('/').every((seg) => seg !== '' && seg !== '.' && seg !== '..');
};

const stripSlashes = (p: string) => p.replace(/\\/g, '/').replace(/\/+$/, '');

/** Whether `dir` is `root` or lies below it. */
export const isWithin = (root: string, dir: string) => {
  const rel = path.relative(root, dir);
  return (
    rel !== '..' && !rel.startsWith(`..${path.sep}`) && !path.isAbsolute(rel)
  );
};

/** The closest directory at or above `dir` that holds a `.git`. */
export const gitRootOf = (dir: string): string | undefined => {
  for (let current = dir; ; current = path.dirname(current)) {
    // a directory in a clone, a file in a worktree or a submodule
    if (fs.existsSync(path.join(current, '.git'))) return current;
    if (path.dirname(current) === current) return undefined;
  }
};

/**
 * Where `dir` is inside its repository, as a manifest's `projectDir`: `/`
 * separators, `''` for the repository root. The repository is the checkout
 * directory the CI provider names in `env` when `dir` lies in it, else the
 * closest directory above `dir` that holds a `.git`. `undefined` when neither
 * is found.
 */
export const detectProjectDir = (
  dir: string,
  env: EnvLike = process.env,
): string | undefined => {
  const absolute = path.resolve(dir);
  const checkout = detectCheckoutDir(env);
  const root =
    checkout && isWithin(path.resolve(checkout), absolute)
      ? path.resolve(checkout)
      : gitRootOf(absolute);
  return root === undefined
    ? undefined
    : toPosix(path.relative(root, absolute));
};

/**
 * Directory of the manifest inside the repository (`''` for the root): its
 * `projectDir`, else `hint` for a manifest that does not say.
 */
export const projectDirInRepo = (
  manifest: Pick<Manifest, 'projectDir'>,
  hint = '',
): string => stripSlashes(manifest.projectDir ?? hint).replace(/^\.?\/+/, '');

/** Turns a path of a manifest into a repository-relative one, or `null` when it escapes the repository. */
export const toRepoPath = (
  projectDir: string | null,
  p: string | null,
): string | null => {
  if (p === null || projectDir === null) return null;
  // manifest paths are relative to the manifest; an absolute one must not be re-rooted
  if (path.posix.isAbsolute(p) || /^[a-zA-Z]:/.test(p)) return null;
  const joined = path.posix.normalize(projectDir ? `${projectDir}/${p}` : p);
  return isSafeRelativePath(joined) ? joined : null;
};
