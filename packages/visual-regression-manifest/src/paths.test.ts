import fs from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import { manifest, tmpDir } from '../__tests__/helpers';
import {
  detectProjectDir,
  isSafeRelativePath,
  projectDirInRepo,
  resolveInProject,
  toPosix,
  toProjectRelative,
  toRepoPath,
} from './paths';

describe('path edge cases', () => {
  it('only treats a real parent traversal as leaving the checkout', () => {
    const at = (dir: string) =>
      detectProjectDir(dir, { GITHUB_ACTIONS: 'true', GITHUB_WORKSPACE: '/w' });
    expect(at('/w/..foo')).toBe('..foo');
    expect(at('/w/app')).toBe('app');
    expect(at('/w')).toBe('');
    expect(at('/x')).toBeUndefined();
    expect(at('/')).toBeUndefined();
  });

  it('finds the directory in the repository from the checkout a CI names, else from the closest .git', async () => {
    const root = await tmpDir();
    fs.mkdirSync(path.join(root, 'repo', '.git'), { recursive: true });
    fs.mkdirSync(path.join(root, 'repo', 'apps', 'web'), { recursive: true });
    const web = path.join(root, 'repo', 'apps', 'web');
    expect(detectProjectDir(web, {})).toBe('apps/web');
    expect(detectProjectDir(path.join(root, 'repo'), {})).toBe('');
    expect(detectProjectDir(root, {})).toBeUndefined();
    expect(
      detectProjectDir(web, {
        GITLAB_CI: 'true',
        CI_PROJECT_DIR: path.join(root, 'repo', 'apps'),
      }),
    ).toBe('web');
    // a checkout the directory is not in says nothing about it
    expect(
      detectProjectDir(web, { GITLAB_CI: 'true', CI_PROJECT_DIR: '/builds/x' }),
    ).toBe('apps/web');
  });

  it('does not re-root absolute paths under the project directory', () => {
    expect(toRepoPath('app', '/etc/x.png')).toBeNull();
    expect(toRepoPath('app', 'C:/x.png')).toBeNull();
    expect(toRepoPath('app', 'a/b.png')).toBe('app/a/b.png');
  });
});

describe('paths', () => {
  it('toPosix replaces the given separator only', () => {
    expect(toPosix('a\\b\\c', '\\')).toBe('a/b/c');
    expect(toPosix('a\\b', '/')).toBe('a\\b');
    expect(toPosix('a/b')).toBe('a/b');
  });

  it('resolves and relativizes against the project root', () => {
    expect(resolveInProject('/p', 'a/../b.png')).toBe('/p/b.png');
    expect(resolveInProject('/p', '/x/b.png')).toBe('/x/b.png');
    expect(toProjectRelative('/p', '/p/a/b.png')).toBe('a/b.png');
    expect(toProjectRelative('/p', '/x/b.png')).toBe('../x/b.png');
  });

  it('isSafeRelativePath', () => {
    expect(isSafeRelativePath('a/b.png')).toBe(true);
    expect(isSafeRelativePath('a/../b.png')).toBe(false);
    expect(isSafeRelativePath('/a.png')).toBe(false);
    expect(isSafeRelativePath('C:/a.png')).toBe(false);
    expect(isSafeRelativePath('a\\b.png')).toBe(false);
    expect(isSafeRelativePath('a//b.png')).toBe(false);
    expect(isSafeRelativePath('./a.png')).toBe(false);
    expect(isSafeRelativePath('')).toBe(false);
    expect(isSafeRelativePath('a\u0000.png')).toBe(false);
  });

  it('projectDirInRepo is the projectDir of the manifest, else the hint', () => {
    expect(projectDirInRepo(manifest())).toBe('');
    expect(
      projectDirInRepo(manifest([], { projectDir: 'examples/next/' })),
    ).toBe('examples/next');
    // the manifest knows better than the hint
    expect(projectDirInRepo({ projectDir: 'apps/web' }, 'other')).toBe(
      'apps/web',
    );
    expect(projectDirInRepo({}, './examples/next/')).toBe('examples/next');
    expect(projectDirInRepo({})).toBe('');
  });

  it('toRepoPath joins and refuses escapes', () => {
    expect(toRepoPath('', 'a/b.png')).toBe('a/b.png');
    expect(toRepoPath('examples/next', 'a/b.png')).toBe(
      'examples/next/a/b.png',
    );
    // a baseline folder one level up still lands inside the repository
    expect(toRepoPath('examples/next', '../shared/b.png')).toBe(
      'examples/shared/b.png',
    );
    expect(toRepoPath('', '../b.png')).toBeNull();
    expect(toRepoPath('', null)).toBeNull();
    expect(toRepoPath(null, 'a.png')).toBeNull();
  });
});
