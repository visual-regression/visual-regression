import { describe, expect, it } from 'vitest';
import Ajv from 'ajv/dist/2020';
import { entry, manifest } from '../__tests__/helpers';
import schema from './schema.json';
import { validateAgainst, type JsonSchema } from './validate';

const ajv = new Ajv({ allErrors: true, validateFormats: false });
const ajvValidate = ajv.compile(schema);

const agreesWithAjv = (value: unknown) => {
  const ours = validateAgainst(schema as JsonSchema, value);
  const theirs = ajvValidate(value);
  expect(
    ours.length === 0,
    `ours: ${JSON.stringify(ours)}\najv: ${JSON.stringify(ajvValidate.errors)}`,
  ).toBe(theirs);
  return ours;
};

const withEntry = (overrides: object) =>
  manifest([{ ...entry(), ...overrides } as never]);

describe('validateAgainst (cross-checked with Ajv)', () => {
  it('accepts a full manifest, a minimal one, and unknown keys', () => {
    expect(agreesWithAjv(manifest())).toEqual([]);
    expect(
      agreesWithAjv(
        manifest([], {
          ci: null,
          tool: { name: 'x' },
          runner: undefined,
          target: undefined,
          host: { os: { name: 'linux' } },
        }),
      ),
    ).toEqual([]);
    // an entry needs no test, no target and no message
    expect(
      agreesWithAjv(
        manifest([
          {
            name: 'home',
            status: 'passed',
            comparison: { diffRatio: 0 },
            images: {
              baseline: { path: 'home.png' },
              actual: { path: null },
              diff: { path: null },
            },
            baselineWritten: false,
            recordedAt: '2026-09-22T10:00:00.000Z',
          },
        ]),
      ),
    ).toEqual([]);
    expect(agreesWithAjv({ ...manifest(), future: 1 })).toEqual([]);
    expect(
      agreesWithAjv(withEntry({ future: true, target: undefined })),
    ).toEqual([]);
    expect(
      agreesWithAjv(
        manifest([], {
          ci: { provider: null },
          tool: { name: 'x', config: { anything: ['goes'] } },
        }),
      ),
    ).toEqual([]);
    expect(
      agreesWithAjv(
        manifest([], {
          runner: { name: 'pw', extra: { playwright: { projects: ['a'] } } },
        }),
      ),
    ).toEqual([]);
  });

  it('rejects broken documents the same way Ajv does', () => {
    expect(agreesWithAjv('nope')).toEqual([
      { path: '(root)', message: 'expected object, got "nope"' },
    ]);
    expect(agreesWithAjv(null)).toHaveLength(1);
    expect(agreesWithAjv({ ...manifest(), reportFormat: 'CTRF' })).toEqual([
      {
        path: 'reportFormat',
        message: 'expected "visual-regression-manifest", got "CTRF"',
      },
    ]);
    expect(agreesWithAjv({ ...manifest(), entries: {} })).toEqual([
      { path: 'entries', message: 'expected array, got object' },
    ]);
    expect(
      agreesWithAjv({ ...manifest(), tool: { name: '', version: '1' } }),
    ).toEqual([{ path: 'tool.name', message: 'must not be empty' }]);
    const noEntries: Partial<ReturnType<typeof manifest>> = manifest();
    delete noEntries.entries;
    expect(agreesWithAjv(noEntries)).toEqual([
      { path: 'entries', message: 'is required' },
    ]);
  });

  it('checks the ci block including its nullable pull request', () => {
    expect(
      agreesWithAjv(manifest([], { ci: { provider: 5 } as never })),
    ).toEqual([
      {
        path: 'ci.provider',
        message: 'expected string or null, got 5',
      },
    ]);
    expect(
      agreesWithAjv(
        manifest([], { ci: { provider: 'github', pullRequest: null } }),
      ),
    ).toEqual([]);
    expect(
      agreesWithAjv(
        manifest([], {
          ci: { provider: 'github', pullRequest: { number: 0 } },
        }),
      ),
    ).toEqual([{ path: 'ci.pullRequest.number', message: 'must be >= 1' }]);
    expect(
      agreesWithAjv(
        manifest([], { ci: { provider: 'github', pullRequest: 7 } as never }),
      ),
    ).toEqual([
      {
        path: 'ci.pullRequest',
        message: 'does not match any allowed shape, got 7',
      },
    ]);
    expect(agreesWithAjv(manifest([], { ci: 'yes' as never }))).toEqual([
      { path: 'ci', message: 'does not match any allowed shape, got "yes"' },
    ]);
  });

  it('checks entries field by field', () => {
    expect(agreesWithAjv(withEntry({ status: 'weird' }))).toEqual([
      {
        path: 'entries.0.status',
        message:
          'expected one of "passed", "failed", "missing-baseline", "created", "updated", "approved", got "weird"',
      },
    ]);
    expect(
      agreesWithAjv(
        withEntry({ comparison: { diffRatio: 2, maxDiffRatio: 0 } }),
      ),
    ).toEqual([
      { path: 'entries.0.comparison.diffRatio', message: 'must be <= 1' },
    ]);
    expect(
      agreesWithAjv(
        withEntry({
          comparison: { diffRatio: 0, colorThreshold: 0.1 } as never,
        }),
      ),
    ).toEqual([
      {
        path: 'entries.0.comparison.colorMetric',
        message: 'is required with colorThreshold',
      },
    ]);
    expect(
      agreesWithAjv(
        withEntry({
          comparison: {
            diffRatio: 0,
            colorThreshold: 0.1,
            colorMetric: 'yiq',
          },
        }),
      ),
    ).toEqual([]);
    expect(agreesWithAjv(withEntry({ comparison: { diffRatio: 0 } }))).toEqual(
      [],
    );
    expect(
      agreesWithAjv(
        withEntry({
          images: { ...entry().images, baseline: { path: null } },
        }),
      ),
    ).toEqual([
      {
        path: 'entries.0.images.baseline.path',
        message: 'expected string, got null',
      },
    ]);
    expect(
      agreesWithAjv(
        withEntry({ test: { filePath: 'a', titlePath: 'b', retry: 0 } }),
      ),
    ).toEqual([
      { path: 'entries.0.test.titlePath', message: 'expected array, got "b"' },
    ]);
    expect(
      agreesWithAjv(
        withEntry({ test: { filePath: 'a', titlePath: [], retry: 1.5 } }),
      ),
    ).toEqual([
      { path: 'entries.0.test.retry', message: 'expected integer, got 1.5' },
    ]);
    expect(agreesWithAjv(withEntry({ hashes: { actual: 'abc' } }))).toEqual([
      {
        path: 'entries.0.hashes.actual',
        message: 'must match ^[0-9a-f]{64}$',
      },
    ]);
    expect(
      agreesWithAjv(withEntry({ renderer: { backend: 7, browser: 'x' } })),
    ).toEqual([
      {
        path: 'entries.0.renderer.backend',
        message: 'expected string, got 7',
      },
    ]);
    // non-browser producers: no browser anywhere, any backend
    expect(
      agreesWithAjv(
        withEntry({
          renderer: { backend: 'device', name: 'iPhone 16' },
          target: {
            kind: 'mobile',
            os: { name: 'ios', version: '18.2' },
            device: { model: 'iPhone 16', orientation: 'portrait' },
            viewport: { density: 3 },
          },
          variant: 'iphone16-ios18-light',
        }),
      ),
    ).toEqual([]);
    expect(
      agreesWithAjv(
        withEntry({
          comparison: {
            diffRatio: 0,
            engine: { name: 'pixelmatch', version: '8.0.0' },
            options: { threshold: 0.1, anything: { goes: true } },
          },
        }),
      ),
    ).toEqual([]);
    expect(
      agreesWithAjv(
        withEntry({
          comparison: { diffRatio: 0, engine: { version: '8.0.0' } },
        }),
      ),
    ).toEqual([
      { path: 'entries.0.comparison.engine.name', message: 'is required' },
    ]);
    expect(
      agreesWithAjv(withEntry({ target: { browser: { version: '130' } } })),
    ).toEqual([
      { path: 'entries.0.target.browser.name', message: 'is required' },
    ]);
    expect(
      agreesWithAjv(
        manifest([], { host: { os: { version: '24.04' } } as never }),
      ),
    ).toEqual([{ path: 'host.os.name', message: 'is required' }]);
    expect(agreesWithAjv(withEntry({ test: { titlePath: ['a'] } }))).toEqual([
      { path: 'entries.0.test.filePath', message: 'is required' },
    ]);
    expect(
      agreesWithAjv(withEntry({ test: { filePath: 'a', titlePath: [] } })),
    ).toEqual([]);
    expect(agreesWithAjv({ ...manifest(), createdAt: 'yesterday' })).toEqual([
      {
        path: 'createdAt',
        message: expect.stringContaining('must match'),
      },
    ]);
    expect(agreesWithAjv(withEntry({ name: '', message: 5 }))).toEqual([
      { path: 'entries.0.name', message: 'must not be empty' },
      { path: 'entries.0.message', message: 'expected string, got 5' },
    ]);
  });

  it('checks the optional subject and extra of entries and images', () => {
    const design = { design: { tool: 'figma', file: 'abc', node: '12:34' } };
    expect(
      agreesWithAjv(
        withEntry({
          subject: { id: 'button--primary', kind: 'story' },
          extra: { storybook: { args: { disabled: true } }, ...design },
          images: {
            baseline: { path: 'a.png', extra: design },
            actual: { path: null },
            diff: { path: null },
          },
        }),
      ),
    ).toEqual([]);
    expect(agreesWithAjv(withEntry({ subject: { id: '' } }))).toEqual([
      { path: 'entries.0.subject.id', message: 'must not be empty' },
    ]);
    expect(agreesWithAjv(withEntry({ subject: { kind: 'story' } }))).toEqual([
      { path: 'entries.0.subject.id', message: 'is required' },
    ]);
    expect(agreesWithAjv(withEntry({ extra: 'figma' })).length).toBe(1);
  });

  it('checks the CTRF-shaped envelope: tool, summary, attachments, duration', () => {
    expect(
      agreesWithAjv(
        manifest([], {
          tool: { name: 'x', version: '1', extra: { a: { b: 1 } } },
          extra: { team: { owner: 'web' } },
        }),
      ),
    ).toEqual([]);
    expect(agreesWithAjv({ ...manifest(), specVersion: '1.0' })).toEqual([
      {
        path: 'specVersion',
        message: 'must match ^\\d+\\.\\d+\\.\\d+(-[0-9A-Za-z.-]+)?$',
      },
    ]);
    // the schema takes any semver; which versions a reader accepts is the reader's rule
    expect(
      agreesWithAjv({ ...manifest(), specVersion: '1.0.0-beta.1' }),
    ).toEqual([]);
    expect(agreesWithAjv(manifest([], { tool: { name: '' } }))).toEqual([
      { path: 'tool.name', message: 'must not be empty' },
    ]);
    const noSummary: Partial<ReturnType<typeof manifest>> = manifest();
    delete noSummary.summary;
    expect(agreesWithAjv(noSummary)).toEqual([
      { path: 'summary', message: 'is required' },
    ]);
    expect(
      agreesWithAjv({
        ...manifest(),
        summary: { ...manifest().summary, needsHuman: -1 },
      }),
    ).toEqual([{ path: 'summary.needsHuman', message: 'must be >= 0' }]);
    expect(
      agreesWithAjv(
        withEntry({
          duration: 12,
          attachments: [
            {
              name: 'trace',
              contentType: 'application/zip',
              path: 'trace.zip',
              attachmentId: 'a1',
              extra: { playwright: { version: '1' } },
            },
          ],
        }),
      ),
    ).toEqual([]);
    expect(agreesWithAjv(withEntry({ duration: 1.5 }))).toEqual([
      { path: 'entries.0.duration', message: 'expected integer, got 1.5' },
    ]);
    expect(
      agreesWithAjv(withEntry({ attachments: [{ name: 'trace' }] })),
    ).toEqual([
      { path: 'entries.0.attachments.0.contentType', message: 'is required' },
      { path: 'entries.0.attachments.0.path', message: 'is required' },
    ]);
  });

  it('reports several issues at once', () => {
    const issues = agreesWithAjv({
      ...manifest(),
      createdAt: 1,
      runner: {},
      entries: [{}],
    });
    expect(issues.map((i) => i.path)).toEqual([
      'createdAt',
      'runner.name',
      'entries.0.name',
      'entries.0.status',
      'entries.0.comparison',
      'entries.0.images',
      'entries.0.baselineWritten',
      'entries.0.recordedAt',
    ]);
  });

  it('refuses $refs it cannot resolve', () => {
    expect(() =>
      validateAgainst({ $ref: 'https://example.com/other.json' }, {}),
    ).toThrow(/Unsupported \$ref/);
  });
});
