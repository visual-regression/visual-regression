#!/usr/bin/env node
// Consumer-side smoke test of the BUILT manifest package: resolves it the way the
// viewer does (workspace link + package `exports`), loads the cjs and esm builds and
// runs write -> read -> merge -> CTRF round trip -> convert on a sample run.
//   node smoke-dist.mjs <run-dir>     (<run-dir> from make-sample-run.mjs)
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const repo = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../../..',
);
const runDir = path.resolve(process.argv[2] ?? '');
if (!process.argv[2]) {
  console.error('usage: smoke-dist.mjs <run-dir>');
  process.exit(2);
}
const fromViewer = createRequire(
  path.join(repo, 'packages/visual-regression-viewer/package.json'),
);
const check = (name, fn) => {
  try {
    fn();
    console.log(`ok   ${name}`);
  } catch (error) {
    console.log(`FAIL ${name}: ${error.message}`);
    process.exitCode = 1;
  }
};

const cjs = fromViewer('visual-regression-manifest');
const esm = await import(
  fromViewer
    .resolve('visual-regression-manifest')
    .replace(/index\.js$/, 'index.mjs')
);
const schemaPath = fromViewer.resolve('visual-regression-manifest/schema.json');

check('exports: cjs and esm expose the same API', () => {
  assert.deepEqual(Object.keys(cjs).sort(), Object.keys(esm).sort());
  assert.ok(Object.keys(esm).length > 30);
});
check('exports: schema.json resolves and is the shipped schema', () => {
  const schema = JSON.parse(fs.readFileSync(schemaPath, 'utf8'));
  assert.equal(schema.$id, 'https://visual-regression.dev/schema/v1.json');
  assert.deepEqual(schema, esm.manifestSchema);
});

const found = esm.readManifestFiles(runDir);
check('reader: finds and validates the sample manifest', () => {
  assert.equal(found.length, 1);
  assert.deepEqual(esm.validateManifest(found[0].manifest), []);
  assert.equal(found[0].manifest.summary.needsHuman, 2);
});
check('reader: rejects a broken manifest with issues', () => {
  assert.throws(
    () => esm.parseManifest({ reportFormat: 'nope' }, 'x'),
    (e) => e instanceof esm.ManifestParseError && e.issues.length > 0,
  );
});
check(
  'reader: refuses another format version with one issue naming both',
  () => {
    // the shape of `1.0.0-beta.1`, which would fail on many fields if it were validated
    const old = {
      reportFormat: 'visual-regression-manifest',
      specVersion: '1.0.0-beta.1',
      platform: { osPlatform: 'linux', arch: 'x64' },
      options: {},
      entries: [],
    };
    const issues = esm.validateManifest(old);
    assert.equal(issues.length, 1);
    assert.equal(issues[0].path, 'specVersion');
    assert.match(issues[0].message, /1\.0\.0-beta\.1/);
    assert.ok(issues[0].message.includes(esm.MANIFEST_SPEC_VERSION));
    assert.throws(
      () =>
        esm.parseManifest({ ...found[0].manifest, specVersion: '2.0.0' }, 'x'),
      /2\.0\.0/,
    );
  },
);
check(
  'target: an entry takes the run target and replaces what it states',
  () => {
    const m = found[0].manifest;
    const own = m.entries.find((e) => e.target);
    const plain = m.entries.find((e) => !e.target);
    assert.ok(
      own && plain,
      'the sample needs an entry with and one without a target',
    );
    assert.deepEqual(esm.effectiveTarget(plain, m), m.target);
    assert.deepEqual(esm.effectiveTarget(own, m), {
      ...m.target,
      ...own.target,
    });
    assert.notDeepEqual(
      esm.effectiveTarget(own, m).viewport,
      m.target.viewport,
    );
    assert.equal(plain.comparison.engine.name, 'pixelmatch');
  },
);
check('merge: a later attempt wins, counts and needsHuman agree', () => {
  const m = found[0].manifest;
  const later = structuredClone(m);
  later.ci = { ...later.ci, runAttempt: '2' };
  later.entries.find((e) => e.status === 'failed').status = 'passed';
  const run = esm.mergeManifests([{ manifest: m }, { manifest: later }]);
  assert.ok(run.counts.passed >= 1);
  assert.ok(
    run.needsHuman.every((n) =>
      ['failed', 'missing-baseline'].includes(n.entry.status),
    ),
  );
});
check('ctrf: toCtrf -> fromCtrf is lossless on entries', () => {
  const back = esm.fromCtrf(
    JSON.parse(JSON.stringify(esm.toCtrf(found[0].manifest))),
  );
  assert.deepEqual(
    back.entries.map((e) => [e.name, e.status]),
    found[0].manifest.entries.map((e) => [e.name, e.status]),
  );
});
check(
  'allure: writeAllureResults -> fromAllureResults keeps names and statuses',
  () => {
    const m = found[0].manifest;
    const dir = path.join(runDir, 'allure-results');
    const written = esm.writeAllureResults(dir, m, { onWarning: () => {} });
    assert.equal(
      written.filter((file) => file.endsWith('-result.json')).length,
      m.entries.length,
    );
    const back = esm.fromAllureResults({ projectRoot: runDir, ci: null });
    assert.deepEqual(esm.validateManifest(back), []);
    // only an entry with an actual image gets an image diff, which is what converts back
    const paired = m.entries.filter(
      (e) =>
        e.images.actual.path &&
        fs.existsSync(path.join(runDir, e.images.actual.path)),
    );
    assert.ok(paired.length > 0);
    assert.deepEqual(
      back.entries.map((e) => [e.name, e.status]).sort(),
      paired.map((e) => [e.name, e.status]).sort(),
    );
  },
);
check(
  'paths: a run copied elsewhere reads its own images, and its manifest names no directory of this machine',
  () => {
    const copy = fs.mkdtempSync(path.join(os.tmpdir(), 'vr-moved-'));
    try {
      for (const name of fs.readdirSync(runDir)) {
        if (name === 'allure-results' || name === 'cli-project') continue;
        fs.cpSync(path.join(runDir, name), path.join(copy, name), {
          recursive: true,
        });
      }
      const file = path.join(copy, path.basename(found[0].file));
      const text = fs.readFileSync(file, 'utf8');
      assert.ok(!text.includes(runDir), 'the manifest names the run directory');
      const json = JSON.parse(text);
      assert.ok(!('projectRoot' in json) && !('workspace' in (json.ci ?? {})));
      const moved = esm.readManifestFile(file);
      assert.equal(esm.manifestDirOf(moved), copy);
      const names = (manifest) =>
        esm
          .toAllureResults(manifest, { onWarning: () => {} })
          .map((f) => `${f.name}:${f.content.length}`)
          .sort();
      assert.deepEqual(names(moved), names(found[0].manifest));
      // parsed JSON does not say where its files are
      assert.throws(() => esm.toAllureResults(json), /pass `projectRoot`/);
      assert.deepEqual(
        esm
          .toAllureResults(json, { projectRoot: copy, onWarning: () => {} })
          .map((f) => `${f.name}:${f.content.length}`)
          .sort(),
        names(moved),
      );
    } finally {
      fs.rmSync(copy, { recursive: true, force: true });
    }
  },
);
check('junit: toJUnit counts the entries that need a human as failures', () => {
  const m = found[0].manifest;
  const xml = esm.toJUnit(m);
  assert.match(
    xml,
    new RegExp(
      `<testsuites [^>]*tests="${m.summary.entries}" failures="${m.summary.needsHuman}"`,
    ),
  );
  assert.equal(xml.match(/<testcase /g).length, m.entries.length);
});
check('convert: image triples produce a valid manifest', () => {
  const m = esm.fromImageTriples({
    projectRoot: runDir,
    runner: { name: 'sample' },
    triples: [
      {
        baseline: 'e2e/__image_snapshots__/home_#0.png',
        actual: 'e2e/__image_snapshots__/home_#0.actual.png',
        diff: 'e2e/__image_snapshots__/home_#0.diff.png',
      },
    ],
  });
  assert.deepEqual(esm.validateManifest(m), []);
  assert.equal(m.entries[0].status, 'failed');
});
check('cli: the built bin converts a project and refuses a bad tool', () => {
  const pkgFile = fromViewer.resolve('visual-regression-manifest/package.json');
  const pkg = JSON.parse(fs.readFileSync(pkgFile, 'utf8'));
  const bin = path.resolve(
    path.dirname(pkgFile),
    pkg.bin['visual-regression-manifest'],
  );
  assert.ok(fs.statSync(bin).mode & 0o111, 'bin is not executable');
  const project = path.join(runDir, 'cli-project');
  const png = path.join(runDir, 'e2e/__image_snapshots__/home_#0.png');
  for (const kind of ['baseline', 'current']) {
    fs.mkdirSync(path.join(project, '.lostpixel', kind), { recursive: true });
    fs.copyFileSync(png, path.join(project, '.lostpixel', kind, 'home.png'));
  }
  const run = (...args) =>
    spawnSync(bin, args, { cwd: project, encoding: 'utf8' });
  const ok = run('convert', 'lost-pixel');
  assert.equal(ok.status, 0, ok.stderr);
  assert.match(ok.stdout, /1 comparisons, 1 passed/);
  const [{ manifest }] = cjs.readManifestFiles(project);
  assert.deepEqual(cjs.validateManifest(manifest), []);
  assert.equal(manifest.entries[0].status, 'passed');
  // written into another folder, the paths are relative to that folder
  const elsewhere = run('convert', 'lost-pixel', '-o', 'reports/run');
  assert.equal(elsewhere.status, 0, elsewhere.stderr);
  const [out] = cjs.readManifestFiles(path.join(project, 'reports'));
  assert.equal(
    out.manifest.entries[0].images.baseline.path,
    '../../.lostpixel/baseline/home.png',
  );
  assert.ok(
    fs.existsSync(
      path.resolve(
        path.dirname(out.file),
        out.manifest.entries[0].images.baseline.path,
      ),
    ),
  );
  const bad = run('convert', 'percy');
  assert.equal(bad.status, 1);
  assert.match(bad.stderr, /Unknown tool "percy"/);
  assert.equal(run('--version').stdout.trim(), pkg.version);
});
