<!-- Copy of the Docus layout; adds the id the skip link (AppHeader.vue) targets. -->
<script setup lang="ts">
const route = useRoute();

// Remount instead of hydrating markup rendered for a previous route
const asideKey = ref(route.path);
const isAsideHydrated = ref(false);
watch(
  () => route.path,
  (path) => {
    if (!isAsideHydrated.value) {
      asideKey.value = path;
    }
  },
);
</script>

<template>
  <UMain
    id="main-content"
    tabindex="-1"
    class="min-h-auto flex-1 scroll-mt-(--ui-header-height) outline-none"
  >
    <UContainer>
      <UPage>
        <template #left>
          <UPageAside>
            <DocsAsideLeftTop />
            <LazyDocsAsideLeftBody
              :key="asideKey"
              hydrate-on-media-query="(min-width: 64rem)"
              @hydrated="isAsideHydrated = true"
            />
          </UPageAside>
        </template>
        <slot />
      </UPage>
    </UContainer>
  </UMain>
</template>
