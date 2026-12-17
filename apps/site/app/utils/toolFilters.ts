// The filters of the comparison list and their mirror in the address bar.
// The four questions are the reasoning of "Choosing a tool" written as
// predicates on `data/tools/*.yml`: a tool stays or drops out because of its entry.
import type { Collections } from '@nuxt/content';
import {
  TOOL_CATEGORIES,
  hasReadableResults,
  type ToolCategory,
} from './toolLabels';
import { defaultCostInputs, type CostInputs } from './toolCost';

type Tool = Collections['tools'];
type Rule = (tool: Tool) => boolean;

interface Answer {
  value: string;
  label: string;
  rule: Rule;
}

export interface Question {
  key: string;
  legend: string;
  items: Answer[];
}

export const NO_ANSWER = 'any';

const any: Rule = () => true;
const undecided: Answer = {
  value: NO_ANSWER,
  label: 'Not decided yet',
  rule: any,
};

const matchesRunner = (tool: Tool, pattern: RegExp) =>
  tool.runners.some((runner) => pattern.test(runner));

export const QUESTIONS: Question[] = [
  {
    key: 'subject',
    legend: '1. What do you screenshot?',
    items: [
      undecided,
      {
        value: 'components',
        label: 'Components in isolation (a design system, a Storybook)',
        rule: (t) =>
          matchesRunner(t, /storybook|ladle|histoire|vitest|any \(/i),
      },
      {
        value: 'pages',
        label: 'Pages and flows in a real browser',
        rule: (t) =>
          t.category !== 'mobile-native' &&
          matchesRunner(
            t,
            /cypress|playwright|puppeteer|selenium|webdriverio|standalone|page list|session|any \(/i,
          ),
      },
      {
        value: 'native',
        label: 'Native screens (Android, iOS, Flutter)',
        rule: (t) => t.category === 'mobile-native',
      },
    ],
  },
  {
    key: 'where',
    legend: '2. Where should comparison and review happen?',
    items: [
      undecided,
      {
        value: 'local',
        label: 'Locally and in my CI, images on disk, nothing to pay',
        rule: (t) => t.hosting === 'local' || t.hosting === 'local-or-cloud',
      },
      {
        value: 'hosted',
        label: 'A hosted service with a review UI on day one',
        rule: (t) => t.hosting === 'cloud' || t.hosting === 'local-or-cloud',
      },
      {
        value: 'self-hosted',
        label: 'A service I run myself',
        rule: (t) =>
          t.hosting === 'self-hosted' ||
          (t.category === 'hosted-review' && t.selfHostable),
      },
    ],
  },
  {
    key: 'renderer',
    legend: '3. Can you run comparisons in a pinned renderer?',
    items: [
      undecided,
      { value: 'yes', label: 'Yes, one Docker image for everyone', rule: any },
      {
        value: 'no',
        label: 'No: many contributors, many machines, no Docker in CI',
        // repository baselines compared on whatever machine ran the tests will flake
        rule: (t) => t.baselineStorage !== 'repo',
      },
    ],
  },
  {
    key: 'readback',
    legend: '4. What do you need to read back after the run?',
    items: [
      undecided,
      {
        value: 'report',
        label:
          'A machine-readable result I can build a PR comment or approval job on',
        rule: (t) => hasReadableResults(t.machineReadableResults),
      },
      {
        value: 'manifest',
        label: 'The manifest, so the review step survives a change of tool',
        rule: (t) => t.manifestSupport !== 'none',
      },
    ],
  },
];

export interface CompareFilters {
  answers: Record<string, string>;
  category: ToolCategory | 'all';
  onlyManifest: boolean;
  onlyOpenSource: boolean;
  showUnmaintained: boolean;
  showCost: boolean;
  sort: ToolSort;
  cost: CostInputs;
}

export const TOOL_SORTS = { cost: 'Estimated cost', name: 'Name' } as const;
export type ToolSort = keyof typeof TOOL_SORTS;

export const defaultFilters = (): CompareFilters => ({
  answers: Object.fromEntries(QUESTIONS.map((q) => [q.key, NO_ANSWER])),
  category: 'all',
  onlyManifest: false,
  onlyOpenSource: false,
  showUnmaintained: false,
  showCost: true,
  sort: 'cost',
  cost: defaultCostInputs(),
});

export const isUnmaintained = (tool: Tool) => Boolean(tool.discontinued);

const ruleFor = (question: Question, filters: CompareFilters): Rule =>
  question.items.find((item) => item.value === filters.answers[question.key])
    ?.rule ?? any;

const inCategory = (tool: Tool, category: CompareFilters['category']) =>
  category === 'all' ||
  tool.category === category ||
  Boolean(tool.alsoCategories?.includes(category));

interface FilterOptions {
  // leave one question out, to count what its answer removes
  except?: Question;
  // keep unmaintained tools in, to count the ones the default hides
  withUnmaintained?: boolean;
}

export const filterTools = (
  tools: Tool[],
  filters: CompareFilters,
  options: FilterOptions = {},
) =>
  tools.filter(
    (tool) =>
      inCategory(tool, filters.category) &&
      (!filters.onlyManifest || tool.manifestSupport !== 'none') &&
      (!filters.onlyOpenSource || tool.openSource) &&
      (filters.showUnmaintained ||
        options.withUnmaintained ||
        !isUnmaintained(tool)) &&
      QUESTIONS.every(
        (question) =>
          question === options.except || ruleFor(question, filters)(tool),
      ),
  );

// How many tools each question's answer removes on its own, given every other filter.
export const removedByQuestion = (tools: Tool[], filters: CompareFilters) =>
  Object.fromEntries(
    QUESTIONS.map((question) => {
      const pool = filterTools(tools, filters, { except: question });
      const kept = pool.filter(ruleFor(question, filters));
      return [question.key, pool.length - kept.length];
    }),
  );

type Query = Record<string, unknown>;

const FLAGS = {
  onlyManifest: 'manifest',
  onlyOpenSource: 'oss',
  showUnmaintained: 'unmaintained',
} as const;

const COST_PARAMS = {
  tests: 'tests',
  viewports: 'viewports',
  browsers: 'browsers',
  direct: 'shots',
  runsPerDay: 'runs',
  workingDays: 'days',
  seats: 'seats',
  ciPerMinute: 'ci',
  secondsPerScreenshot: 'sec',
} as const;

const entries = <T extends object>(object: T) =>
  Object.entries(object) as [keyof T, T[keyof T]][];

// `/compare?category=mobile-native&manifest=1`: only what differs from the defaults is written.
export const filtersToQuery = (filters: CompareFilters) => {
  const defaults = defaultFilters();
  const query = new URLSearchParams();
  for (const question of QUESTIONS) {
    const answer = filters.answers[question.key];
    if (answer && answer !== NO_ANSWER) query.set(question.key, answer);
  }
  if (filters.category !== 'all') query.set('category', filters.category);
  for (const [field, param] of entries(FLAGS)) {
    if (filters[field]) query.set(param, '1');
  }
  // prices show unless the address says `cost=0`
  if (!filters.showCost) {
    query.set('cost', '0');
    return query;
  }
  if (filters.sort !== defaults.sort) query.set('sort', filters.sort);

  const direct = filters.cost.countMode === 'direct';
  for (const [field, param] of entries(COST_PARAMS)) {
    const value = filters.cost[field];
    const changed = Number.isFinite(value) && value !== defaults.cost[field];
    const shown = field === 'direct' ? direct : changed;
    if (shown) query.set(param, String(value));
  }
  return query;
};

// Values from the address bar are anyone's: unknown answers and non-numbers fall back to the defaults.
export const filtersFromQuery = (query: Query): CompareFilters => {
  const filters = defaultFilters();
  for (const question of QUESTIONS) {
    const answer = String(query[question.key] ?? '');
    if (question.items.some((item) => item.value === answer)) {
      filters.answers[question.key] = answer;
    }
  }
  const category = String(query.category ?? '');
  if (Object.hasOwn(TOOL_CATEGORIES, category))
    filters.category = category as ToolCategory;
  for (const [field, param] of entries(FLAGS)) {
    filters[field] = query[param] === '1';
  }
  filters.showCost = query.cost !== '0';
  if (Object.hasOwn(TOOL_SORTS, String(query.sort ?? '')))
    filters.sort = query.sort as ToolSort;
  for (const [field, param] of entries(COST_PARAMS)) {
    const value = Number(query[param]);
    const given = typeof query[param] === 'string' && query[param] !== '';
    if (given && Number.isFinite(value) && value >= 0 && value <= 1e9) {
      filters.cost[field] = value;
    }
  }
  if (typeof query[COST_PARAMS.direct] === 'string') {
    filters.cost.countMode = 'direct';
  }
  return filters;
};
