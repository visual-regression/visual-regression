import fs from 'fs';
import path from 'path';
import { getManifestFileName } from './constants';
import { UsageError, convertTool } from './cli/convert';
import { exportManifest } from './cli/export';
import { helpText, parseCommand } from './cli/options';
import { rebaseManifest } from './location';
import { writeManifestFile } from './writer';

const fail = (error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error(
    error instanceof UsageError
      ? `${message}\nRun with --help for the options.`
      : `Error: ${message}`,
  );
  process.exit(1);
};

const shown = (cwd: string, file: string) => {
  const relative = path.relative(cwd, file);
  return relative.startsWith('..') ? file : relative;
};

const run = () => {
  const command = parseCommand(process.argv.slice(2));
  if (command.kind === 'help') return console.log(helpText);
  if (command.kind === 'version') {
    const { version } = JSON.parse(
      fs.readFileSync(path.join(__dirname, '../package.json'), 'utf8'),
    );
    return console.log(version);
  }
  const cwd = process.cwd();
  if (command.kind === 'export') {
    const { out, summary } = exportManifest(
      command.format,
      command.flags,
      cwd,
      (message) => console.error(`Warning: ${message}`),
    );
    return console.log(`Wrote ${shown(cwd, out)}: ${summary}`);
  }
  const projectRoot = path.resolve(cwd, command.flags.projectRoot);
  const out = command.out ? path.resolve(cwd, command.out) : projectRoot;
  const file = out.endsWith('.json')
    ? out
    : path.join(out, getManifestFileName(command.tool));
  // the converters make paths relative to the project root; the file may go elsewhere
  const manifest = rebaseManifest(
    convertTool(command.tool, command.flags, cwd),
    projectRoot,
    path.dirname(file),
  );
  writeManifestFile(file, manifest);
  const { summary } = manifest;
  console.log(
    `Wrote ${shown(cwd, file)}: ${summary.entries} comparisons, ${summary.passed} passed, ${summary.failed} failed, ${summary.missingBaseline} without a baseline`,
  );
};

try {
  run();
} catch (error) {
  fail(error);
}
