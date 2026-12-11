<script setup lang="ts">
// Override of the Docus component. Search follows the site structure
// (useSiteNavigation) instead of the content folders, and gets entries for
// what the content index cannot see: the Image diff (not a content page), the
// Privacy page (not in the navigation) and the tool list and cost calculator
// (rendered by components from data).
import type { ContentNavigationItem } from '@nuxt/content';

defineProps<{
  // Passed by the Docus app shell; search uses the site structure instead.
  navigation?: ContentNavigationItem[];
}>();

const { forced: forcedColorMode } = useDocusColorMode();
const { navigation: siteNavigation } = useSiteNavigation();

const searchNavigation = computed<ContentNavigationItem[]>(() => [
  ...siteNavigation.value,
  {
    title: 'Project',
    path: '/project',
    children: [
      { title: 'Privacy', path: '/privacy', icon: 'i-lucide-shield-check' },
    ],
  },
]);

const { data: sections } = useLazyAsyncData(
  'search_docs',
  () => queryCollectionSearchSections('docs'),
  { server: false },
);
const { data: tools } = useLazyAsyncData(
  'search_tools',
  () => queryCollection('tools').select('name').all(),
  { server: false },
);

const files = computed(() => [
  ...(sections.value ?? []),
  {
    id: '/image-diff',
    title: 'Image diff',
    titles: [],
    level: 1,
    content:
      'Online image diff tool: compare two images in your browser with exact pixels, pixelmatch, Resemble.js, SSIM and a perceptual hash. Nothing is uploaded.',
  },
  {
    id: '/compare#tools',
    title: 'Tool list',
    titles: ['Compare the tools'],
    level: 2,
    content: (tools.value ?? []).map((tool) => tool.name).join(', '),
  },
  {
    id: '/compare#estimate-the-cost',
    title: 'Cost calculator',
    titles: ['Compare the tools'],
    level: 2,
    content:
      'Pricing: estimate what each paid tool costs per month for your number of screenshots and seats.',
  },
]);
</script>

<template>
  <LazyUContentSearch
    :files="files"
    :navigation="searchNavigation"
    :color-mode="!forcedColorMode"
  />
</template>
