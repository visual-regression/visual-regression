<script setup lang="ts">
// The comparison list: one row per tool, each row opens to the details and
// the sources behind its claims. With `costs`, rows end in a price column.
import type { Collections } from '@nuxt/content';

type Tool = Collections['tools'];
const props = defineProps<{
  tools: Tool[];
  // by tool slug; absent while prices are hidden
  costs?: Record<string, CostRow>;
}>();

const rows = computed(() =>
  props.tools.map((tool) => {
    const slug = toolSlug(tool);
    return {
      t: tool,
      slug,
      anchor: toolAnchor(tool),
      cost: props.costs?.[slug],
    };
  }),
);

// slugs of the rows whose details are showing
const open = defineModel<string[]>('open', { default: () => [] });
const isOpen = (slug: string) => open.value.includes(slug);
const toggle = (slug: string) => {
  open.value = isOpen(slug)
    ? open.value.filter((s) => s !== slug)
    : [...open.value, slug];
};

const CONFIDENCE_COLORS = { high: 'primary', medium: 'warning' } as const;
const confidenceColor = (value: string) =>
  CONFIDENCE_COLORS[value as keyof typeof CONFIDENCE_COLORS] ?? 'neutral';

const REPO_EDIT =
  'https://github.com/visual-regression/visual-regression/edit/main/apps/site/data';
</script>

<template>
  <div>
    <p class="border-b border-default px-3 py-1.5 text-xs text-muted">
      Select a tool to see its details, its sources and a link to its website.
    </p>
    <ul class="divide-y divide-default text-sm">
      <li
        v-for="{ t, slug, anchor, cost } in rows"
        :id="anchor"
        :key="t.id"
        class="scroll-mt-24"
      >
        <button
          type="button"
          class="flex w-full items-start gap-3 px-3 py-2 text-left hover:bg-elevated/50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
          :aria-expanded="isOpen(slug)"
          :aria-controls="`${anchor}-details`"
          @click="toggle(slug)"
        >
          <span
            class="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-3 gap-y-1"
          >
            <UIcon
              name="i-lucide-chevron-down"
              class="-ml-1 size-4 shrink-0 self-center text-muted transition-transform"
              :class="isOpen(slug) ? 'rotate-180' : ''"
              aria-hidden="true"
            />
            <span class="font-medium text-highlighted">{{ t.name }}</span>
            <UBadge
              v-if="t.discontinued"
              color="error"
              variant="subtle"
              size="sm"
              class="-ml-1.5"
              >unmaintained</UBadge
            >
            <UBadge
              v-if="slug === SITE_TEAM_TOOL"
              color="neutral"
              variant="outline"
              size="sm"
              class="-ml-1.5"
              >{{ SITE_TEAM_TAG }}</UBadge
            >
            <span v-if="!t.openSource" class="-ml-1.5 text-xs text-muted"
              >proprietary</span
            >
            <span class="text-xs text-muted"
              >{{ toolLabel('category', t.category) }} · {{ hostingLabel(t) }} ·
              {{ toolLabel('pricingModel', t.pricingModel) }}</span
            >
            <span
              class="ml-auto flex flex-wrap items-baseline gap-x-3 gap-y-1 text-xs text-muted"
            >
              <span>
                {{ TOOL_FIELDS.machineReadableResults }}
                <UBadge
                  :color="resultsColor(t.machineReadableResults)"
                  variant="subtle"
                  size="sm"
                  >{{
                    toolLabel(
                      'machineReadableResults',
                      t.machineReadableResults,
                    )
                  }}</UBadge
                >
              </span>
              <span>
                {{ TOOL_FIELDS.manifestSupport }}
                <UBadge
                  :color="manifestColor(t.manifestSupport)"
                  variant="subtle"
                  size="sm"
                  >{{ toolLabel('manifestSupport', t.manifestSupport) }}</UBadge
                >
              </span>
            </span>
          </span>
          <span v-if="cost" class="w-28 shrink-0 text-right sm:w-36">
            <strong
              class="block text-base font-semibold leading-tight text-highlighted"
              >{{ cost.view.short }}</strong
            >
            <span
              v-if="cost.view.shortNote"
              class="block text-xs leading-snug text-muted"
              >{{ cost.view.shortNote }}</span
            >
          </span>
        </button>
        <div
          v-show="isOpen(slug)"
          :id="`${anchor}-details`"
          class="space-y-2 bg-elevated/30 px-3 py-3"
        >
          <p
            v-if="t.discontinued"
            class="flex items-start gap-2 bg-error/10 px-3 py-2 text-sm text-error"
          >
            <UIcon
              name="i-lucide-triangle-alert"
              class="mt-0.5 size-4 shrink-0"
              aria-hidden="true"
            />
            <span
              >{{ t.discontinued.message }}
              <a
                :href="t.discontinued.url"
                target="_blank"
                rel="noopener"
                class="underline"
                >Source</a
              >.</span
            >
          </p>
          <p>{{ t.summary }}</p>
          <p>
            <a
              :href="t.website"
              target="_blank"
              rel="noopener"
              class="inline-flex items-center gap-1 underline"
              >{{ sourceLabel(t.website) }}
              <UIcon
                name="i-lucide-external-link"
                class="size-3.5"
                aria-hidden="true"
              /><span class="sr-only">(opens in a new tab)</span></a
            >
          </p>
          <dl
            class="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-[max-content_1fr]"
          >
            <template v-if="cost">
              <dt class="text-muted">Estimate per month</dt>
              <dd>
                <span class="font-medium">{{ cost.view.price }}</span>
                <span v-if="cost.view.priceDetail" class="text-muted">
                  · {{ cost.view.priceDetail }}</span
                >
              </dd>
              <template v-if="cost.view.plan">
                <dt class="text-muted">Plan that fits</dt>
                <dd>
                  {{ cost.view.plan }}
                  <span class="text-muted">· {{ cost.view.planDetail }}</span>
                </dd>
              </template>
              <template v-if="cost.pricing">
                <dt class="text-muted">Prices checked</dt>
                <dd>
                  {{ cost.pricing.fetchedAt }}
                  <UBadge
                    v-if="cost.stale"
                    color="warning"
                    variant="subtle"
                    size="sm"
                    >may be outdated</UBadge
                  >
                  <UBadge
                    :color="confidenceColor(cost.pricing.confidence)"
                    variant="subtle"
                    size="sm"
                    >confidence: {{ cost.pricing.confidence }}</UBadge
                  >
                  ·
                  <a
                    :href="cost.pricing.pricingPage"
                    target="_blank"
                    rel="noopener"
                    class="underline"
                    >pricing page</a
                  >
                  ·
                  <a
                    :href="`${REPO_EDIT}/pricing/${slug}.yml`"
                    target="_blank"
                    rel="noopener"
                    class="underline"
                    >correct the prices</a
                  >
                </dd>
              </template>
            </template>
            <dt class="text-muted">Runners</dt>
            <dd>{{ t.runners.join(', ') }}</dd>
            <dt class="text-muted">Diff engine</dt>
            <dd>{{ t.diffEngine }}</dd>
            <dt class="text-muted">Review</dt>
            <dd>
              {{
                t.reviewSurface
                  .map((s) => toolLabel('reviewSurface', s))
                  .join(', ')
              }}
            </dd>
            <dt class="text-muted">Baselines</dt>
            <dd>{{ toolLabel('baselineStorage', t.baselineStorage) }}</dd>
            <dt class="text-muted">
              {{ TOOL_FIELDS.machineReadableResults }}
            </dt>
            <dd>
              {{
                toolLabel('machineReadableResults', t.machineReadableResults)
              }}
            </dd>
            <dt class="text-muted">{{ TOOL_FIELDS.manifestSupport }}</dt>
            <dd>{{ toolLabel('manifestSupport', t.manifestSupport) }}</dd>
            <dt class="text-muted">License</dt>
            <dd>
              {{ t.license ?? (t.openSource ? 'open source' : 'proprietary') }}
            </dd>
            <dt class="text-muted">Self-hostable</dt>
            <dd>{{ t.selfHostable ? 'yes' : 'no' }}</dd>
            <template v-if="t.aliases?.length">
              <dt class="text-muted">Also known as</dt>
              <dd>{{ t.aliases.join(', ') }}</dd>
            </template>
          </dl>
          <ul v-if="t.notes?.length" class="list-disc pl-5 text-sm">
            <li v-for="note in t.notes" :key="note">{{ note }}</li>
          </ul>
          <p class="text-xs text-muted">
            Verified {{ t.lastVerified }} against
            <template v-for="(source, i) in t.sources" :key="source">
              <a
                :href="source"
                target="_blank"
                rel="noopener"
                class="underline"
                >{{ sourceLabel(source) }}</a><span
                v-if="i < t.sources.length - 1"
                >,
              </span> </template
            >.
            <a
              :href="`${REPO_EDIT}/tools/${slug}.yml`"
              target="_blank"
              rel="noopener"
              class="underline"
              >Correct this entry</a
            >
          </p>
        </div>
      </li>
    </ul>
  </div>
</template>
