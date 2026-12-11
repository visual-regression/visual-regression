<script setup lang="ts">
// The sidebar: the site structure from useSiteNavigation instead of the
// content folders Docus would list.
const { navigation } = useSiteNavigation();

const contentNavVariants = useUIConfig('contentNavigation');
</script>

<template>
  <UContentNavigation
    aria-label="Sections"
    :collapsible="false"
    :highlight="contentNavVariants.highlight ?? true"
    :highlight-color="contentNavVariants.highlightColor"
    :variant="contentNavVariants.variant ?? 'link'"
    :color="contentNavVariants.color"
    :navigation="navigation"
  />
</template>
