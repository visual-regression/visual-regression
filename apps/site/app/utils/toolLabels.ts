/** Human labels for the fields of `data/tools/*.yml`, shared by the comparison and the landing page teaser. */
export const TOOL_CATEGORIES = {
  'runner-integration': 'Runner integrations',
  'hosted-review': 'Hosted review services',
  'mobile-native': 'Mobile and native',
} as const;

export type ToolCategory = keyof typeof TOOL_CATEGORIES;

/** The category of one tool, as a row shows it. */
export const TOOL_KINDS: Record<ToolCategory, string> = {
  'runner-integration': 'runner integration',
  'hosted-review': 'hosted review service',
  'mobile-native': 'mobile and native',
};

/** The two facts every row labels, under the same names on every page. */
export const TOOL_FIELDS = {
  machineReadableResults: 'Results on disk',
  manifestSupport: 'Manifest',
} as const;

export const TOOL_LABELS: Record<string, Record<string, string>> = {
  category: TOOL_KINDS,
  hosting: {
    local: 'local',
    'self-hosted': 'self-hosted',
    cloud: 'cloud',
    'local-or-cloud': 'local or cloud',
  },
  reviewSurface: {
    local: 'local files',
    pr: 'pull request',
    'web-app': 'web app',
    ide: 'IDE',
  },
  baselineStorage: {
    repo: 'repository',
    service: 'service',
    'repo-or-service': 'repository or service',
  },
  pricingModel: {
    free: 'free',
    freemium: 'free tier, paid plans',
    'per-screenshot': 'per screenshot',
    'per-seat': 'per seat',
    custom: 'custom quote',
  },
  machineReadableResults: {
    manifest: 'run manifest',
    'json-report': 'JSON report',
    'junit-report': 'JUnit XML report',
    'images-only': 'images only',
    'none-cloud': 'none, results stay in the service',
    none: 'none',
  },
  manifestSupport: {
    native: 'writes it',
    converter: 'converter',
    generic: 'generic converter',
    none: 'none',
  },
};

export const toolLabel = (field: string, value: string) =>
  TOOL_LABELS[field]?.[value] ?? value;

interface Hosted {
  hosting: string;
  selfHostable: boolean;
}

/** A cloud service that also sells a bundle to run yourself is both. */
export const hostingLabel = (tool: Hosted) =>
  tool.hosting === 'cloud' && tool.selfHostable
    ? 'cloud or on-premise'
    : toolLabel('hosting', tool.hosting);

/** File stem of a tool's YAML: its id in links (`/compare#tool-<slug>`) and in `data/pricing`. */
export const toolSlug = (tool: { stem?: string; name: string }) =>
  tool.stem?.split('/').pop() ?? tool.name;

export const toolAnchor = (tool: { stem?: string; name: string }) =>
  `tool-${toolSlug(tool)}`;

/** The tool the team behind this site maintains; its rows say so. */
export const SITE_TEAM_TOOL = 'pixsame';
export const SITE_TEAM_TAG = 'maintained by the team behind this site';

const READABLE_RESULTS = ['manifest', 'json-report', 'junit-report'];

/** Results a program can read after the run, without walking image folders. */
export const hasReadableResults = (value: string) =>
  READABLE_RESULTS.includes(value);

export const resultsColor = (value: string) => {
  if (hasReadableResults(value)) return 'primary';
  return value === 'images-only' ? 'warning' : 'neutral';
};

const MANIFEST_COLORS = { native: 'primary', converter: 'info' } as const;

export const manifestColor = (value: string) =>
  MANIFEST_COLORS[value as keyof typeof MANIFEST_COLORS] ?? 'neutral';

/** `URL` is not exposed to Vue templates, so format source links here. */
export const sourceLabel = (source: string) => {
  try {
    const { hostname, pathname } = new URL(source);
    return hostname + pathname;
  } catch {
    return source;
  }
};
