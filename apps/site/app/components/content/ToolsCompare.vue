<script setup lang="ts">
// The comparison on /compare: one list. The four questions and the controls
// under them filter it; every row carries a cost estimate unless prices are hidden.
const { data: tools } = await useAsyncData('tools', () =>
  queryCollection('tools').all(),
);
const { data: pricing } = await useAsyncData('pricing', () =>
  queryCollection('pricing').all(),
);

const filters = ref(defaultFilters());
const open = ref<string[]>([]);

const all = computed(() => tools.value ?? []);
const removed = computed(() => removedByQuestion(all.value, filters.value));
const answered = computed(
  () =>
    QUESTIONS.filter((q) => filters.value.answers[q.key] !== NO_ANSWER).length,
);
const unmaintained = computed(() => all.value.filter(isUnmaintained));
const hidden = computed(() =>
  filters.value.showUnmaintained
    ? []
    : filterTools(all.value, filters.value, {
        withUnmaintained: true,
      }).filter(isUnmaintained),
);

// useState puts the build time in the payload, so the client flags stale prices like the server did.
const STALE_AFTER_DAYS = 90;
const referenceTime = useState('pricing-reference-time', () => Date.now());
const isStale = (fetchedAt: string) => {
  const fetched = Date.parse(fetchedAt);
  return (
    Number.isFinite(fetched) &&
    referenceTime.value - fetched > STALE_AFTER_DAYS * 86_400_000
  );
};

const costs = computed(() => {
  if (!filters.value.showCost) return undefined;
  const totals = costTotals(filters.value.cost);
  const byTool = new Map((pricing.value ?? []).map((p) => [p.tool, p]));
  return Object.fromEntries(
    all.value.map((tool) => {
      const slug = toolSlug(tool);
      return [slug, costRowFor(tool, byTool.get(slug), totals, isStale)];
    }),
  );
});

const rows = computed(() => {
  const byName = filterTools(all.value, filters.value).sort((a, b) =>
    a.name.localeCompare(b.name),
  );
  const estimates = costs.value;
  if (!estimates || filters.value.sort === 'name') return byName;
  return byName.sort((a, b) =>
    compareEstimates(
      estimates[toolSlug(a)]!.estimate,
      estimates[toolSlug(b)]!.estimate,
    ),
  );
});

// the estimate's settings are not filters: "Reset filters" leaves them alone
const filtered = computed(() => {
  const { showCost, sort, cost } = defaultFilters();
  return (
    filtersToQuery({ ...filters.value, showCost, sort, cost }).toString() !==
    ''
  );
});
const resetFilters = () => {
  const { showCost, sort, cost } = filters.value;
  filters.value = { ...defaultFilters(), showCost, sort, cost };
};

// The page is prerendered without a query, so the address is read after hydration.
const route = useRoute();
onMounted(async () => {
  filters.value = filtersFromQuery(route.query);
  const linked = all.value.find((tool) => `#${toolAnchor(tool)}` === route.hash);
  if (!linked) return;
  if (isUnmaintained(linked)) filters.value.showUnmaintained = true;
  open.value = [toolSlug(linked)];
  await nextTick();
  document.getElementById(toolAnchor(linked))?.scrollIntoView();
});
watch(
  filters,
  (current) => {
    const query = filtersToQuery(current).toString();
    const address = `${location.pathname}${query ? `?${query}` : ''}${location.hash}`;
    // not router.replace: a same-page navigation would scroll to the hash or to the top
    history.replaceState(history.state, '', address);
  },
  { deep: true },
);
</script>

<template>
  <div id="tools" class="not-prose my-6 scroll-mt-24 space-y-4">
    <DemoToolFinder v-model="filters.answers" :removed="removed" />

    <div class="flex flex-wrap items-center gap-x-4 gap-y-3">
      <USelect
        v-model="filters.category"
        :items="[
          { label: 'Every category', value: 'all' },
          ...Object.entries(TOOL_CATEGORIES).map(([value, label]) => ({
            label,
            value,
          })),
        ]"
        class="w-56"
        aria-label="Category"
      />
      <UCheckbox
        v-model="filters.onlyManifest"
        label="Can produce a manifest"
      />
      <UCheckbox v-model="filters.onlyOpenSource" label="Open source" />
      <UCheckbox
        v-model="filters.showUnmaintained"
        :label="`Show unmaintained tools (${unmaintained.length})`"
      />
    </div>

    <CostCalculator v-model="filters.cost" v-model:show="filters.showCost" />

    <div class="rounded-lg border border-default">
      <p
        class="flex flex-wrap items-baseline gap-x-2 border-b border-default bg-elevated px-3 py-2 text-sm"
      >
        <span class="font-medium text-highlighted" aria-live="polite"
          >{{ rows.length }} of {{ all.length }} tools</span
        >
        <span class="text-xs text-muted"
          >{{ answered }} of {{ QUESTIONS.length }} questions answered</span
        >
        <span class="ml-auto flex flex-wrap items-center gap-x-3 gap-y-1">
          <UButton
            v-if="filtered"
            size="xs"
            variant="ghost"
            color="neutral"
            @click="resetFilters"
            >Reset filters</UButton
          >
          <label v-if="costs" class="flex items-center gap-1.5 text-xs">
            <span class="text-muted">Sort by</span>
            <USelect
              v-model="filters.sort"
              size="xs"
              :items="
                Object.entries(TOOL_SORTS).map(([value, label]) => ({
                  label,
                  value,
                }))
              "
              class="w-36"
              aria-label="Sort by"
            />
          </label>
        </span>
      </p>
      <ToolList
        v-if="rows.length"
        v-model:open="open"
        :tools="rows"
        :costs="costs"
      />
      <p v-else class="px-3 py-6 text-center text-sm text-muted">
        No tool fits these answers and filters. Loosen one; you are hitting the
        trade-offs "Choosing a tool" describes.
      </p>
      <p
        v-if="hidden.length"
        class="border-t border-default px-3 py-2 text-xs text-muted"
      >
        Not listed, because no longer maintained:
        {{ hidden.map((tool) => tool.name).join(', ') }}.
        <button
          type="button"
          class="underline"
          @click="filters.showUnmaintained = true"
        >
          Show {{ hidden.length === 1 ? 'it' : 'them' }}
        </button>
      </p>
    </div>
  </div>
</template>
