<!-- Copy of the Docus layout; adds the id the skip link (AppHeader.vue) targets. -->
<template>
  <UMain
    id="main-content"
    tabindex="-1"
    class="min-h-auto flex-1 scroll-mt-(--ui-header-height) outline-none"
  >
    <slot />
  </UMain>
</template>
