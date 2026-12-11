#!/usr/bin/env node
/**
 * Generates the manifest documentation from the package itself, so the site
 * can never drift from `visual-regression-manifest`:
 *
 * - `public/schema/v1.json` is a copy of the package's `src/schema.json`
 *   (the schema's `$id` points at that URL).
 * - `content/5.manifest/<nn>.<slug>.md` pages are the `##` sections of the
 *   package README named in `PAGES`, one page each, with the HTML header and
 *   the table of contents stripped and the links rewritten to site paths.
 * - `content/5.manifest/<nn>.schema.md` is a field-by-field reference built
 *   from the schema.
 * - `app/generated/manifest.json` is the list of converters and export
 *   formats, read from the package's command-line registry and its exports.
 *   `ManifestConverters.vue` renders it wherever the tools are listed.
 *
 * The README is hand-written, so the script also checks it against the code
 * and fails when the two disagree (a tool missing from the command-line
 * table, a flag the tool does not take, an export the Library API leaves out,
 * a link to a heading that does not exist).
 *
 * Generated pages carry `generated: true` in their frontmatter and a
 * two-digit prefix without a zero (hand-written pages are `1.` and `<n>0.`,
 * which `.gitignore` relies on). They are deleted and rewritten on every run.
 * Runs before `nuxt dev` and `nuxt generate`.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const site = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pkg = path.resolve(site, '../../packages/visual-regression-manifest');
const readme = fs.readFileSync(path.join(pkg, 'README.md'), 'utf8');
const schema = JSON.parse(
  fs.readFileSync(path.join(pkg, 'src', 'schema.json'), 'utf8'),
);
const contentDir = path.join(site, 'content', '5.manifest');
const SITE_URL = 'https://visual-regression.dev';

// README `##` section -> page, in the order of the sidebar. `description` is
// the page's lead, meta description and search snippet; `nav` is a shorter
// title for the sidebar. Hand-written pages sit at `1.` (overview) and `20.`
// (write your own converter).
const PAGES = [
  {
    heading: 'The format',
    file: '11.format',
    title: 'The format',
    description:
      'What a manifest contains: an annotated example, the six statuses, the limits, the rules for writers and readers, and how the format is versioned.',
    icon: 'i-lucide-file-code',
  },
  {
    heading: 'Command line',
    file: '12.command-line',
    title: 'Command line',
    description:
      "Convert a tool's output into a manifest, or export a manifest to Allure results or JUnit XML, with npx and no script.",
    icon: 'i-lucide-terminal',
  },
  {
    heading: 'Converting from other tools',
    file: '13.converting',
    title: 'From other tools',
    description:
      "How each supported tool's output becomes a manifest: what to run, what the converter reads and which options it needs.",
    icon: 'i-lucide-arrow-left-right',
  },
  {
    heading: 'Exporting to CTRF, Allure and JUnit XML',
    file: '14.exporting',
    title: 'Exporting (CTRF, Allure, JUnit)',
    nav: 'Exporting',
    description:
      'Turn a manifest into a CTRF report, Allure results or JUnit XML, and what each of them keeps.',
    icon: 'i-lucide-file-output',
  },
  {
    heading: 'Writing manifests',
    file: '15.writing',
    title: 'Writing manifests',
    description:
      'Write a manifest from your own test-runner integration with ManifestWriter or ManifestBuilder.',
    icon: 'i-lucide-pencil-line',
  },
  {
    heading: 'Reading manifests',
    file: '16.reading',
    title: 'Reading manifests',
    description:
      'Find, parse and validate the manifests of a run, from a folder, a file or JSON you already hold.',
    icon: 'i-lucide-book-open-check',
  },
  {
    heading: 'Merging the manifests of a run',
    file: '17.merging',
    title: 'Merging the manifests of a run',
    nav: 'Merging manifests',
    description:
      'Combine the manifests of several machines, workers and CI attempts into one run that an approval tool can act on.',
    icon: 'i-lucide-merge',
  },
  {
    heading: 'Library API',
    file: '21.reference',
    title: 'Library API',
    description:
      'Every export of the visual-regression-manifest package, grouped by purpose.',
    icon: 'i-lucide-list',
  },
  {
    heading: 'Status and contributing',
    file: '23.status',
    title: 'Status and contributing',
    description:
      'Who maintains the manifest, how far along it is, and how to propose a change or add your tool.',
    icon: 'i-lucide-git-pull-request',
  },
];
const SCHEMA_PAGE = {
  file: '22.schema',
  title: 'Schema fields',
  description:
    'Every field of the manifest with its type and meaning, generated from the JSON Schema at /schema/v1.json.',
  icon: 'i-lucide-braces',
};
const CONVERTING = 'Converting from other tools';
const EXPORTING = 'Exporting to CTRF, Allure and JUnit XML';

const slugOf = (file) => file.replace(/^\d+\./, '');
const fail = (message) => {
  throw new Error(`sync-manifest: ${message}`);
};

// GitHub's heading anchors, which is also what the site gives a heading
const anchorOf = (heading) =>
  heading
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s_-]/gu, '')
    .replace(/\s/g, '-');

// the lines of a text, each with a flag saying whether it belongs to a code fence
const linesOf = (text) => {
  let fenced = false;
  return text.split('\n').map((line) => {
    const fence = line.startsWith('```');
    if (fence) fenced = !fenced;
    return { line, code: fenced || fence };
  });
};

// `##` sections of the README: `{ heading, body, subs: [{ heading, body }] }`
const sections = (() => {
  const result = [];
  for (const { line, code } of linesOf(readme)) {
    const h2 = !code && /^## (.+)$/.exec(line);
    const h3 = !code && /^### (.+)$/.exec(line);
    if (h2) result.push({ heading: h2[1].trim(), lines: [], subs: [] });
    else if (result.length) {
      const section = result.at(-1);
      section.lines.push(line);
      if (h3) section.subs.push({ heading: h3[1].trim(), lines: [] });
      else section.subs.at(-1)?.lines.push(line);
    }
  }
  return result.map(({ heading, lines, subs }) => ({
    heading,
    body: lines.join('\n').trim(),
    subs: subs.map((sub) => ({
      heading: sub.heading,
      body: sub.lines.join('\n').trim(),
    })),
  }));
})();
const sectionOf = (heading) =>
  sections.find((section) => section.heading === heading) ??
  fail(`the README has no "## ${heading}" section`);

// 1. the schema, at the URL its `$id` names
const schemaOut = path.join(site, 'public', 'schema', 'v1.json');
fs.mkdirSync(path.dirname(schemaOut), { recursive: true });
fs.writeFileSync(schemaOut, JSON.stringify(schema, null, 2) + '\n');

// 2. drop stale generated pages
for (const file of fs.readdirSync(contentDir)) {
  const full = path.join(contentDir, file);
  if (
    file.endsWith('.md') &&
    /^---\n(?:.*\n)*?generated: true\n/.test(fs.readFileSync(full, 'utf8'))
  ) {
    fs.unlinkSync(full);
  }
}

// 3. README sections -> pages
const linkByAnchor = new Map();
for (const page of PAGES) {
  const to = `/manifest/${slugOf(page.file)}`;
  const add = (anchor, link) => {
    if (linkByAnchor.has(anchor))
      fail(`two README headings share the anchor #${anchor}`);
    linkByAnchor.set(anchor, link);
  };
  add(anchorOf(page.heading), to);
  for (const sub of sectionOf(page.heading).subs)
    add(anchorOf(sub.heading), `${to}#${anchorOf(sub.heading)}`);
}

const frontmatter = (fields) =>
  '---\n' +
  Object.entries(fields)
    .map(([k, v]) =>
      typeof v === 'object'
        ? `${k}:\n` +
          Object.entries(v)
            .map(([kk, vv]) => `  ${kk}: ${vv}`)
            .join('\n')
        : `${k}: ${JSON.stringify(v)}`,
    )
    .join('\n') +
  '\n---\n\n';

const toSiteLink = (anchor, page) => {
  const link = linkByAnchor.get(anchor);
  if (!link) fail(`the README links to #${anchor}, which no page has`);
  const own = `/manifest/${slugOf(page.file)}`;
  // a link inside the page keeps the reader on it
  return link.startsWith(`${own}#`) ? link.slice(own.length) : link;
};

// a README section as a page body
const toPage = (body, page) => {
  const out = [];
  let note = false;
  for (const { line, code } of linesOf(body)) {
    if (code) {
      out.push(line);
      continue;
    }
    // GitHub's `> [!NOTE]` block -> the site's note
    if (/^> \[!NOTE\]\s*$/.test(line)) {
      note = true;
      out.push('::note');
      continue;
    }
    if (note && !line.startsWith('>')) {
      note = false;
      out.push('::');
    }
    out.push(
      (note ? line.replace(/^> ?/, '') : line)
        .replace(/\]\(#([^)]+)\)/g, (_, a) => `](${toSiteLink(a, page)})`)
        .replace(
          new RegExp(`\\]\\(${SITE_URL}(/[^)]*)?\\)`, 'g'),
          (_, to) => `](${to ?? '/'})`,
        )
        // one level of heading down: sections become pages
        .replace(/^###(#*) /, '##$1 '),
    );
  }
  if (note) out.push('::');
  return out.join('\n').trim() + '\n';
};

for (const page of PAGES) {
  fs.writeFileSync(
    path.join(contentDir, `${page.file}.md`),
    frontmatter({
      title: page.title,
      description: page.description,
      generated: true,
      navigation: {
        icon: page.icon,
        ...(page.nav && { title: page.nav }),
      },
    }) + toPage(sectionOf(page.heading).body, page),
  );
}

// 4. the converters, from the package's own registry
const bundle = await build({
  stdin: {
    contents: [
      `export * as api from './src/index';`,
      `export { TOOLS, FLAG_NAMES } from './src/cli/convert';`,
      `export { FORMATS } from './src/cli/export';`,
    ].join('\n'),
    resolveDir: pkg,
    loader: 'ts',
  },
  bundle: true,
  write: false,
  platform: 'node',
  format: 'esm',
  logLevel: 'silent',
});
const { api, TOOLS, FLAG_NAMES, FORMATS } = await import(
  `data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].contents).toString('base64')}`
);

const converting = sectionOf(CONVERTING);
const commandLine = sectionOf('Command line');
const converterFunctions = Object.keys(api).filter((name) =>
  /^from[A-Z]/.test(name),
);

// the `convert` table of the README (the one with four columns): tool id -> its other cells
const cliRows = new Map(
  commandLine.body
    .split('\n')
    .map((line) => /^\| `([a-z0-9-]+)`\s*\|(.+)\|\s*$/.exec(line))
    .filter(Boolean)
    .map(([, id, rest]) => [id, rest.split('|').map((cell) => cell.trim())])
    .filter(([, cells]) => cells.length === 3),
);
for (const id of Object.keys(TOOLS))
  if (!cliRows.has(id))
    fail(`\`convert ${id}\` is missing from the README's command-line table`);
for (const id of cliRows.keys())
  if (!(id in TOOLS))
    fail(`the README's command-line table lists \`${id}\`, which is no tool`);

const converters = Object.entries(TOOLS).map(([id, tool]) => {
  const [converts, , flags] = cliRows.get(id);
  const link = /^\[(.+)\]\(#([^)]+)\)$/.exec(converts);
  const shown =
    link && converting.subs.some((sub) => anchorOf(sub.heading) === link[2]);
  if (!shown)
    fail(
      `the "Converts" cell of \`${id}\` must link to a section of "${CONVERTING}"`,
    );
  const expected = tool.flags.map((flag) => FLAG_NAMES[flag]).sort();
  const listed = (flags.match(/--[a-z-]+/g) ?? []).sort();
  if (expected.join() !== listed.join())
    fail(
      `\`convert ${id}\` takes ${expected.join(', ') || 'no flags'}, the README lists ${listed.join(', ') || 'none'}`,
    );
  const fn = converterFunctions.find((name) =>
    new RegExp(`\\b${name}\\(`).test(String(tool.run)),
  );
  if (!fn) fail(`cannot tell which converter \`convert ${id}\` calls`);
  return {
    id,
    label: link[1],
    to: linkByAnchor.get(link[2]),
    fn,
    cli: true,
  };
});
// converters without a command: named by the README section that shows them
for (const fn of converterFunctions) {
  if (converters.some((converter) => converter.fn === fn)) continue;
  const sub = converting.subs.find((s) => s.body.includes(`${fn}(`));
  if (!sub) fail(`${fn} is exported but "${CONVERTING}" does not show it`);
  converters.push({
    id: null,
    label: sub.heading,
    to: linkByAnchor.get(anchorOf(sub.heading)),
    fn,
    cli: false,
  });
}
for (const { fn } of converters)
  if (!converting.body.includes(`${fn}(`))
    fail(`"${CONVERTING}" does not show ${fn}`);

const exportFormats = sectionOf(EXPORTING).subs.map((sub) => {
  const id = Object.keys(FORMATS).find((format) =>
    anchorOf(sub.heading).startsWith(format),
  );
  return {
    id: id ?? null,
    label: sub.heading,
    to: linkByAnchor.get(anchorOf(sub.heading)),
    cli: id !== undefined,
  };
});
for (const id of Object.keys(FORMATS))
  if (!exportFormats.some((format) => format.id === id))
    fail(`"${EXPORTING}" has no section for \`export ${id}\``);

// what else the README states and the code decides
const libraryApi = sectionOf('Library API').body;
const undocumented = Object.keys(api).filter(
  (name) => !libraryApi.includes(`\`${name}\``),
);
if (undocumented.length)
  fail(`the README's Library API leaves out ${undocumented.join(', ')}`);
if (!sectionOf('The format').body.includes(`\`${api.MANIFEST_SPEC_VERSION}\``))
  fail(
    `the README's format section does not name the spec version ${api.MANIFEST_SPEC_VERSION}`,
  );
const { engines } = JSON.parse(
  fs.readFileSync(path.join(pkg, 'package.json'), 'utf8'),
);
const node = /^>=(\d+\.\d+)/.exec(engines.node)?.[1];
if (!node || !commandLine.body.includes(`Node ${node} or newer`))
  fail(
    `the README's command-line section must say "Node ${node} or newer" (package.json engines: ${engines.node})`,
  );

const dataOut = path.join(site, 'app', 'generated', 'manifest.json');
fs.mkdirSync(path.dirname(dataOut), { recursive: true });
fs.writeFileSync(
  dataOut,
  JSON.stringify(
    {
      specVersion: api.MANIFEST_SPEC_VERSION,
      node,
      converters,
      exports: exportFormats,
    },
    null,
    2,
  ) + '\n',
);

// 5. schema -> field reference
const md = (s) =>
  String(s ?? '')
    .replace(/\|/g, '\\|')
    .replace(/\n/g, ' ');
const defName = (ref) => ref.replace('#/$defs/', '');
const hasFields = (def) => def.type === 'object' && def.properties;
// a definition that is one constrained value, not an object or a list of values
const isPrimitive = (def) =>
  !def.properties && !def.enum && def.type !== 'object';
// the object alternative of `anyOf: [null, { ...object }]`, or the definition itself
const objectOf = (def) =>
  hasFields(def) ? def : (def.anyOf ?? []).find(hasFields);

const range = ({ minimum, maximum }) => {
  if (minimum !== undefined && maximum !== undefined)
    return ` (${minimum}..${maximum})`;
  return minimum !== undefined ? ` (≥ ${minimum})` : '';
};
// the type cell of a field; `at` is the field's path, which names its section when it is an inline object
const typeOf = (def, at) => {
  if (def.$ref) {
    const name = defName(def.$ref);
    const target = schema.$defs[name];
    return isPrimitive(target)
      ? `${target.type} ([${name}](#types))`
      : `[${name}](#${anchorOf(name)})`;
  }
  if (def.const !== undefined) return `\`${JSON.stringify(def.const)}\``;
  if (def.enum)
    return def.enum.map((v) => `\`${JSON.stringify(v)}\``).join(' \\| ');
  if (def.anyOf) return def.anyOf.map((d) => typeOf(d, at)).join(' \\| ');
  if (def.allOf) {
    // a reference narrowed by further constraints: name the reference, spell out the rest
    const refs = def.allOf.filter((d) => d.$ref).map((d) => typeOf(d, at));
    const narrowed = def.allOf
      .filter((d) => !d.$ref)
      .flatMap((d) => Object.entries(d.properties ?? {}))
      .map(([name, d]) => `\`${name}\`: ${typeOf(d, `${at}.${name}`)}`);
    return (
      refs.join(' & ') + (narrowed.length ? `, ${narrowed.join(', ')}` : '')
    );
  }
  if (def.type === 'array') return `array of ${typeOf(def.items ?? {}, at)}`;
  if (hasFields(def)) return `[object](#${anchorOf(at)})`;
  if (Array.isArray(def.type)) return def.type.join(' \\| ');
  return def.type ? def.type + range(def) : 'any';
};
const describeField = (def) =>
  def.description ??
  (def.$ref ? schema.$defs[defName(def.$ref)].description : undefined);
const table = (obj, at) => {
  const dependents = Object.entries(obj.dependentRequired ?? {});
  const required = (name) => {
    if (obj.required?.includes(name)) return 'yes';
    const givenWith = dependents
      .filter(([, needs]) => needs.includes(name))
      .map(([field]) => `\`${field}\``);
    return givenWith.length ? `with ${givenWith.join(', ')}` : '';
  };
  const rows = Object.entries(obj.properties ?? {}).map(
    ([name, def]) =>
      `| \`${name}\`{.whitespace-nowrap} | ${typeOf(def, `${at}.${name}`)} | ${required(name)} | ${md(describeField(def))} |`,
  );
  return rows.length
    ? [
        '| field | type | required | description |',
        '| --- | --- | --- | --- |',
        ...rows,
      ].join('\n')
    : '_An open object: any keys._';
};
// the inline objects of a definition, each a section named by its path (`entry.platform`)
const nested = (def, at) =>
  Object.entries(def.properties ?? {})
    .map(([name, d]) => [`${at}.${name}`, d, objectOf(d)])
    .filter(([, , object]) => object)
    .map(
      ([where, d, object]) =>
        `### ${where}\n\n${d.description ? md(d.description) + '\n\n' : ''}${table(object, where)}\n\n${nested(object, where)}`,
    )
    .join('');
const section = (name) => {
  const def = schema.$defs[name];
  const lead = def.description ? md(def.description) + '\n\n' : '';
  if (def.enum)
    return `## ${name}\n\n${lead}One of ${def.enum.map((v) => `\`${JSON.stringify(v)}\``).join(', ')}.\n\n`;
  return `## ${name}\n\n${lead}${table(def, name)}\n\n${nested(def, name)}`;
};

// the entry and its parts first, then the blocks of the run, then what both share
const ORDER = [
  'entry',
  'status',
  'image',
  'attachment',
  'renderer',
  'target',
  'subject',
  'entryOptions',
  'tool',
  'runner',
  'platform',
  'ci',
  'summary',
  'upload',
  'browser',
  'viewport',
  'extra',
];
const defs = Object.keys(schema.$defs);
const primitives = defs.filter((name) => isPrimitive(schema.$defs[name]));
const objects = defs.filter((name) => !primitives.includes(name));
const ordered = [
  ...ORDER.filter((name) => objects.includes(name)),
  ...objects.filter((name) => !ORDER.includes(name)),
];

let ref = frontmatter({
  title: SCHEMA_PAGE.title,
  description: SCHEMA_PAGE.description,
  generated: true,
  navigation: { icon: SCHEMA_PAGE.icon },
});
ref += `The JSON Schema (draft 2020-12) at [\`${schema.$id}\`](${new URL(schema.$id).pathname}) is the normative description of the format, and this page is generated from it. The \`visual-regression-manifest\` package ships the same file as \`schema.json\`. [The format](/manifest/format) explains the fields with an example.\n\n`;
ref += `A field marked as required must be present in a valid manifest. A reader ignores keys it does not know.\n\n`;
ref += `## Top level\n\n${md(schema.description)}\n\n${table(schema, 'manifest')}\n\n${nested(schema, 'manifest')}`;
ref += ordered.map(section).join('');
ref += `## Types\n\nThe formats of single values that the fields above refer to.\n\n| type | is | format |\n| --- | --- | --- |\n`;
ref += primitives
  .map((name) => {
    const def = schema.$defs[name];
    return `| \`${name}\` | ${def.type} | ${md(def.description)}${def.pattern ? ` Pattern: \`${md(def.pattern)}\`` : ''} |`;
  })
  .join('\n');
fs.writeFileSync(path.join(contentDir, `${SCHEMA_PAGE.file}.md`), ref + '\n');

console.log(
  `sync-manifest: wrote public/schema/v1.json, app/generated/manifest.json (${converters.length} converters) and ${PAGES.length + 1} pages into content/5.manifest`,
);
