<script setup lang="ts">
// Every example pair against every algorithm, as measured. Shading shows how
// big the difference is on each algorithm's own scale, so a column reads top
// to bottom; the algorithms are not comparable with each other. The option
// variants are behind a switch so the default table fits the page.
import { examples, figure, scale } from '~/lib/diff-examples';

// the guide's judgement of each example, not a measurement
const WORTH_FAILING: Record<string, string> = {
  'subpixel-text': 'no',
  'one-pixel-shift': 'usually not',
  'color-tint': 'yes',
  'jpeg-compression': 'no',
  'added-element': 'yes',
  'size-mismatch': 'yes',
  noise: 'no',
  typo: 'yes',
};

const isVariant = (c: { options: Record<string, unknown> }) => Object.keys(c.options).length > 0;
const variantCount = examples.configs.filter(isVariant).length;
const showVariants = ref(false);
const columns = computed(() => examples.configs.filter((c) => showVariants.value || !isVariant(c)));
const shade = (pair: string, config: string) => {
  const s = scale(pair, config);
  if (s === 0) return 'bg-success/10 text-success';
  if (s < 0.005) return 'bg-warning/5';
  if (s < 0.03) return 'bg-warning/15';
  if (s < 0.1) return 'bg-error/15';
  return 'bg-error/25';
};

// a fade on the right edge while there are columns left to scroll to
const scroller = ref<HTMLElement | null>(null);
const moreRight = ref(false);
const measure = () => {
  const el = scroller.value;
  if (el) moreRight.value = el.scrollWidth - el.clientWidth - el.scrollLeft > 1;
};
let observer: ResizeObserver | undefined;
onMounted(() => {
  observer = new ResizeObserver(measure);
  if (scroller.value) observer.observe(scroller.value);
  measure();
});
onBeforeUnmount(() => observer?.disconnect());
watch(showVariants, () => nextTick(measure));
</script>

<template>
  <div class="not-prose my-6">
    <label class="mb-2 flex w-fit cursor-pointer items-center gap-2 text-sm">
      <input v-model="showVariants" type="checkbox" class="accent-primary" />
      Show the {{ variantCount }} option variants of pixelmatch and Resemble.js
    </label>
    <div class="relative">
      <div
        ref="scroller"
        class="overflow-x-auto rounded-lg border border-default"
        tabindex="0"
        role="region"
        aria-label="Measured results for every example and algorithm (scrolls sideways when it does not fit)"
        @scroll.passive="measure"
      >
        <table
          class="w-full border-collapse text-left text-sm"
          :class="showVariants ? 'min-w-[64rem]' : 'min-w-[38rem]'"
        >
          <thead class="bg-elevated/60 text-xs text-muted">
            <tr>
              <th scope="col" class="sticky left-0 w-28 bg-elevated p-2 font-medium sm:w-44">Example</th>
              <th scope="col" class="p-2 font-medium">Worth failing a test?</th>
              <th v-for="c in columns" :key="c.id" scope="col" class="p-2 font-medium">
                {{ c.label }}
              </th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="p in examples.pairs" :key="p.id" class="border-t border-default">
              <th scope="row" class="sticky left-0 w-28 bg-default p-2 font-medium text-highlighted sm:w-44">
                <a :href="`#${p.id}`" class="underline-offset-2 hover:underline">{{ p.title }}</a>
              </th>
              <td class="p-2" :class="WORTH_FAILING[p.id] === 'yes' ? 'text-error' : 'text-muted'">
                {{ WORTH_FAILING[p.id] }}
              </td>
              <td
                v-for="c in columns"
                :key="c.id"
                class="p-2 font-mono tabular-nums"
                :class="shade(p.id, c.id)"
              >
                {{ figure(p.id, c.id) }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <div
        v-if="moreRight"
        class="pointer-events-none absolute inset-y-px right-px w-10 rounded-r-lg bg-gradient-to-l from-(--ui-bg) to-transparent"
        aria-hidden="true"
      />
    </div>
    <p v-if="moreRight" class="mt-1 text-right text-xs text-muted">Scroll sideways for more columns</p>
  </div>
</template>
