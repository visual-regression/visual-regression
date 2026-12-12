<script setup lang="ts">
// Override of the Docus component: the table of contents gets a name, so
// the page's <nav> landmarks can be told apart.
import type { DocsPage } from '#layers/docus/app/types';

const props = defineProps<{
  page?: DocsPage | null;
}>();

const links = computed(() => props.page?.body?.toc?.links || []);

const { subNavigationMode } = useSubNavigation();
const appConfig = useAppConfig();
const { t } = useDocusI18n();

const contentTocVariants = useUIConfig('contentToc');
const title = computed(() => appConfig.toc?.title || t('docs.toc'));
</script>

<template>
  <div>
    <UContentToc
      v-if="links.length"
      :aria-label="title"
      :highlight="contentTocVariants.highlight ?? true"
      :highlight-color="contentTocVariants.highlightColor"
      :highlight-variant="contentTocVariants.highlightVariant ?? 'circuit'"
      :color="contentTocVariants.color"
      :title="title"
      :links="links"
      :class="{ 'hidden lg:block': subNavigationMode }"
    >
      <template #bottom>
        <DocsAsideRightBottom />
      </template>
    </UContentToc>

    <LazyDocsAsideMobileBar v-if="subNavigationMode" :links="links" />
  </div>
</template>
