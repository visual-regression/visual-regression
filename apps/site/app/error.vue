<!--
  Copy of docus/app/error.vue (docus 5.15) without the i18n redirect. What
  differs: search and the main entry points under the message, and the id
  the skip link targets. Re-diff against the layer when upgrading docus.
-->
<script setup lang="ts">
import type { NuxtError } from '#app';
import type { ContentNavigationItem } from '@nuxt/content';
import { uiLocales } from '#build/docus/ui-locales.mjs';

const props = defineProps<{
  error: NuxtError;
}>();

const { t } = useDocusI18n();

const nuxtUiLocale = uiLocales.en!;

useHead({
  htmlAttrs: {
    lang: nuxtUiLocale.code,
    dir: nuxtUiLocale.dir,
  },
});

const localizedError = computed(() => {
  return {
    ...props.error,
    statusMessage: t('common.error.title'),
    message: t('common.error.description'),
  };
});

useSeoMeta({
  title: () => t('common.error.title'),
  description: () => t('common.error.description'),
});

const { data: navigation } = await useAsyncData(
  'navigation_docs',
  () => queryCollectionNavigation('docs'),
  {
    transform: (data: ContentNavigationItem[]) =>
      transformNavigation(data, false),
  },
);

provide('navigation', navigation);

const entryPoints = computed(() =>
  buildSiteNavigation(navigation.value ?? []).map((group) => ({
    label: group.title,
    icon: group.icon as string | undefined,
    to: flattenSitePages(group.children)[0]?.path,
  })),
);
</script>

<template>
  <UApp :locale="nuxtUiLocale">
    <div class="flex min-h-svh flex-col">
      <AppHeader />

      <UError
        id="main-content"
        tabindex="-1"
        :error="localizedError"
        class="min-h-auto flex-1 scroll-mt-(--ui-header-height) outline-none"
      >
        <template #links>
          <div class="flex flex-col items-center gap-6">
            <UContentSearchButton
              :collapsed="false"
              variant="soft"
              class="w-64"
            />
            <nav
              aria-label="Start here"
              class="flex flex-wrap items-center justify-center gap-3"
            >
              <UButton
                v-for="entry in entryPoints"
                :key="entry.label"
                color="neutral"
                variant="outline"
                size="lg"
                v-bind="entry"
              />
            </nav>
            <UButton
              color="neutral"
              variant="link"
              to="/"
              label="Back to the home page"
            />
          </div>
        </template>
      </UError>

      <LazyAppFooter hydrate-on-visible />
    </div>

    <ClientOnly>
      <AppSearch :navigation="navigation ?? undefined" />
    </ClientOnly>
  </UApp>
</template>
