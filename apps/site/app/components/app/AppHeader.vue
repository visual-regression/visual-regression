<!--
  Copy of docus/app/components/app/AppHeader.vue (docus 5.15). Only the skip
  link in front of the header is added; it targets the id set in
  app/layouts/*.vue and app/error.vue. Re-diff against the layer when
  upgrading docus.
-->
<script setup lang="ts">
const appConfig = useAppConfig();
const { forced: forcedColorMode } = useDocusColorMode();

const { isEnabled: isAssistantEnabled } = useAssistant();
const { isEnabled, locales } = useDocusI18n();
const { subNavigationMode } = useSubNavigation();

const links = computed(() =>
  appConfig.github && appConfig.github.url
    ? [
        {
          icon: 'i-simple-icons-github',
          to: appConfig.github.url,
          target: '_blank',
          'aria-label': 'GitHub',
        },
      ]
    : [],
);
</script>

<template>
  <a href="#main-content" class="skip-link">Skip to content</a>

  <UHeader
    :ui="{ center: 'flex-1' }"
    :class="{ 'flex flex-col': subNavigationMode === 'header' }"
  >
    <AppHeaderCenter />

    <template #left>
      <AppHeaderLeft />
    </template>

    <template #right>
      <AppHeaderCTA />

      <template v-if="isAssistantEnabled">
        <LazyAssistantChat />
      </template>

      <template v-if="isEnabled && locales.length > 1">
        <ClientOnly>
          <LazyLanguageSelect />

          <template #fallback>
            <div
              class="h-8 w-8 animate-pulse rounded-md bg-neutral-200 dark:bg-neutral-800"
            />
          </template>
        </ClientOnly>

        <USeparator orientation="vertical" class="h-8" />
      </template>

      <UContentSearchButton class="lg:hidden" />

      <ClientOnly v-if="!forcedColorMode">
        <UColorModeButton />

        <template #fallback>
          <div
            class="h-8 w-8 animate-pulse rounded-md bg-neutral-200 dark:bg-neutral-800"
          />
        </template>
      </ClientOnly>

      <template v-if="links?.length">
        <UButton
          v-for="(link, index) of links"
          :key="index"
          v-bind="{ color: 'neutral', variant: 'ghost', ...link }"
        />
      </template>
    </template>

    <template #toggle="{ open, toggle }">
      <IconMenuToggle :open="open" class="lg:hidden" @click="toggle" />
    </template>

    <template #body>
      <AppHeaderBody />
    </template>

    <template v-if="subNavigationMode === 'header'" #bottom>
      <LazyAppHeaderBottom />
    </template>
  </UHeader>
</template>
