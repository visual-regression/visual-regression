import fs from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import { entry, manifest, tmpDir } from '../__tests__/helpers';
import { ManifestBuilder } from './builder';
import {
  baseDirOf,
  boundaryDirOf,
  manifestDirOf,
  rebaseManifest,
} from './location';
import { readManifestFile } from './reader';
import { ManifestWriter, writeManifestFile } from './writer';

const record = (builder: ManifestBuilder) =>
  builder.record({
    actualPath: 'shots/home.actual.png',
    baselinePath: 'shots/home.png',
    testFile: 'e2e/home.spec.ts',
    status: 'failed',
  });

describe('where a manifest is', () => {
  it('is known for one read from a file or made by a builder, and for no other object', async () => {
    const root = await tmpDir();
    const file = path.join(root, 'run', 'manifest.json');
    writeManifestFile(file, manifest());
    const read = readManifestFile(file);
    expect(manifestDirOf(read)).toBe(path.join(root, 'run'));
    expect(baseDirOf(read, undefined)).toBe(path.join(root, 'run'));
    expect(baseDirOf(read, '/given')).toBe('/given');

    const built = new ManifestBuilder({ projectRoot: root, ci: null }).toJSON();
    expect(manifestDirOf(built)).toBe(root);

    const copy = { ...read };
    expect(manifestDirOf(copy)).toBeUndefined();
    expect(() => baseDirOf(copy, undefined, 'baseDir')).toThrow(
      /Read it with `readManifestFile` or pass `baseDir`$/,
    );
  });

  it('a builder writes paths relative to manifestDir and no absolute path', async () => {
    const root = await tmpDir();
    fs.mkdirSync(path.join(root, '.git'));
    const builder = new ManifestBuilder({
      projectRoot: path.join(root, 'apps', 'web'),
      manifestDir: path.join(root, 'apps', 'web', 'reports'),
      ci: null,
      env: {},
    });
    record(builder);
    const json = builder.toJSON();
    expect(json.projectDir).toBe('apps/web/reports');
    expect(json.entries[0].images.baseline.path).toBe('../shots/home.png');
    expect(json.entries[0].test?.filePath).toBe('../e2e/home.spec.ts');
    expect(JSON.stringify({ ...json, host: null })).not.toContain(root);
  });

  it('projectDir is detected, given, or left out', async () => {
    const root = await tmpDir();
    const header = (more: object) =>
      new ManifestBuilder({ projectRoot: root, ci: null, env: {}, ...more })
        .header;
    expect(header({})).not.toHaveProperty('projectDir');
    expect(header({ projectDir: 'apps/web' }).projectDir).toBe('apps/web');
    fs.mkdirSync(path.join(root, '.git'));
    expect(header({}).projectDir).toBe('');
    expect(header({ projectDir: null })).not.toHaveProperty('projectDir');
  });

  it('a writer makes the paths relative to the directory of its file', async () => {
    const root = await tmpDir();
    const file = path.join(root, 'out', 'run', 'manifest.json');
    const writer = new ManifestWriter(file, { projectRoot: root, ci: null });
    record(writer);
    writer.flush();
    const read = readManifestFile(file);
    expect(read.entries[0].images.baseline.path).toBe('../../shots/home.png');
    expect(read).not.toHaveProperty('projectRoot');
  });

  it('refuses to write a manifest into a directory its paths are not relative to', async () => {
    const root = await tmpDir();
    const builder = new ManifestBuilder({ projectRoot: root, ci: null });
    record(builder);
    const json = builder.toJSON();
    const elsewhere = path.join(root, 'out', 'manifest.json');
    expect(() => writeManifestFile(elsewhere, json)).toThrow(
      /relative to .* and it is being written into .*out/,
    );
    writeManifestFile(
      elsewhere,
      rebaseManifest(json, root, path.dirname(elsewhere)),
    );
    expect(readManifestFile(elsewhere).entries[0].images.baseline.path).toBe(
      '../shots/home.png',
    );
  });
});

describe('rebaseManifest', () => {
  const run = manifest(
    [
      entry({
        attachments: [
          { name: 'trace', contentType: 'application/zip', path: 'out/t.zip' },
        ],
      }),
    ],
    {
      projectDir: 'apps/web',
      runner: { name: 'cypress', specs: ['e2e/a.cy.ts'], configFile: 'c.ts' },
    },
  );

  it('rewrites every path and projectDir for the new directory', () => {
    const moved = rebaseManifest(run, '/r/apps/web', '/r/apps/web/reports');
    expect(moved.projectDir).toBe('apps/web/reports');
    expect(moved.runner).toMatchObject({
      specs: ['../e2e/a.cy.ts'],
      configFile: '../c.ts',
    });
    const [first] = moved.entries;
    expect(first.test?.filePath).toBe(`../${run.entries[0].test?.filePath}`);
    expect(first.images.baseline.path).toBe(
      `../${run.entries[0].images.baseline.path}`,
    );
    expect(first.attachments?.[0].path).toBe('../out/t.zip');
    expect(manifestDirOf(moved)).toBe('/r/apps/web/reports');
    // and back
    expect(rebaseManifest(moved, '/r/apps/web/reports', '/r/apps/web')).toEqual(
      run,
    );
  });

  it('drops projectDir when the manifest leaves the repository', () => {
    expect(rebaseManifest(run, '/r/apps/web', '/r').projectDir).toBe('');
    expect(rebaseManifest(run, '/r/apps/web', '/tmp/x')).not.toHaveProperty(
      'projectDir',
    );
    expect(
      rebaseManifest({ ...run, projectDir: undefined }, '/a', '/a/b'),
    ).not.toHaveProperty('projectDir');
  });
});

describe('boundaryDirOf', () => {
  it('is the repository root when the directory ends with projectDir, else the directory', () => {
    expect(boundaryDirOf({ projectDir: 'apps/web' }, '/r/apps/web')).toBe('/r');
    expect(boundaryDirOf({ projectDir: '' }, '/r/apps/web')).toBe(
      '/r/apps/web',
    );
    expect(boundaryDirOf({}, '/r/apps/web')).toBe('/r/apps/web');
    // a manifest that was moved, or that lies about where it is
    expect(boundaryDirOf({ projectDir: 'a/b/c' }, '/r/apps/web')).toBe(
      '/r/apps/web',
    );
    expect(boundaryDirOf({ projectDir: '../..' }, '/r/apps/web')).toBe(
      '/r/apps/web',
    );
  });

  it('falls back to the closest .git, then to the working directory the manifest is in', async () => {
    const root = await tmpDir();
    const dir = path.join(root, 'run', 'actual');
    fs.mkdirSync(dir, { recursive: true });
    expect(boundaryDirOf({}, dir)).toBe(dir);
    expect(boundaryDirOf({}, dir, path.join(root, 'run'))).toBe(
      path.join(root, 'run'),
    );
    expect(boundaryDirOf({}, dir, path.join(root, 'other'))).toBe(dir);
    fs.mkdirSync(path.join(root, '.git'));
    expect(boundaryDirOf({}, dir, path.join(root, 'run'))).toBe(root);
    expect(boundaryDirOf({ projectDir: 'x/y' }, dir)).toBe(root);
    expect(boundaryDirOf({ projectDir: 'actual' }, dir)).toBe(
      path.join(root, 'run'),
    );
  });
});
