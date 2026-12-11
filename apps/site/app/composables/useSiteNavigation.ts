import type { ContentNavigationItem } from '@nuxt/content';

// One structure for the header, the sidebar, the mobile menu, the footer,
// search and previous/next: Learn · Guides · Tools · Manifest. The content
// folders do not match it (the guides sit in two places and the Image diff is
// a page of its own, not a content page), so the tree is rebuilt here from
// the content navigation.

interface SitePage {
  path: string;
  title: string;
  icon?: string;
  description?: string;
}

const GUIDES: SitePage[] = [
  { path: '/diff-algorithms', title: 'Diff algorithms' },
  { path: '/deep-dives/diff-engines', title: 'Types of visual diffing' },
];

const TOOLS: SitePage[] = [
  { path: '/compare', title: 'Compare the tools' },
  {
    path: '/image-diff',
    title: 'Image diff',
    icon: 'i-lucide-images',
    description:
      'Compare two images with exact pixels, pixelmatch, Resemble.js, SSIM and a perceptual hash, side by side, in your browser.',
  },
  { path: '/viewer', title: 'Viewer' },
  { path: '/viewer/cli', title: 'Viewer command line' },
];

/** Groups that exist only in the navigation: there is no page at their path. */
export const VIRTUAL_SECTIONS = ['/guides', '/tools'];

export const flattenSitePages = (
  items: ContentNavigationItem[] = [],
): ContentNavigationItem[] =>
  items.flatMap((item) =>
    item.children?.length ? flattenSitePages(item.children) : [item],
  );

export function buildSiteNavigation(
  content: ContentNavigationItem[] = [],
): ContentNavigationItem[] {
  const pages = new Map(
    flattenSitePages(content).map((page) => [page.path, page]),
  );
  const pick = (list: SitePage[]): ContentNavigationItem[] =>
    list.map((page) => ({ ...pages.get(page.path), ...page }));
  const group = (path: string) => content.find((item) => item.path === path);

  return [
    group('/learn'),
    {
      title: 'Guides',
      path: '/guides',
      icon: 'i-lucide-telescope',
      children: pick(GUIDES),
    },
    {
      title: 'Tools',
      path: '/tools',
      icon: 'i-lucide-wrench',
      children: pick(TOOLS),
    },
    group('/manifest'),
  ].filter((item) => item !== undefined);
}

export function useSiteNavigation() {
  const route = useRoute();
  const content = inject<Ref<ContentNavigationItem[]>>('navigation');

  const navigation = computed(() => buildSiteNavigation(content?.value));

  /** The section the current page belongs to, if any. */
  const section = computed(() =>
    navigation.value.find((item) =>
      flattenSitePages(item.children).some((page) => page.path === route.path),
    ),
  );

  return { navigation, section };
}
