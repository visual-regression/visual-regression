import fs from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import { manifest, tmpDir } from '../__tests__/helpers';
import { MANIFEST_SPEC_VERSION } from './constants';
import {
  findManifestFiles,
  isManifest,
  ManifestParseError,
  manifestSchema,
  parseManifest,
  parseManifestJson,
  readManifestFile,
  readManifestFiles,
  validateManifest,
} from './reader';

describe('parseManifest', () => {
  it('returns a valid manifest as-is, keeping unknown fields', () => {
    const input = { ...manifest(), extra: { future: true } };
    expect(parseManifest(input)).toBe(input);
    expect(isManifest(input)).toBe(true);
    expect(validateManifest(input)).toEqual([]);
  });

  it('throws a ManifestParseError naming the source and the first issues', () => {
    expect(() =>
      parseManifest({ ...manifest(), specVersion: 'two' }, 'x.json'),
    ).toThrow(ManifestParseError);
    expect(() => parseManifest('nope', 'test:m.json')).toThrow(
      'Invalid manifest test:m.json: (root): expected object, got "nope"',
    );
    expect(isManifest('nope')).toBe(false);
    let error: ManifestParseError | undefined;
    try {
      parseManifest({ reportFormat: 'visual-regression-manifest' });
    } catch (e) {
      error = e as ManifestParseError;
    }
    expect(error?.where).toBe('manifest');
    expect(error?.issues.length).toBeGreaterThan(5);
    expect(error?.message).toMatch(/\(\+\d+ more\)$/);
  });

  it('parses raw JSON text and reports syntax errors as issues', () => {
    expect(parseManifestJson(JSON.stringify(manifest()))).toMatchObject({
      reportFormat: 'visual-regression-manifest',
    });
    expect(() => parseManifestJson('{', 'broken.json')).toThrow(
      /Invalid manifest broken.json: \(root\): not valid JSON/,
    );
  });

  it('refuses another format version with one issue that names both versions', () => {
    // the shape `1.0.0-beta.1` had: a required `options`, `platform` for the host
    const older = {
      reportFormat: 'visual-regression-manifest',
      specVersion: '1.0.0-beta.1',
      createdAt: '2026-09-22T10:00:00.000Z',
      updatedAt: '2026-09-22T10:03:00.000Z',
      projectRoot: '/home/runner/work/r/r',
      platform: { osPlatform: 'linux', arch: 'x64' },
      ci: null,
      tool: { name: 'x' },
      options: {},
      runner: { name: 'cypress', testingType: 'e2e' },
      summary: manifest([]).summary,
      entries: [],
    };
    expect(validateManifest(older)).toEqual([
      {
        path: 'specVersion',
        message: `the manifest has the format version 1.0.0-beta.1, a pre-release, and this reader is for ${MANIFEST_SPEC_VERSION}: pre-release versions are read only by the release that wrote them`,
      },
    ]);
    expect(isManifest(older)).toBe(false);
    expect(() => parseManifest(older, 'old.json')).toThrow(
      `Invalid manifest old.json: specVersion: the manifest has the format version 1.0.0-beta.1`,
    );
    expect(validateManifest({ ...manifest(), specVersion: '2.0.0' })).toEqual([
      {
        path: 'specVersion',
        message: `the manifest has the format version 2.0.0 and this reader is for ${MANIFEST_SPEC_VERSION}: it reads major version 1 only`,
      },
    ]);
    // a stable version of the same major is read
    expect(validateManifest({ ...manifest(), specVersion: '1.4.0' })).toEqual(
      [],
    );
  });

  it('exposes the schema', () => {
    expect(manifestSchema.$id).toBe(
      'https://visual-regression.dev/schema/v1.json',
    );
  });
});

describe('files', () => {
  it('finds, sorts and parses every manifest below a directory', async () => {
    const root = await tmpDir();
    const write = (rel: string, content: unknown) => {
      const file = path.join(root, rel);
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, JSON.stringify(content));
      return file;
    };
    const e2e = write(
      'cypress/screenshots/visual-regression-manifest.e2e.json',
      manifest(),
    );
    const worker = write(
      'pw/visual-regression-manifest.playwright.w0.json',
      manifest([]),
    );
    write('node_modules/x/visual-regression-manifest.json', manifest());
    write('report.json', { not: 'a manifest' });
    write('cypress/screenshots/home.png.json', manifest());

    expect(findManifestFiles(root)).toEqual([e2e, worker]);
    expect(findManifestFiles(root, { ignore: [] })).toHaveLength(3);
    expect(readManifestFiles(root)).toEqual([
      { file: e2e, manifest: manifest() },
      { file: worker, manifest: manifest([]) },
    ]);
    expect(readManifestFile(e2e)).toEqual(manifest());
  });

  it('names the file when it is invalid', async () => {
    const root = await tmpDir();
    const file = path.join(root, 'visual-regression-manifest.json');
    fs.writeFileSync(
      file,
      JSON.stringify({ ...manifest(), specVersion: 'three' }),
    );
    expect(() => readManifestFile(file)).toThrow(
      new RegExp(`Invalid manifest .*: specVersion: must match`),
    );
  });
});
