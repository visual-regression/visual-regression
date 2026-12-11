// The site lives on one host. A link to a subdomain of it (the image diff tool
// was once planned at diff.visual-regression.dev) points nowhere, and the
// build's link check only follows internal paths, so it is caught here.
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const root = fileURLToPath(new URL('../..', import.meta.url));
const DEAD_HOST = /\bhttps?:\/\/(?:[a-z0-9-]+\.)+visual-regression\.dev\b/gi;

const files = (dir: string, extensions: string[]): string[] =>
  readdirSync(join(root, dir), { withFileTypes: true, recursive: true })
    .filter((e) => e.isFile() && extensions.some((x) => e.name.endsWith(x)))
    .map((e) => join(e.parentPath, e.name))
    .filter((path) => path !== fileURLToPath(import.meta.url));

export const deadLinks = (text: string) => text.match(DEAD_HOST) ?? [];

describe('links to this site', () => {
  it('recognizes a subdomain and leaves the site itself alone', () => {
    expect(deadLinks('see https://diff.visual-regression.dev/x')).toEqual([
      'https://diff.visual-regression.dev',
    ]);
    expect(deadLinks('see https://visual-regression.dev/image-diff')).toEqual(
      [],
    );
  });

  it('never point to a subdomain of visual-regression.dev', () => {
    const found = [
      ...files('content', ['.md', '.yml']),
      ...files('app', ['.vue', '.ts']),
      ...files('data', ['.yml']),
    ].flatMap((path) =>
      deadLinks(readFileSync(path, 'utf8')).map(
        (link) => `${relative(root, path)}: ${link}`,
      ),
    );
    expect(found).toEqual([]);
  });
});
