<script setup lang="ts">
// The landing page headline: what goes wrong in a UI, one phrase at a time.
const WORDS = ['Pixels drift.', 'Fonts change.', 'Layouts break.', 'Colors shift.'];
const i = ref(0);
onMounted(() => {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const t = setInterval(() => (i.value = (i.value + 1) % WORDS.length), 1600);
  onBeforeUnmount(() => clearInterval(t));
});
</script>

<template>
  <span>
    <!-- Screen readers get all four phrases once; the rotation is visual only. -->
    <span class="sr-only">{{ WORDS.join(' ') }}</span>
    <span class="inline-block text-emerald-700 dark:text-primary" aria-hidden="true">{{ WORDS[i] }}</span><br />
    Assertions don't notice. Screenshots do.
  </span>
</template>
