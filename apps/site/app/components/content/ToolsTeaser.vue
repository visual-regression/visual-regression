<script setup lang="ts">
// Four rows of the comparison on the landing page, read from the same data as
// /compare: one tool from each category, plus pixsame (the maintainers' own).
const PICK = ['Playwright toHaveScreenshot', 'pixsame', 'Percy', 'Roborazzi'];
const { data: tools } = await useAsyncData('tools-teaser', () =>
  queryCollection('tools').where('name', 'IN', PICK).all(),
);
const { data: total } = await useAsyncData('tools-count', () =>
  queryCollection('tools').count(),
);
const rows = computed(() =>
  PICK.map((n) => tools.value?.find((t) => t.name === n)).filter(
    (t) => t !== undefined,
  ),
);
const COLUMNS = [
  { key: 'category', label: 'Kind' },
  { key: 'pricingModel', label: 'Pricing' },
  { key: 'baselineStorage', label: 'Baselines' },
  { key: 'manifestSupport', label: TOOL_FIELDS.manifestSupport },
] as const;
const tone = (key: string, value: string) =>
  key === 'manifestSupport' && value !== 'none' ? 'text-primary' : 'text-muted';
</script>

<template>
  <div class="not-prose mx-auto max-w-2xl">
    <p class="mb-3 text-center text-sm text-muted">
      {{ rows.length }} of {{ total ?? rows.length }} tools: one from each
      category, plus pixsame, which the team behind this site maintains.
    </p>
    <!-- phones: one card per tool -->
    <ul class="grid gap-3 sm:hidden">
      <li
        v-for="t in rows"
        :key="t.name"
        class="rounded-lg border border-default p-3 text-sm"
      >
        <p class="flex flex-wrap items-baseline gap-x-2 gap-y-1">
          <NuxtLink
            :to="`/compare#${toolAnchor(t)}`"
            class="font-medium text-highlighted underline-offset-2 hover:underline"
            >{{ t.name }}</NuxtLink
          >
          <UBadge
            v-if="toolSlug(t) === SITE_TEAM_TOOL"
            color="neutral"
            variant="outline"
            size="sm"
            >{{ SITE_TEAM_TAG }}</UBadge
          >
        </p>
        <dl class="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
          <template v-for="c in COLUMNS" :key="c.key">
            <dt class="text-xs uppercase tracking-wide text-muted">
              {{ c.label }}
            </dt>
            <dd :class="tone(c.key, t[c.key])">
              {{ toolLabel(c.key, t[c.key]) }}
            </dd>
          </template>
        </dl>
      </li>
    </ul>
    <!-- wider: the same as a table -->
    <table class="hidden w-full text-sm sm:table">
      <thead class="text-left text-xs uppercase tracking-wide text-muted">
        <tr>
          <th class="py-2 pr-3 font-medium">Tool</th>
          <th v-for="c in COLUMNS" :key="c.key" class="py-2 pr-3 font-medium">
            {{ c.label }}
          </th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="t in rows" :key="t.name" class="border-t border-default">
          <td class="py-2 pr-3">
            <NuxtLink
              :to="`/compare#${toolAnchor(t)}`"
              class="font-medium text-highlighted underline-offset-2 hover:underline"
              >{{ t.name }}</NuxtLink
            >
            <UBadge
              v-if="toolSlug(t) === SITE_TEAM_TOOL"
              color="neutral"
              variant="outline"
              size="sm"
              class="mt-1 block w-fit"
              >{{ SITE_TEAM_TAG }}</UBadge
            >
          </td>
          <td
            v-for="c in COLUMNS"
            :key="c.key"
            class="py-2 pr-3"
            :class="tone(c.key, t[c.key])"
          >
            {{ toolLabel(c.key, t[c.key]) }}
          </td>
        </tr>
      </tbody>
    </table>
    <div class="mt-5 text-center">
      <UButton
        to="/compare"
        color="neutral"
        variant="outline"
        size="lg"
        trailing-icon="i-lucide-arrow-right"
      >
        See all {{ total ?? 27 }} tools
      </UButton>
    </div>
  </div>
</template>
