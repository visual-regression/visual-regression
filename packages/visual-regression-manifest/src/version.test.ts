import { describe, expect, it } from 'vitest';
import { specVersionMismatch } from './version';

describe('specVersionMismatch', () => {
  it('reads the same version, and any stable version of the same major', () => {
    expect(specVersionMismatch('1.0.0-beta.2', '1.0.0-beta.2')).toBeUndefined();
    expect(specVersionMismatch('1.0.0', '1.0.0')).toBeUndefined();
    expect(specVersionMismatch('1.3.0', '1.0.0')).toBeUndefined();
    expect(specVersionMismatch('1.0.0', '1.2.1')).toBeUndefined();
    expect(specVersionMismatch('1.0.0', '1.0.0-beta.2')).toBeUndefined();
  });

  it('refuses a pre-release other than its own, naming both versions', () => {
    for (const supported of ['1.0.0-beta.2', '1.0.0', '1.2.0']) {
      const message = specVersionMismatch('1.0.0-beta.1', supported);
      expect(message).toContain('1.0.0-beta.1');
      expect(message).toContain(supported);
      expect(message).toContain('pre-release');
    }
    expect(specVersionMismatch('1.0.0-rc.1', '1.0.0-beta.2')).toBeDefined();
  });

  it('refuses another major, naming both versions', () => {
    expect(specVersionMismatch('2.0.0', '1.4.0')).toBe(
      'the manifest has the format version 2.0.0 and this reader is for 1.4.0: it reads major version 1 only',
    );
    expect(specVersionMismatch('0.9.0', '1.0.0-beta.2')).toBeDefined();
  });

  it('leaves what is not a version to the schema', () => {
    expect(specVersionMismatch('two', '1.0.0')).toBeUndefined();
  });
});
