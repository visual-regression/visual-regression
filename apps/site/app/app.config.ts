export default defineAppConfig({
  docus: {
    locale: 'en',
  },
  seo: {
    title: 'visual-regression.dev',
    description:
      'Learn visual regression testing, compare the tools, and share one run manifest between them.',
  },
  header: {
    title: 'visual-regression.dev',
    logo: false,
  },
  // Narrow-screen fixes (320px). Classes merge into the Nuxt UI defaults.
  ui: {
    prose: {
      // Inline code is `inline-block`, so long paths such as
      // `build/test-results/roborazzi/<variant>/results-summary.json` could
      // not wrap and pushed the page wider than the viewport.
      code: { base: 'max-w-full wrap-anywhere' },
      // The collapsible toggle is a tinted button instead of muted text, so
      // readers notice there is something to open. Light mode uses emerald-700
      // for contrast; the primary green is only ~2.5:1 on white.
      collapsible: {
        slots: {
          trigger:
            'w-full rounded-md border border-primary/40 bg-primary/5 px-3 py-2 font-medium hover:border-primary hover:bg-primary/10',
          triggerIcon: 'text-emerald-700 dark:text-primary',
          triggerLabel: 'text-emerald-700 dark:text-primary',
        },
      },
    },
    // Sidebar, "On this page" and footer labels wrap instead of being cut off with
    // an ellipsis.
    contentNavigation: {
      slots: { linkTitle: 'overflow-visible text-clip whitespace-normal' },
    },
    contentToc: {
      slots: { linkText: 'overflow-visible text-clip whitespace-normal' },
    },
    footerColumns: {
      slots: { linkLabel: 'overflow-visible text-clip whitespace-normal' },
    },
    // "Previous / next" cards: icon and label share one line, and the
    // next card uses the primary color. The label comes from the slot in
    // app/pages/[[lang]]/[...slug].vue.
    contentSurround: {
      slots: {
        link: 'px-5 py-4',
        linkLeading:
          'mb-3.5 gap-2 rounded-none bg-transparent p-0 ring-0 group-hover:bg-transparent group-hover:ring-0 text-xs font-medium uppercase tracking-wide text-muted',
        linkTitle: 'mb-0.5',
      },
      variants: {
        direction: {
          right: {
            // Nuxt UI only passes `direction` to `link` and `linkLeadingIcon`,
            // so color the label and title through descendant selectors. Light mode
            // uses emerald-700 (~5:1 on white); the primary green is only ~2.5:1.
            link: 'border-primary/40 bg-primary/5 hover:bg-primary/10 hover:border-primary [&_[data-slot=linkLeading]]:text-emerald-700 [&_[data-slot=linkTitle]]:text-emerald-700 dark:[&_[data-slot=linkLeading]]:text-primary dark:[&_[data-slot=linkTitle]]:text-primary',
          },
        },
      },
    },
  },
  github: {
    url: 'https://github.com/visual-regression/visual-regression',
    branch: 'main',
    rootDir: 'apps/site',
  },
});
