<!--
  Copy of docus/app/pages/[[lang]]/[...slug].vue (docus 5.15). What differs:
  the headline, breadcrumbs and previous/next come from the site structure
  (useSiteNavigation) and previous/next stays inside the current section; the
  "Edit this page" links sit between two separators instead of inside one.
  Re-diff against the layer when upgrading docus.
-->
<script setup lang="ts">
import { kebabCase } from 'scule';
import type { Collections } from '@nuxt/content';
import { findPageHeadline } from '@nuxt/content/utils';
import type { DocsPage } from '#layers/docus/app/types';

definePageMeta({
  layout: 'docs',
});

// From docus/utils/locale.ts (not importable from outside the layer).
const getLocaleKey = (code: string) => code.toLowerCase().replace(/-/g, '_');

const route = useRoute();
const { locale, isEnabled, t } = useDocusI18n();
const { isOpen } = useAssistant();
const appConfig = useAppConfig();
const { navigation, section } = useSiteNavigation();
const collectionName = computed(() =>
  isEnabled.value ? `docs_${getLocaleKey(locale.value)}` : 'docs',
);

// Previous and next page inside the current section only.
const isLearn = section.value?.path === '/learn';
const sectionPages = flattenSitePages(section.value?.children);
const pageIndex = sectionPages.findIndex((item) => item.path === route.path);
const neighbors = [sectionPages[pageIndex - 1], sectionPages[pageIndex + 1]];

const [{ data: page }, { data: surround }] = await Promise.all([
  useAsyncData(
    kebabCase(route.path),
    () =>
      queryCollection(collectionName.value as keyof Collections)
        .path(route.path)
        .first() as Promise<DocsPage>,
  ),
  useAsyncData(`${kebabCase(route.path)}-surround`, async () => {
    const paths = neighbors.flatMap((item) => (item ? [item.path] : []));
    const pages = paths.length
      ? await queryCollection('docs')
          .where('path', 'IN', paths)
          .select('path', 'description')
          .all()
      : [];
    return neighbors.map((item) =>
      item
        ? {
            path: item.path,
            title: item.title,
            description:
              pages.find((found) => found.path === item.path)?.description ??
              (item.description as string | undefined),
          }
        : null,
    );
  }),
]);

if (!page.value) {
  throw createError({
    statusCode: 404,
    statusMessage: 'Page not found',
    fatal: true,
  });
}

const title = page.value.seo?.title || page.value.title;
const description = page.value.seo?.description || page.value.description;

const headline = ref(findPageHeadline(navigation.value, page.value?.path));
const breadcrumbs = computed(() =>
  findPageBreadcrumbs(navigation.value, page.value?.path || '')?.filter(
    (item) => !VIRTUAL_SECTIONS.includes(item.path),
  ),
);

useSeo({
  title,
  description,
  type: 'article',
  modifiedAt: (page.value as unknown as Record<string, unknown>).modifiedAt as
    string | undefined,
  breadcrumbs,
});
watch(navigation, () => {
  headline.value =
    findPageHeadline(navigation.value, page.value?.path) || headline.value;
});

defineOgImage('Docs', {
  headline: headline.value,
  title: formatOgTitle(title),
  description: formatOgDescription(title, description),
});

const github = computed(() => (appConfig.github ? appConfig.github : null));

const editLink = computed(() => {
  if (!github.value) {
    return;
  }

  return [
    github.value.url,
    'edit',
    github.value.branch,
    github.value.rootDir,
    'content',
    `${page.value?.stem}.${page.value?.extension}`,
  ]
    .filter(Boolean)
    .join('/');
});
</script>

<template>
  <UPage v-if="page" :ui="isOpen ? { center: 'lg:col-span-10' } : undefined">
    <UPageHeader
      :title="page.title"
      :description="page.description"
      :headline="headline"
      :ui="{
        wrapper: 'flex-row items-center flex-wrap justify-between',
      }"
    >
      <template #links>
        <UButton
          v-for="(link, index) in (page as DocsPage).links"
          :key="index"
          size="sm"
          v-bind="link"
        />

        <DocsPageHeaderLinks />
      </template>
    </UPageHeader>

    <UPageBody>
      <ContentRenderer v-if="page" :value="page" />

      <div
        v-if="github"
        class="flex items-center gap-x-3 gap-y-1 max-sm:flex-wrap max-sm:justify-center"
      >
        <USeparator class="flex-1 max-sm:hidden" />
        <div
          class="flex items-center gap-2 text-sm text-muted max-sm:flex-wrap max-sm:justify-center"
        >
          <UButton
            variant="link"
            color="neutral"
            :to="editLink"
            target="_blank"
            icon="i-lucide-pen"
            :ui="{ leadingIcon: 'size-4' }"
          >
            {{ t('docs.edit') }}
          </UButton>
          <template v-if="github?.url">
            <span>{{ t('common.or') }}</span>
            <UButton
              variant="link"
              color="neutral"
              :to="`${github.url}/issues/new/choose`"
              target="_blank"
              icon="i-lucide-alert-circle"
              :ui="{ leadingIcon: 'size-4' }"
            >
              {{ t('docs.report') }}
            </UButton>
          </template>
        </div>
        <USeparator class="flex-1 max-sm:hidden" />
      </div>
      <UContentSurround
        v-if="surround?.some(Boolean)"
        as="nav"
        :aria-label="isLearn ? 'Chapter navigation' : 'Previous and next page'"
        :surround="surround"
      >
        <template #link-leading="{ link }">
          <template v-if="link.path === surround?.[1]?.path">
            <span>{{ isLearn ? 'Next chapter' : 'Next' }}</span>
            <UIcon
              name="i-lucide-arrow-right"
              class="size-4 shrink-0"
              aria-hidden="true"
            />
          </template>
          <template v-else>
            <UIcon
              name="i-lucide-arrow-left"
              class="size-4 shrink-0"
              aria-hidden="true"
            />
            <span>{{ isLearn ? 'Previous chapter' : 'Previous' }}</span>
          </template>
        </template>
      </UContentSurround>
    </UPageBody>

    <template v-if="!isOpen" #right>
      <DocsAsideRight :page="page" />
    </template>
  </UPage>
</template>
