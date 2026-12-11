<script setup lang="ts">
// The mobile menu: the same tree as the sidebar (see useSiteNavigation).
const { navigation } = useSiteNavigation();

const contentNavVariants = useUIConfig('contentNavigation');
</script>

<template>
  <UContentNavigation
    aria-label="Menu"
    :collapsible="false"
    :highlight="contentNavVariants.highlight ?? true"
    :highlight-color="contentNavVariants.highlightColor"
    :variant="contentNavVariants.variant ?? 'link'"
    :color="contentNavVariants.color"
    :navigation="navigation"
  />
</template>
