import fs from 'fs';
import path from 'path';
import schema from './schema.json';
import {
  isManifestFileName,
  MANIFEST_REPORT_FORMAT,
  MANIFEST_SPEC_VERSION,
} from './constants';
import { rememberManifestDir } from './location';
import type { Manifest } from './types';
import {
  validateAgainst,
  type JsonSchema,
  type ValidationIssue,
} from './validate';
import { specVersionMismatch } from './version';

/** The JSON Schema (draft 2020-12) of the manifest format, also shipped as `schema.json`. */
export const manifestSchema: JsonSchema = schema;

export class ManifestParseError extends Error {
  constructor(
    /** What was being parsed: a file path, an artifact entry, ... */
    readonly where: string,
    readonly issues: ValidationIssue[],
  ) {
    const shown = issues
      .slice(0, 5)
      .map((issue) => `${issue.path}: ${issue.message}`)
      .join('; ');
    const more = issues.length > 5 ? ` (+${issues.length - 5} more)` : '';
    super(`Invalid manifest ${where}: ${shown}${more}`);
    this.name = 'ManifestParseError';
  }
}

const versionIssue = (json: unknown): ValidationIssue | undefined => {
  if (!json || typeof json !== 'object') return undefined;
  const { reportFormat, specVersion } = json as Record<string, unknown>;
  if (reportFormat !== MANIFEST_REPORT_FORMAT) return undefined;
  if (typeof specVersion !== 'string') return undefined;
  const message = specVersionMismatch(specVersion, MANIFEST_SPEC_VERSION);
  return message ? { path: 'specVersion', message } : undefined;
};

/**
 * Every way `json` deviates from the schema; empty for a valid manifest. A
 * manifest of a format version this package does not read (another major, or
 * another pre-release) gets that one issue and no others: its shape is
 * another version's, so checking its fields would only bury the reason.
 */
export const validateManifest = (json: unknown): ValidationIssue[] => {
  const version = versionIssue(json);
  return version ? [version] : validateAgainst(manifestSchema, json);
};

export const isManifest = (json: unknown): json is Manifest =>
  validateManifest(json).length === 0;

/** Checks `json` against the schema and returns it typed; throws `ManifestParseError` otherwise. */
export const parseManifest = (json: unknown, where = 'manifest'): Manifest => {
  const issues = validateManifest(json);
  if (issues.length > 0) throw new ManifestParseError(where, issues);
  return json as Manifest;
};

/** `parseManifest` for the raw file contents. */
export const parseManifestJson = (
  text: string,
  where = 'manifest',
): Manifest => {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch (error) {
    throw new ManifestParseError(where, [
      {
        path: '(root)',
        message: `not valid JSON (${(error as Error).message})`,
      },
    ]);
  }
  return parseManifest(json, where);
};

/**
 * Reads and checks a manifest file. The paths of a manifest are relative to
 * the directory of its file, so the manifest is remembered together with that
 * directory (`manifestDirOf`) for the code that reads the files it names.
 */
export const readManifestFile = (file: string): Manifest =>
  rememberManifestDir(
    parseManifestJson(fs.readFileSync(file, 'utf8'), file),
    path.dirname(file),
  );

export type FindManifestFilesOptions = {
  /** Directory names never descended into. */
  ignore?: readonly string[];
};

/** Every manifest file below `dir` (see `isManifestFileName`), sorted, as absolute paths. */
export const findManifestFiles = (
  dir: string,
  { ignore = ['node_modules', '.git'] }: FindManifestFilesOptions = {},
): string[] => {
  const found: string[] = [];
  const walk = (current: string) => {
    for (const dirent of fs.readdirSync(current, { withFileTypes: true })) {
      const full = path.join(current, dirent.name);
      if (dirent.isDirectory()) {
        if (!ignore.includes(dirent.name)) walk(full);
      } else if (dirent.isFile() && isManifestFileName(dirent.name)) {
        found.push(full);
      }
    }
  };
  walk(path.resolve(dir));
  return found.sort();
};

export type ReadManifest = { file: string; manifest: Manifest };

/** Finds and parses every manifest below `dir`; the first invalid file throws. */
export const readManifestFiles = (
  dir: string,
  options?: FindManifestFilesOptions,
): ReadManifest[] =>
  findManifestFiles(dir, options).map((file) => ({
    file,
    manifest: readManifestFile(file),
  }));
