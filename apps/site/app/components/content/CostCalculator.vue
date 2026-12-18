<script setup lang="ts">
// The cost estimate's bar on /compare: it says which volume the prices in the
// list are for, and opens to the inputs. The estimate itself is a column of
// the list; the arithmetic is in `utils/toolCost.ts`.
const inputs = defineModel<CostInputs>({ required: true });
const show = defineModel<boolean>('show', { required: true });
const totals = computed(() => costTotals(inputs.value));
const settingsOpen = ref(false);
</script>

<template>
  <p
    v-if="!show"
    class="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg border border-default px-4 py-2.5 text-sm text-muted"
  >
    Prices are hidden.
    <UButton
      size="xs"
      color="neutral"
      variant="subtle"
      class="ml-auto"
      @click="show = true"
      >Show estimated prices</UButton
    >
  </p>
  <details
    v-else
    class="rounded-lg border border-primary/40 bg-primary/5"
    @toggle="settingsOpen = ($event.target as HTMLDetailsElement).open"
  >
    <summary
      class="flex cursor-pointer list-none flex-wrap items-center gap-x-3 gap-y-2 rounded-lg px-4 py-2.5 text-sm focus-visible:outline-2 focus-visible:outline-primary [&::-webkit-details-marker]:hidden"
    >
      <UIcon
        name="i-lucide-calculator"
        class="size-4 shrink-0 text-primary"
        aria-hidden="true"
      />
      <span class="min-w-0 flex-1 basis-48">
        Prices for
        <strong class="text-highlighted"
          >{{ formatCount(totals.volume) }} screenshots a month</strong
        >
        and
        <strong class="text-highlighted"
          >{{ formatCount(totals.seats) }}
          {{ totals.seats === 1 ? 'reviewer' : 'reviewers' }}</strong
        >
        <span class="text-xs text-muted">
          · {{ formatCount(totals.perRun) }} per run ×
          {{ formatCount(toAmount(inputs.runsPerDay)) }} runs a day ×
          {{ formatCount(toAmount(inputs.workingDays)) }} days</span
        >
      </span>
      <span
        class="ml-auto inline-flex items-center gap-1 rounded-md bg-default px-2.5 py-1 text-xs font-medium text-highlighted ring ring-inset ring-accented"
      >
        <UIcon
          name="i-lucide-chevron-down"
          class="size-3.5 transition-transform"
          :class="settingsOpen ? 'rotate-180' : ''"
          aria-hidden="true"
        />
        {{ settingsOpen ? 'Close' : 'Change' }}
      </span>
    </summary>
    <div class="space-y-4 border-t border-primary/20 px-4 py-4">
      <div class="grid gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
        <UFormField
          label="Screenshots per test run"
          help="Count them as tests × viewports × browsers, or enter the number your run produces."
          class="sm:col-span-2 lg:col-span-3"
        >
          <URadioGroup
            v-model="inputs.countMode"
            orientation="horizontal"
            :items="[
              { label: 'tests × viewports × browsers', value: 'factors' },
              { label: 'a number', value: 'direct' },
            ]"
            class="mb-2"
          />
          <div
            v-if="inputs.countMode === 'factors'"
            class="flex flex-wrap items-center gap-2"
          >
            <UInputNumber
              v-model="inputs.tests"
              :min="0"
              aria-label="Tests"
              class="w-28"
            />
            <span class="text-muted">×</span>
            <UInputNumber
              v-model="inputs.viewports"
              :min="0"
              aria-label="Viewports"
              class="w-24"
            />
            <span class="text-muted">×</span>
            <UInputNumber
              v-model="inputs.browsers"
              :min="0"
              aria-label="Browsers"
              class="w-24"
            />
            <span class="text-sm text-muted"
              >= {{ formatCount(totals.perRun) }} per run</span
            >
          </div>
          <UInputNumber
            v-else
            v-model="inputs.direct"
            :min="0"
            aria-label="Screenshots per run"
            class="w-36"
          />
        </UFormField>
        <UFormField
          label="Runs per day"
          help="Every push, pull request update or scheduled run that takes screenshots."
        >
          <UInputNumber v-model="inputs.runsPerDay" :min="0" class="w-32" />
        </UFormField>
        <UFormField
          label="Working days per month"
          help="Days on which the suite runs; 21 is a typical month."
        >
          <UInputNumber
            v-model="inputs.workingDays"
            :min="0"
            :max="31"
            class="w-32"
          />
        </UFormField>
        <UFormField
          label="Reviewers (seats)"
          help="People who approve or reject diffs; only matters for tools priced per seat or with a seat limit."
        >
          <UInputNumber v-model="inputs.seats" :min="1" class="w-32" />
        </UFormField>
        <UFormField
          label="CI price per minute (USD)"
          help="For tools that run on your CI. Default: GitHub-hosted Linux runners, $0.006 per minute."
        >
          <UInputNumber
            v-model="inputs.ciPerMinute"
            :min="0"
            :step="0.001"
            :format-options="{ maximumFractionDigits: 4 }"
            class="w-32"
          />
        </UFormField>
        <UFormField
          label="Seconds per screenshot"
          help="Page load, capture and comparison on the CI machine; 2 seconds is a plain page, component suites are faster."
        >
          <UInputNumber
            v-model="inputs.secondsPerScreenshot"
            :min="0"
            :step="0.5"
            :format-options="{ maximumFractionDigits: 2 }"
            class="w-32"
          />
        </UFormField>
      </div>
      <p class="text-sm">
        About <strong>{{ formatCount(totals.ciMinutes) }}</strong> CI minutes a
        month
        <span class="text-muted"
          >({{ formatMoney(totals.ciCost) }} at
          {{ formatRate(toAmount(inputs.ciPerMinute)) }}/min)</span
        >: what a tool that runs on your own CI costs.
      </p>

      <details class="rounded-lg border border-default bg-default px-4 py-3 text-sm">
      <summary class="font-medium">How this is computed</summary>
      <div class="mt-3 space-y-2">
        <p>
          <strong>Volume.</strong> {{ formatCount(totals.perRun) }} screenshots
          per run × {{ formatCount(toAmount(inputs.runsPerDay)) }} runs per day
          × {{ formatCount(toAmount(inputs.workingDays)) }} working days =
          <strong>{{ formatCount(totals.volume) }}</strong> screenshots per
          month. One screenshot here is one image in one viewport in one
          browser; vendors call it a snapshot or a screenshot and count it the
          same way, except where the notes say otherwise.
        </p>
        <p>
          <strong>Plan that fits.</strong> For a vendor that meters snapshots
          or screenshots, every listed plan with a price is tried: the plan
          fits when its included amount covers the volume, or when it covers
          part of it and the page lists an overage price, in which case the
          overage is <em>(volume − included) ÷ block size × block price</em>,
          rounded up to whole blocks. The cheapest fitting plan wins. Where
          the plan also limits seats, the seats entered must fit. For a vendor
          that bills per seat, the estimate is
          <em>price per seat × seats</em> on the cheapest plan whose seat limit
          holds. When no listed plan fits, the row says "custom quote".
          Month-to-month prices are used; when a page shows only a yearly
          price, the row says "billed yearly".
        </p>
        <p>
          <strong>Currency.</strong> Each price is shown in the currency of
          its pricing file: dollars as "$", any other currency with its code
          (for example "EUR 50"). Amounts in different currencies are not
          converted or compared: rows priced in USD are ranked by cost first,
          and each other currency follows in a group of its own.
        </p>
        <p>
          <strong>Entry price only.</strong> Vendors that meter something else
          (checkpoints, hosted devices) show their cheapest paid plan as
          "from", because the volume above does not map to their unit.
        </p>
        <p>
          <strong>CI time.</strong> Tools that run on your own CI are free;
          what they cost is runner time:
          <em
            >{{ formatCount(totals.volume) }} screenshots ×
            {{ toAmount(inputs.secondsPerScreenshot) }} s ÷ 60 =
            {{ formatCount(totals.ciMinutes) }} minutes</em
          >, at {{ formatRate(toAmount(inputs.ciPerMinute)) }} per minute =
          {{ formatMoney(totals.ciCost) }}. The default rate is the public
          price of GitHub-hosted Linux 2-core runners (<a
            :href="GITHUB_PRICING_URL"
            target="_blank"
            rel="noopener"
            class="underline"
            >GitHub's billing page</a
          >); included minutes and self-hosted runners make it lower. Hosted
          services also spend CI time on capture, which the estimate does not
          add to their row.
        </p>
        <p>
          <strong>Not included.</strong> Taxes, add-ons (SSO, extra browsers),
          yearly discounts unless the page shows no monthly price, and the
          free trials.
        </p>
      </div>
      </details>

    <p class="text-xs text-muted">
      The numbers come from each vendor's pricing page on the date shown in the
      row's details, read by a script and by people; the confidence badge says
      how directly the page states them. Vendors change plans without notice.
      Check the pricing page before buying, and
      <a
        href="https://github.com/visual-regression/visual-regression/tree/main/apps/site/data/pricing"
        target="_blank"
        rel="noopener"
        class="underline"
        >correct the data</a
      >
      if it is wrong.
    </p>

      <p>
        <UButton
          size="xs"
          color="neutral"
          variant="ghost"
          icon="i-lucide-eye-off"
          @click="show = false"
          >Hide prices</UButton
        >
      </p>
    </div>
  </details>
</template>
