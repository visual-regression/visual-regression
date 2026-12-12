<script setup lang="ts">
// The tools `visual-regression-manifest` converts from (or the formats it
// exports to) as part of a sentence. scripts/sync-manifest.mjs writes the data
// from the package's command-line registry and its exports, so every page that
// names the tools names the same ones.
import data from '~/generated/manifest.json';

interface Props {
  // `converters`: the tools a manifest is made from; `exports`: the formats one is exported to
  list?: 'converters' | 'exports';
}
const props = withDefaults(defineProps<Props>(), { list: 'converters' });

// a label is plain text with `code` spans
const partsOf = (label: string) =>
  label.split('`').map((text, i) => ({ text, code: i % 2 === 1 }));
// only "Plain image files" is not a name, so it alone loses its capital mid-sentence
const inSentence = (label: string) =>
  /^[A-Z][a-z]+ [a-z]+ [a-z]/.test(label)
    ? label.charAt(0).toLowerCase() + label.slice(1)
    : label;
const items = computed(() =>
  data[props.list].map((item) => ({
    to: item.to,
    parts: partsOf(inSentence(item.label)),
  })),
);
</script>

<template>
  <span>
    <template v-for="(item, i) in items" :key="`${item.to}-${i}`">
      <template v-if="i > 0">{{ i === items.length - 1 ? ' and ' : ', ' }}</template>
      <NuxtLink :to="item.to" class="font-medium text-primary hover:underline">
        <template v-for="(part, j) in item.parts" :key="j">
          <code v-if="part.code">{{ part.text }}</code>
          <template v-else>{{ part.text }}</template>
        </template>
      </NuxtLink>
    </template>
  </span>
</template>
