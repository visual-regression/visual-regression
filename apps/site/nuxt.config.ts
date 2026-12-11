export default defineNuxtConfig({
  extends: ['docus'],

  css: ['~/assets/css/main.css'],

  // The dark code theme (material-theme-palenight) colors comments #676E95,
  // 3:1 on the code block background; #9097BD is 5.2:1. Replaced in the parsed
  // pages, because passing a changed theme object would ship it in every page.
  hooks: {
    'content:file:afterParse'({ content }) {
      if (!content.body) return;
      content.body = JSON.parse(
        JSON.stringify(content.body).replaceAll(
          '--shiki-dark:#676E95',
          '--shiki-dark:#9097BD',
        ),
      );
    },
  },

  site: {
    url: 'https://visual-regression.dev',
    name: 'visual-regression.dev',
  },

  app: {
    head: {
      link: [
        // Docus adds `/favicon.ico`; the SVG wins in browsers that support it.
        { rel: 'icon', type: 'image/svg+xml', href: '/brand/mark.svg' },
        { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' },
      ],
    },
  },

  // Fully static: every route is prerendered by `nuxt generate` and served as
  // Cloudflare Pages static files (see `wrangler.jsonc`). No server at runtime.
  nitro: {
    prerender: {
      crawlLinks: true,
      routes: ['/'],
    },
  },

  // Docus ships an MCP server (`/mcp`) and page-header links to it, but that
  // needs a runtime. The site is static, so switch the module off rather than
  // advertise an endpoint that 404s.
  mcp: {
    enabled: false,
  },

  // The Docus assistant is off here, but its composable still creates two
  // local-storage keys on every visit; ours replaces it.
  imports: {
    imports: [
      {
        name: 'useAssistant',
        from: '~/composables/useAssistant',
        priority: 10,
      },
    ],
  },

  // The Image diff is a page of its own, not a content page, so the
  // content-driven sitemap and llms.txt would leave it out.
  sitemap: {
    urls: ['/image-diff'],
  },

  llms: {
    sections: [
      {
        title: 'Tools',
        description: 'Interactive pages that run in the browser.',
        links: [
          {
            title: 'Image diff',
            description:
              'Compare two images with exact pixels, pixelmatch, Resemble.js, SSIM and a perceptual hash, side by side. Nothing is uploaded.',
            href: 'https://visual-regression.dev/image-diff',
          },
          {
            title: 'Viewer',
            description:
              'Review a run in the browser: drop a visual-regression-manifest with its images, or a zip of them.',
            href: 'https://visual-regression.dev/viewer',
          },
          {
            title: 'Compare the tools',
            description:
              'Visual regression tools side by side, filterable, with a cost calculator.',
            href: 'https://visual-regression.dev/compare',
          },
        ],
      },
    ],
  },

  compatibilityDate: '2026-10-01',
});
