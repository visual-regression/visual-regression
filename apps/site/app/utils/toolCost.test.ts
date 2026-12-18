import { describe, expect, it } from 'vitest';
import {
  compareEstimates,
  costRowFor,
  costTotals,
  defaultCostInputs,
  formatMoney,
  formatRate,
  type CostRow,
} from './toolCost';

// Only the fields the calculator reads; the cast keeps the fixtures short.
const tool = (name: string, pricingModel = 'paid') =>
  ({ name, slug: name, pricingModel }) as never;
const pricing = (
  name: string,
  currency: string,
  unit: string,
  plans: object[],
) => ({ tool: name, currency, unit, plans, fetchedAt: '2026-12-01' }) as never;

const totals = costTotals(defaultCostInputs());
const row = (name: string, p?: ReturnType<typeof pricing>): CostRow =>
  costRowFor(tool(name), p, totals, () => false);

const usdSnapshots = (name: string, monthly: number) =>
  row(
    name,
    pricing(name, 'USD', 'snapshot', [
      { name: 'Team', monthly, included: { snapshots: 1_000_000 } },
    ]),
  );
// EUR 50 per month per repository, unit custom: shown as an entry price.
const eurCustom = row(
  'eurtool',
  pricing('eurtool', 'EUR', 'custom', [
    { name: 'Repository', monthly: 50 },
    { name: 'Enterprise', monthly: null },
  ]),
);

const clean = (text: string | undefined) => text?.replace(/\s/g, ' ');

describe('formatMoney and formatRate', () => {
  it('keeps the dollar sign for USD, the default', () => {
    expect(formatMoney(50)).toBe('$50');
    expect(formatMoney(5)).toBe('$5.00');
    expect(formatRate(0.006)).toBe('$0.006');
  });

  it('prints the code of any other currency', () => {
    expect(clean(formatMoney(50, 'EUR'))).toBe('EUR 50');
    expect(clean(formatMoney(5, 'EUR'))).toBe('EUR 5.00');
    expect(clean(formatMoney(1200, 'GBP'))).toBe('GBP 1,200');
    expect(clean(formatRate(0.006, 'EUR'))).toBe('EUR 0.006');
  });
});

describe('estimates in the currency of the pricing file', () => {
  it('formats a EUR entry price as EUR and says it is not USD', () => {
    expect(eurCustom.estimate).toMatchObject({ kind: 'from', currency: 'EUR' });
    expect(clean(eurCustom.view.short)).toBe('from EUR 50');
    expect(clean(eurCustom.view.price)).toBe('from EUR 50');
    expect(eurCustom.view.short).not.toContain('$');
    expect(eurCustom.view.priceDetail).toContain('not ranked against USD');
  });

  it('formats plan cost, overage, seat price and yearly price in the file currency', () => {
    const snapshots = row(
      'snaps',
      pricing('snaps', 'EUR', 'snapshot', [
        {
          name: 'Small',
          monthly: 100,
          annualMonthly: 80,
          included: { snapshots: 10_000 },
          overage: { per: 1000, price: 5 },
        },
      ]),
    );
    expect(clean(snapshots.view.price)).toBe('EUR 155');
    expect(clean(snapshots.view.priceDetail)).toContain(
      'includes EUR 55 overage',
    );
    expect(clean(snapshots.view.planDetail)).toContain(
      'EUR 80 when billed yearly',
    );
    expect(snapshots.view.planDetail).not.toContain('$');

    const seats = row(
      'seats',
      pricing('seats', 'GBP', 'seat', [
        { name: 'Team', annualMonthly: 8, included: { seats: 20 } },
      ]),
    );
    expect(clean(seats.view.price)).toBe('GBP 40');
    expect(clean(seats.view.planDetail)).toContain('GBP 8.00 per seat × 5');
    expect(seats.view.planDetail).toContain('billed yearly');
  });

  it('leaves a USD file unchanged, with no currency note', () => {
    const usd = usdSnapshots('usdtool', 179);
    expect(usd.view.price).toBe('$179');
    expect(usd.view.priceDetail).toBeUndefined();
  });

  it('reads the currency code case-insensitively', () => {
    const lower = row(
      'lower',
      pricing('lower', 'eur', 'custom', [{ name: 'A', monthly: 9 }]),
    );
    expect(lower.estimate).toMatchObject({ currency: 'EUR' });
  });

  it('keeps CI time in USD whatever the tool is priced in', () => {
    const free = costRowFor(
      tool('oss', 'free'),
      undefined,
      totals,
      () => false,
    );
    expect(free.view.priceDetail).toContain('$');
  });
});

describe('compareEstimates with mixed currencies', () => {
  const free = costRowFor(tool('oss', 'free'), undefined, totals, () => false);
  const missing = row('nopricing');
  const custom = row(
    'quote',
    pricing('quote', 'USD', 'snapshot', [
      { name: 'Small', monthly: 10, included: { snapshots: 1 } },
    ]),
  );

  it('never ranks EUR amounts against USD amounts', () => {
    const cheapEur = row(
      'cheap-eur',
      pricing('cheap-eur', 'EUR', 'custom', [{ name: 'A', monthly: 5 }]),
    );
    const usdHigh = usdSnapshots('usd-high', 399);
    const usdLow = usdSnapshots('usd-low', 99);
    const sorted = [cheapEur, usdHigh, eurCustom, usdLow]
      .sort((a, b) => compareEstimates(a.estimate, b.estimate))
      .map((r) => clean(r.view.price));
    // EUR 5 is numerically below $99 but is not placed before it
    expect(sorted).toEqual(['$99', '$399', 'from EUR 5.00', 'from EUR 50']);
  });

  it('sorts other currencies in bands by code, each by amount', () => {
    const gbp = row(
      'gbp',
      pricing('gbp', 'GBP', 'custom', [{ name: 'A', monthly: 1 }]),
    );
    const order = [gbp, eurCustom, usdSnapshots('u', 500)]
      .sort((a, b) => compareEstimates(a.estimate, b.estimate))
      .map((r) => r.pricing && (r.estimate as { currency: string }).currency);
    expect(order).toEqual(['USD', 'EUR', 'GBP']);
  });

  it('still puts free tools first and custom or unpriced rows last', () => {
    const sorted = [
      missing,
      custom,
      eurCustom,
      usdSnapshots('u', 99),
      free,
    ].sort((a, b) => compareEstimates(a.estimate, b.estimate));
    expect(sorted.map((r) => r.estimate.kind)).toEqual([
      'free',
      'plan',
      'from',
      'custom',
      'missing',
    ]);
  });
});
