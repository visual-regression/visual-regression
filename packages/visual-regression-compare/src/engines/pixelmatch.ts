import { createRequire } from 'module';
import pixelmatch from 'pixelmatch';
import type { DiffEngine, EngineOptions } from '../types';

export type PixelmatchOptions = {
  /** Per-pixel color tolerance, 0..1 (YIQ distance). Default `0.1`. */
  threshold?: number;
  /** Count anti-aliased pixels as differences. Default `false`. */
  includeAA?: boolean;
};

// the version that is installed, which the range in this package's dependencies does not say
const installedVersion = (): string | undefined => {
  try {
    const require = createRequire(import.meta.url);
    const { version } = require('pixelmatch/package.json') as {
      version?: unknown;
    };
    return typeof version === 'string' ? version : undefined;
  } catch {
    // not readable (a bundle, a locked-down resolver): the entry then names no version
    return undefined;
  }
};

let version: { value: string | undefined } | undefined;

export const pixelmatchEngine = ({
  threshold = 0.1,
  includeAA = false,
}: PixelmatchOptions = {}): DiffEngine => ({
  name: 'pixelmatch',
  version: (version ??= { value: installedVersion() }).value,
  colorMetric: 'yiq',
  colorThreshold: threshold,
  compare(baseline, actual) {
    const { width, height } = baseline;
    const diff = new Uint8ClampedArray(width * height * 4);
    const diffPixels = pixelmatch(
      baseline.data,
      actual.data,
      diff,
      width,
      height,
      {
        threshold,
        includeAA,
      },
    );
    const area = width * height;
    return {
      diffPixels,
      diffRatio: area === 0 ? 0 : diffPixels / area,
      diff: { width, height, data: diff },
    };
  },
});

export const pixelmatchFrom = (options: EngineOptions) =>
  pixelmatchEngine(options as PixelmatchOptions);
