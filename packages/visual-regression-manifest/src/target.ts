import type { Manifest, ManifestEntry, ManifestTarget } from './types';

/**
 * What an entry is a picture of: the run's `target` with the entry's own on
 * top. The merge is shallow, per top-level key of `target`: an entry that
 * states `browser` replaces the run's `browser` as a whole. `undefined` when
 * neither says anything.
 *
 * This module imports nothing at runtime, so a browser bundle can use it.
 */
export const effectiveTarget = (
  entry: Pick<ManifestEntry, 'target'>,
  run?: Pick<Manifest, 'target'>,
): ManifestTarget | undefined =>
  run?.target || entry.target ? { ...run?.target, ...entry.target } : undefined;
