import { describe, expect, it } from 'vitest';
import { effectiveTarget } from './target';

describe('effectiveTarget', () => {
  const run = {
    target: {
      os: { name: 'linux', version: '24.04' },
      browser: { name: 'chromium', version: '130' },
      viewport: { width: 1280, height: 720 },
    },
  };

  it('is the run target when the entry states none, and the other way round', () => {
    expect(effectiveTarget({}, run)).toEqual(run.target);
    expect(effectiveTarget({ target: { locale: 'cs' } })).toEqual({
      locale: 'cs',
    });
    expect(effectiveTarget({}, {})).toBeUndefined();
    expect(effectiveTarget({})).toBeUndefined();
  });

  it('takes each top-level key from the entry when it has one, as a whole', () => {
    expect(
      effectiveTarget(
        { target: { browser: { name: 'firefox' }, theme: 'dark' } },
        run,
      ),
    ).toEqual({
      os: { name: 'linux', version: '24.04' },
      // the run's browser version is not carried over to another browser
      browser: { name: 'firefox' },
      viewport: { width: 1280, height: 720 },
      theme: 'dark',
    });
  });
});
