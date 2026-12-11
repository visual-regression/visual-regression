<script setup lang="ts">
const route = useRoute();
const { navigation, section } = useSiteNavigation();

// Learn and Manifest open their first page; Guides and Tools have no page of
// their own, so they open a menu with theirs.
const items = computed(() =>
  navigation.value.map((group) => {
    const pages = flattenSitePages(group.children);
    const active = section.value?.path === group.path;
    if (!VIRTUAL_SECTIONS.includes(group.path)) {
      return { label: group.title, to: pages[0]?.path, active };
    }
    return {
      label: group.title,
      active,
      children: pages.map((page) => ({
        label: page.title,
        to: page.path,
        icon: page.icon,
        active: route.path === page.path,
      })),
    };
  }),
);
</script>

<template>
  <div class="flex w-full items-center justify-between gap-4">
    <UNavigationMenu
      aria-label="Main"
      :items="items"
      variant="link"
      content-orientation="vertical"
    />
    <UContentSearchButton
      :collapsed="false"
      variant="soft"
      class="flex-grow"
      :ui="{
        leadingIcon: 'size-4 mx-0.5',
      }"
    />
  </div>
</template>
