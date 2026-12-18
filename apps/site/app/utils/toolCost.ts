// The cost estimate on /compare: the volume a team produces per month, and for
// each tool the plan from `data/pricing` that holds it. Local tools cost CI
// time only; pixsame's hosted renderer is in preparation and not priced.
import type { Collections } from '@nuxt/content';
import { SITE_TEAM_TOOL, toolSlug } from './toolLabels';

type Tool = Collections['tools'];
type Pricing = Collections['pricing'];
type Plan = Pricing['plans'][number];

// GitHub-hosted Linux 2-core runners, the public per-minute rate.
export const GITHUB_LINUX_PER_MINUTE = 0.006;
export const GITHUB_PRICING_URL =
  'https://docs.github.com/en/billing/managing-billing-for-your-products/managing-billing-for-github-actions/about-billing-for-github-actions';

export interface CostInputs {
  countMode: 'factors' | 'direct';
  tests: number;
  viewports: number;
  browsers: number;
  direct: number;
  runsPerDay: number;
  workingDays: number;
  seats: number;
  ciPerMinute: number;
  secondsPerScreenshot: number;
}

export const defaultCostInputs = (): CostInputs => ({
  countMode: 'factors',
  tests: 50,
  viewports: 2,
  browsers: 1,
  direct: 100,
  runsPerDay: 10,
  workingDays: 21,
  seats: 5,
  ciPerMinute: GITHUB_LINUX_PER_MINUTE,
  secondsPerScreenshot: 2,
});

// Clearing a number field gives null; count it as zero.
export const toAmount = (value: unknown) =>
  Number.isFinite(Number(value)) ? Math.max(0, Number(value)) : 0;

export interface CostTotals {
  perRun: number;
  volume: number;
  // at least 1: a team has a reviewer
  seats: number;
  ciMinutes: number;
  ciCost: number;
}

export const costTotals = (inputs: CostInputs): CostTotals => {
  const perRun =
    inputs.countMode === 'direct'
      ? Math.round(toAmount(inputs.direct))
      : Math.round(
          toAmount(inputs.tests) *
            toAmount(inputs.viewports) *
            toAmount(inputs.browsers),
        );
  const volume =
    perRun * toAmount(inputs.runsPerDay) * toAmount(inputs.workingDays);
  const ciMinutes = (volume * toAmount(inputs.secondsPerScreenshot)) / 60;
  return {
    perRun,
    volume,
    seats: Math.max(1, Math.round(toAmount(inputs.seats))),
    ciMinutes,
    ciCost: ciMinutes * toAmount(inputs.ciPerMinute),
  };
};

interface PlanEstimate {
  kind: 'plan';
  plan: Plan;
  cost: number;
  currency: string;
  billedYearly: boolean;
  over: number;
  overCost: number;
}

export type Estimate =
  | PlanEstimate
  | {
      kind: 'from';
      plan: Plan;
      cost: number;
      currency: string;
      billedYearly: boolean;
    }
  | { kind: 'custom'; reason: string }
  | { kind: 'free' }
  | { kind: 'missing' }
  | { kind: 'pixsame' };

const estimateFor = (
  tool: Tool,
  pricing: Pricing | undefined,
  totals: CostTotals,
): Estimate => {
  if (toolSlug(tool) === SITE_TEAM_TOOL) return { kind: 'pixsame' };
  if (tool.pricingModel === 'free') return { kind: 'free' };
  // A paid tool without a pricing file is unpriced, never free.
  if (!pricing) return { kind: 'missing' };
  return fit(pricing, totals.volume, totals.seats);
};

// The pricing file's ISO 4217 code; the schema guarantees three letters.
const currencyOf = (p: Pricing) => p.currency.toUpperCase();
// Prices from a vendor in the reference currency are ranked by amount; amounts in any other
// currency are never compared with them, so each currency is sorted in a band of its own.
export const REFERENCE_CURRENCY = 'USD';

const priceOf = (plan: Plan) => plan.monthly ?? plan.annualMonthly ?? null;
const billedYearly = (plan: Plan) =>
  plan.monthly == null && plan.annualMonthly != null;
const seatsFit = (plan: Plan, wanted: number) =>
  plan.included?.seats == null || wanted <= plan.included.seats;

// The cheapest listed plan that holds `volume` screenshots and `wanted` seats.
const fit = (p: Pricing, volume: number, wanted: number): Estimate => {
  if (p.unit === 'custom') return entryPrice(p);

  const candidates = p.plans.flatMap((plan) => {
    const candidate = planCandidate(p, plan, volume, wanted);
    return candidate ? [candidate] : [];
  });
  const cheapest = candidates.sort(
    (a, b) =>
      a.cost - b.cost || a.over - b.over || priceOf(a.plan)! - priceOf(b.plan)!,
  )[0];
  if (cheapest) return cheapest;

  const exceeded =
    p.unit === 'seat'
      ? `${wanted} seats exceed every listed plan`
      : `${formatCount(volume)} ${p.unit}s a month exceed every listed plan`;
  const listsCustomPlan = p.plans.some((plan) => priceOf(plan) == null);
  return {
    kind: 'custom',
    reason: listsCustomPlan
      ? exceeded
      : `${exceeded}; no custom plan is listed either`,
  };
};

// Vendors that meter another unit: the volume does not map, so show the cheapest paid plan.
const entryPrice = (p: Pricing): Estimate => {
  const paid = p.plans
    .filter((plan) => (priceOf(plan) ?? 0) > 0)
    .sort((a, b) => priceOf(a)! - priceOf(b)!)[0];
  if (!paid) return { kind: 'custom', reason: 'the page shows no prices' };
  return {
    kind: 'from',
    plan: paid,
    cost: priceOf(paid)!,
    currency: currencyOf(p),
    billedYearly: billedYearly(paid),
  };
};

const planCandidate = (
  p: Pricing,
  plan: Plan,
  volume: number,
  wanted: number,
): PlanEstimate | undefined => {
  const price = priceOf(plan);
  if (price == null || !seatsFit(plan, wanted)) return undefined;
  const base = {
    kind: 'plan',
    plan,
    currency: currencyOf(p),
    billedYearly: billedYearly(plan),
  } as const;
  if (p.unit === 'seat') {
    return { ...base, cost: price * wanted, over: 0, overCost: 0 };
  }
  const included = plan.included?.snapshots;
  if (included == null) return undefined;
  const over = Math.max(0, volume - included);
  if (over && !plan.overage) return undefined;
  const overCost =
    over && plan.overage
      ? Math.ceil(over / plan.overage.per) * plan.overage.price
      : 0;
  return { ...base, cost: price + overCost, over, overCost };
};

const SORT_GROUPS: Record<Estimate['kind'], number> = {
  free: 0,
  pixsame: 0,
  plan: 1,
  from: 1,
  custom: 2,
  missing: 3,
};
const sortCost = (e: Estimate) =>
  e.kind === 'plan' || e.kind === 'from' ? e.cost : 0;
// USD first, then other currencies by code; only equal currencies are compared by amount.
const sortCurrency = (e: Estimate) =>
  e.kind === 'plan' || e.kind === 'from' ? e.currency : '';
const compareCurrency = (a: string, b: string) => {
  if (a === b) return 0;
  if (a === REFERENCE_CURRENCY) return -1;
  if (b === REFERENCE_CURRENCY) return 1;
  return a < b ? -1 : 1;
};

// Cheapest first: tools that cost only CI time, priced plans by cost, custom quotes, then unpriced ones.
// Priced plans in another currency than USD follow the USD ones, each currency sorted on its own.
export const compareEstimates = (a: Estimate, b: Estimate) =>
  SORT_GROUPS[a.kind] - SORT_GROUPS[b.kind] ||
  compareCurrency(sortCurrency(a), sortCurrency(b)) ||
  sortCost(a) - sortCost(b);

// Printed under a price that is not in USD, so the row is not read as dollars or ranked as such.
const currencyNote = (currency: string) =>
  currency === REFERENCE_CURRENCY
    ? undefined
    : `priced in ${currency}, not ranked against USD prices`;
const joinNotes = (...notes: (string | undefined)[]) =>
  notes.filter(Boolean).join('; ') || undefined;

// What a row prints for an estimate.
export interface EstimateView {
  // the row's price column: a short price and one line under it
  short: string;
  shortNote?: string;
  price: string;
  priceDetail?: string;
  plan?: string;
  planDetail?: string;
}

// One row's estimate, ready to print.
export interface CostRow {
  estimate: Estimate;
  view: EstimateView;
  pricing?: Pricing;
  // the prices were read long enough ago to deserve a warning
  stale: boolean;
}

export const costRowFor = (
  tool: Tool,
  pricing: Pricing | undefined,
  totals: CostTotals,
  isStale: (fetchedAt: string) => boolean,
): CostRow => {
  const estimate = estimateFor(tool, pricing, totals);
  const unpriced = estimate.kind === 'free' || estimate.kind === 'pixsame';
  const priced = unpriced ? undefined : pricing;
  return {
    estimate,
    view: describeEstimate(estimate, priced, totals),
    pricing: priced,
    stale: priced ? isStale(priced.fetchedAt) : false,
  };
};

const describeEstimate = (
  estimate: Estimate,
  pricing: Pricing | undefined,
  totals: CostTotals,
): EstimateView => {
  const ciShort = `about ${formatMoney(totals.ciCost)} of CI time`;
  const ciTime = `about ${formatMoney(totals.ciCost)} for ${formatCount(totals.ciMinutes)} CI minutes`;
  switch (estimate.kind) {
    case 'plan':
      return describePlan(estimate, pricing!, totals);
    case 'from':
      return {
        short: `from ${formatMoney(estimate.cost, estimate.currency)}`,
        shortNote: `a month · ${estimate.plan.name}`,
        price: `from ${formatMoney(estimate.cost, estimate.currency)}`,
        priceDetail: joinNotes(
          `entry price only${estimate.billedYearly ? ', billed yearly' : ''}; see the pricing page`,
          currencyNote(estimate.currency),
        ),
        plan: estimate.plan.name,
        planDetail: estimate.plan.notes?.[0] ?? 'not metered per screenshot',
      };
    case 'custom':
      return {
        short: 'custom quote',
        shortNote: estimate.reason,
        price: 'custom quote',
        priceDetail: estimate.reason,
      };
    case 'pixsame':
      return {
        short: 'free',
        shortNote: ciShort,
        price: 'free, CI time only',
        priceDetail: ciTime,
        plan: 'Local plugin',
        planDetail: 'hosted renderer in preparation, not priced',
      };
    case 'missing':
      return {
        short: 'no pricing data',
        price: 'no pricing data',
        priceDetail:
          'this tool is not free, but no pricing file lists its plans yet',
      };
    case 'free':
      return {
        short: 'free',
        shortNote: ciShort,
        price: 'free, CI time only',
        priceDetail: ciTime,
      };
  }
};

const describePlan = (
  estimate: PlanEstimate,
  pricing: Pricing,
  totals: CostTotals,
): EstimateView => {
  const { plan, currency } = estimate;
  const money = (value: number) => formatMoney(value, currency);
  const included =
    pricing.unit === 'seat'
      ? `${money(priceOf(plan)!)} per seat × ${formatCount(totals.seats)}`
      : `${formatCount(plan.included?.snapshots ?? 0)} ${pricing.unit}s included`;
  const overage = estimate.over
    ? `includes ${money(estimate.overCost)} overage for ${formatCount(estimate.over)} ${pricing.unit}s over the plan`
    : undefined;
  const freeTier = estimate.cost === 0 ? 'free tier' : undefined;
  return {
    short: money(estimate.cost),
    shortNote: `a month · ${plan.name}`,
    price: money(estimate.cost),
    priceDetail: joinNotes(overage ?? freeTier, currencyNote(currency)),
    plan: plan.name,
    planDetail: included + yearlyNote(estimate),
  };
};

const yearlyNote = ({ plan, billedYearly, currency }: PlanEstimate) => {
  if (billedYearly) return ' · billed yearly';
  if (plan.annualMonthly == null) return '';
  return ` · ${formatMoney(plan.annualMonthly, currency)} when billed yearly`;
};

// Money in an ISO 4217 currency. Dollars keep the "$" sign; every other currency prints its
// code ("EUR 50"), because a bare "€" or "kr" would hide which prices are not comparable.
const formatCurrency = (
  value: number,
  currency: string,
  maximumFractionDigits: number,
) =>
  value.toLocaleString('en-US', {
    style: 'currency',
    currency,
    currencyDisplay: currency === REFERENCE_CURRENCY ? 'symbol' : 'code',
    maximumFractionDigits,
  });

export const formatMoney = (value: number, currency = REFERENCE_CURRENCY) =>
  formatCurrency(value, currency, value > 0 && value < 10 ? 2 : 0);

// Per-minute rates are fractions of a cent: keep up to four decimals.
export const formatRate = (value: number, currency = REFERENCE_CURRENCY) =>
  formatCurrency(value, currency, 4);

export const formatCount = (value: number) =>
  Math.round(value).toLocaleString('en-US');
