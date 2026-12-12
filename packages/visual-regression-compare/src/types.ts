import type { Messages, Reason } from './messages';
import type {
  Manifest,
  ManifestHeaderInput,
  ManifestWriter,
  ManifestColorMetric,
  ManifestEntry,
  ManifestEntryInput,
  ManifestExtra,
  ManifestStatus,
  ManifestTarget,
} from 'visual-regression-manifest';

/** Decoded image: 8-bit RGBA, row by row. */
export type RgbaImage = {
  width: number;
  height: number;
  data: Uint8ClampedArray;
};

/** What the engine is given besides the images; must be structured-cloneable (it crosses the worker boundary). */
export type EngineOptions = Record<string, unknown>;

export type EngineResult = {
  diffPixels: number;
  /** `diffPixels / (width * height)` after size handling. */
  diffRatio: number;
  /** Omitted by engines that produce none. */
  diff?: RgbaImage;
  /** Engine-specific score, e.g. an SSIM mean or Resemble's mismatch percentage. */
  score?: { name: string; value: number };
};

/** Both images have the same size by the time an engine sees them (see `SizeMismatch`). */
export type DiffEngine = {
  /** Recorded as `comparison.engine.name`. */
  name: string;
  /** Recorded as `comparison.engine.version`. Leave it out when it is not known for certain. */
  version?: string;
  /** The manifest's `comparison.colorMetric`. */
  colorMetric: ManifestColorMetric;
  /** The per-pixel color tolerance used, recorded as `comparison.colorThreshold`. */
  colorThreshold?: number;
  compare(
    baseline: RgbaImage,
    actual: RgbaImage,
  ): EngineResult | Promise<EngineResult>;
};

/**
 * A DiffEngine as a module id loads it: the default export is an engine, or a
 * function that makes one from `EngineOptions`.
 */
export type EngineModule =
  DiffEngine | ((options: EngineOptions) => DiffEngine);

/**
 * What to do when baseline and actual differ in size:
 * - `fail`: no pixel comparison; the entry fails and records both sizes, so a
 *   resolution change shows up as what it is.
 * - `pad`: grow both to the larger size with transparent pixels and compare.
 * - `crop`: cut both to the smaller size and compare.
 */
export type SizeMismatch = 'fail' | 'pad' | 'crop';
export type OnMissingBaseline = 'fail' | 'create';
/**
 * Whether baselines are overwritten with the screenshot:
 * - `none`: never.
 * - `failures-only`: when the comparison failed.
 * - `all`: always, without comparing. A screenshot without a baseline is still
 *   governed by `onMissingBaseline`.
 */
export type UpdatePolicy = 'none' | 'failures-only' | 'all';

export type Limits = {
  /** Largest accepted share of differing pixels, 0..1. Default `0`. */
  maxDiffRatio?: number;
  /** Largest accepted number of differing pixels; the stricter of the two limits wins. */
  maxDiffPixels?: number;
};

export type ImageKind = 'baseline' | 'incoming' | 'actual' | 'diff';

/** A file in a store: its kind and the path relative to that kind's root, with `/` separators. */
export type ImageRef = { kind: ImageKind; path: string };

export type Store = {
  /** `null` when there is no such file. */
  read(ref: ImageRef): Promise<Uint8Array | null>;
  write(ref: ImageRef, bytes: Uint8Array): Promise<void>;
  /** Removing a file that is not there is not an error. */
  remove(ref: ImageRef): Promise<void>;
  /** Every PNG of that kind, sorted. `actual` and `diff` files are never listed as `incoming`. */
  list(kind: 'baseline' | 'incoming'): AsyncIterable<ImageRef>;
  /** Absolute path of the file in the project, for the manifest; `null` for stores that keep files elsewhere. */
  locate(ref: ImageRef): string | null;
};

export type Layout = {
  /** Where the files of the screenshot `name` (a relative path without extension) live, relative to each root. */
  paths(name: string): Record<ImageKind, string>;
  /** The reverse: the name an image of that kind belongs to, `null` for a file the layout does not own. */
  nameOf(kind: ImageKind, path: string): string | null;
};

export type Matcher = {
  /** Where the baseline of an incoming image is (or should be); `null` skips the image. */
  baselineFor(incoming: ImageRef): ImageRef | null;
};

/**
 * What a single call may change about the comparer's own settings, for this
 * screenshot only. `limits`, `update`, `onMissingBaseline` and
 * `onSizeMismatch` replace the comparer's value; `engineOptions` are merged
 * over it.
 */
export type CompareOptions = {
  limits?: Limits;
  engineOptions?: EngineOptions;
  update?: UpdatePolicy;
  onMissingBaseline?: OnMissingBaseline;
  onSizeMismatch?: SizeMismatch;
};

/**
 * Files of one screenshot, as absolute paths, for a runner that already knows
 * where everything lives. They replace the store, the layout and the matcher
 * for this call. `actual` and `diff` default to the `.actual.png` and
 * `.diff.png` files beside the baseline.
 */
export type CompareFiles = {
  baseline: string;
  actual?: string;
  diff?: string;
};

/** Entry fields a runner states itself; they are recorded as given. */
export type CompareEntryFields = Pick<
  ManifestEntryInput,
  'renderer' | 'attachments' | 'baselineExtra' | 'subject'
>;

/** The images `compare` can hand back next to the entry. `baseline` and `actual` are the sizes that were compared (padded or cropped, when sizes differed). */
export type ImagePart = 'baseline' | 'actual' | 'diff';

export type CompareResult = {
  entry: ManifestEntry;
  /** PNG bytes of the requested parts that exist: there is no `diff` without a baseline, and none from an engine that makes none. */
  images: Partial<Record<ImagePart, Uint8Array>>;
};

/** Identity of one compared screenshot, as an adapter or the CLI states it. */
export type CompareInput = {
  /** Screenshot name; becomes the file name through the layout (unsafe characters are replaced). */
  name: string;
  actual: Uint8Array;
  test?: { filePath?: string; titlePath?: string[]; retry?: number };
  /** What this screenshot shows, where it differs from the run's `target`. */
  target?: ManifestTarget;
  variant?: string;
  extra?: ManifestExtra;
  /** Capture plus preceding time in milliseconds, recorded as the entry's `duration`. */
  duration?: number;
  /** Settings for this screenshot only. */
  options?: CompareOptions;
  /** Where the files are, instead of the store and layout. */
  files?: CompareFiles;
  /** Entry fields recorded as given. */
  entry?: CompareEntryFields;
};

/**
 * What hooks see of one comparison. `attachments` is reserved for extra inputs
 * an engine may want next to the pixels (a DOM snapshot for layout-aware
 * comparison); nothing fills it yet.
 */
export type CompareContext = {
  name: string;
  input: CompareInput;
  attachments?: Record<string, unknown>;
  /** What the comparison decided; set once the `decide` hooks ran, so `beforeWrite` hooks can read it. */
  decision?: Decision;
};

export type Measurement =
  | {
      kind: 'compared';
      baselineSize: { width: number; height: number };
      actualSize: { width: number; height: number };
      result: EngineResult;
      /** `pad` or `crop` when the sizes differed. */
      resized?: 'pad' | 'crop';
    }
  | {
      kind: 'size-mismatch';
      baselineSize: { width: number; height: number };
      actualSize: { width: number; height: number };
    }
  | { kind: 'missing-baseline' }
  /** `update: 'all'` with a baseline present: nothing was compared. */
  | { kind: 'replaced' };

export type Decision = {
  status: ManifestStatus;
  /** The reason in the comparer's language. A hook that changes the reason should change this too. */
  message: string;
  /** Why; recorded as `extra.visualRegressionCompare.reason`. */
  reason?: Reason;
  /** Becomes the `visualRegressionCompare` namespace of the entry's `extra`, merged with the compare's own keys. */
  extra?: Record<string, unknown>;
};

export type WritePlan = {
  /** Files to write; a hook may drop or replace entries (a store that keeps baselines elsewhere). */
  write: { ref: ImageRef; bytes: Uint8Array }[];
};

export type Reporter = {
  onEntry?(entry: ManifestEntry): void | Promise<void>;
  onEnd?(manifest: Manifest): void | Promise<void>;
};

export type PluginApi = {
  addEngine(name: string, engine: DiffEngine | EngineModule): void;
  addReporter(reporter: Reporter): void;
  setStore(store: Store): void;
  setLayout(layout: Layout): void;
  setMatcher(matcher: Matcher): void;
  on(
    event: 'beforeCompare',
    fn: (ctx: CompareContext) => void | Promise<void>,
  ): void;
  on(
    event: 'afterCompare',
    fn: (ctx: CompareContext, measurement: Measurement) => void | Promise<void>,
  ): void;
  on(
    event: 'decide',
    fn: (
      ctx: CompareContext,
      decision: Decision,
    ) => Decision | Promise<Decision>,
  ): void;
  on(
    event: 'beforeWrite',
    fn: (
      ctx: CompareContext,
      plan: WritePlan,
    ) => WritePlan | Promise<WritePlan>,
  ): void;
  on(event: 'end', fn: (manifest: Manifest) => void | Promise<void>): void;
};

export type Plugin = {
  name: string;
  setup(api: PluginApi): void | Promise<void>;
};

export type ComparerOptions = {
  /**
   * A built-in engine name, a module id (`./my-engine.mjs`, a package) or an
   * engine object. Names and ids run in worker threads; an object runs in the
   * main thread. Default `pixelmatch`.
   */
  engine?: string | DiffEngine;
  /** Passed to the engine factory; must be structured-cloneable. */
  engineOptions?: EngineOptions;
  limits?: Limits;
  /** What a screenshot without a baseline becomes: `missing-baseline` (`fail`) or a created baseline. Default `fail`. */
  onMissingBaseline?: OnMissingBaseline;
  /** Default `fail`: no padding, the size change itself is the result. */
  onSizeMismatch?: SizeMismatch;
  /** Overwrite baselines: never (default), when the comparison failed, or whenever the pixels differ. */
  update?: UpdatePolicy;
  store: Store;
  layout?: Layout;
  matcher?: Matcher;
  manifest: {
    /**
     * A manifest writer the caller owns, for a runner that builds the header
     * (CI, run and reproduction metadata, one file per worker) itself. The
     * other keys of this object are then ignored.
     */
    writer?: ManifestWriter;
    /** Where the manifest is written; default `visual-regression-manifest.compare.json` in the project root. */
    path?: string;
    /**
     * The directory the paths given to the comparer resolve against; default
     * the working directory. It is not written: the manifest's own paths are
     * relative to the directory of the manifest file.
     */
    projectRoot?: string;
    /** What writes the manifest; default this package, with the comparer's settings as its `config`. */
    tool?: ManifestHeaderInput['tool'];
    /** What ran the tests. Left out of the manifest when not given. */
    runner?: ManifestHeaderInput['runner'];
    /** What the screenshots of the run show; a screenshot states what differs as its own `target`. */
    target?: ManifestTarget;
    /** Recorded on every entry that does not state its own. */
    variant?: string;
  };
  plugins?: Plugin[];
  reporters?: Reporter[];
  /**
   * The words of the entries' `message`, one function per reason (see
   * `Messages`): a language. English is built in, so this is only needed for
   * another language or other wording; a reason it does not cover keeps its
   * English message.
   */
  messages?: Partial<Messages>;
  /**
   * Worker threads for decoding and comparing, and parallel reads in
   * `compareAll`. Default `1`: everything runs in the calling thread, which is
   * what a runner adapter wants (its own workers already use the CPUs). The
   * command line passes the CPU count.
   */
  concurrency?: number;
  /** The built worker module; found next to this file in the published package. */
  workerFile?: URL | string;
};
