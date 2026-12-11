<script setup lang="ts">
const appConfig = useAppConfig();
const { navigation } = useSiteNavigation();

const columns = computed(() => [
  ...navigation.value.map((group) => ({
    label: group.title,
    children: flattenSitePages(group.children).map((page) => ({
      label: page.title,
      to: page.path,
    })),
  })),
  {
    label: 'Project',
    children: [
      {
        label: 'Source on GitHub',
        to: appConfig.github?.url,
        target: '_blank',
      },
      { label: 'pixsame', to: 'https://pixsame.com', target: '_blank' },
      { label: 'Privacy', to: '/privacy' },
    ],
  },
]);
</script>

<template>
  <UFooter>
    <template #top>
      <UContainer>
        <UFooterColumns aria-label="Footer" :columns="columns" />
      </UContainer>
    </template>

    <template #left>
      <AppFooterLeft />
    </template>

    <template #right>
      <AppFooterRight />
    </template>
  </UFooter>
</template>
