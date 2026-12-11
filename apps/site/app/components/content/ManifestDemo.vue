<script setup lang="ts">
// One manifest, any tool: the producing tool changes, the file does not.
// Paths, names and counts follow what each tool really leaves behind (see /manifest/converting).
import data from '~/generated/manifest.json';

interface Tab {
  label: string;
  how: string;
  commands: string[];
  // what the command prints when it is done
  output: string[];
  tool: { name: string; version: string };
  runner: { name: string; version: string };
  summary: { entries: number; passed: number; failed: number; needsHuman: number };
  name: string;
  images: { baseline: string; actual: string; diff: string };
}
const TABS: Tab[] = [
  {
    label: 'Cypress + pixsame',
    how: 'written by the plugin during the run',
    commands: ['npx cypress run'],
    output: ['✓ 42 screenshots compared, 2 failed', '✎ visual-regression-manifest.json written'],
    tool: { name: '@pixsame/cypress-plugin-visual-regression-diff', version: '4.3.0' },
    runner: { name: 'cypress', version: '16.1.0' },
    summary: { entries: 42, passed: 40, failed: 2, needsHuman: 2 },
    name: 'checkout summary_#0',
    images: {
      baseline: 'cypress/e2e/__image_snapshots__/checkout summary_#0.png',
      actual: 'cypress/e2e/__image_snapshots__/checkout summary_#0.actual.png',
      diff: 'cypress/e2e/__image_snapshots__/checkout summary_#0.diff.png',
    },
  },
  {
    label: 'Playwright',
    how: 'converted from the JSON report, which lists only the comparisons that did not pass',
    commands: [
      'npx playwright test --reporter=json > report.json',
      'npx visual-regression-manifest@beta convert playwright report.json',
    ],
    output: ['Wrote visual-regression-manifest.playwright.json: 2 comparisons, 0 passed, 2 failed, 0 without a baseline'],
    tool: { name: 'visual-regression-manifest', version: '1.0.0-beta.2' },
    runner: { name: 'playwright', version: '1.58.0' },
    summary: { entries: 2, passed: 0, failed: 2, needsHuman: 2 },
    name: 'checkout-summary-chromium-linux',
    images: {
      baseline: 'tests/checkout.spec.ts-snapshots/checkout-summary-chromium-linux.png',
      actual: 'test-results/checkout-summary-chromium/checkout-summary-actual.png',
      diff: 'test-results/checkout-summary-chromium/checkout-summary-diff.png',
    },
  },
  {
    label: 'Vitest',
    how: 'converted from the screenshot folders Vitest leaves in the project',
    commands: ['npx vitest run --browser', 'npx visual-regression-manifest@beta convert vitest'],
    output: ['Wrote visual-regression-manifest.vitest.json: 42 comparisons, 40 passed, 2 failed, 0 without a baseline'],
    tool: { name: 'visual-regression-manifest', version: '1.0.0-beta.2' },
    runner: { name: 'vitest', version: '4.1.2' },
    summary: { entries: 42, passed: 40, failed: 2, needsHuman: 2 },
    name: 'checkout-summary-chromium-linux',
    images: {
      baseline: 'src/__screenshots__/checkout.test.ts/checkout-summary-chromium-linux.png',
      actual: '.vitest/attachments/src/checkout.test.ts/checkout-summary-actual-chromium-linux.png',
      diff: '.vitest/attachments/src/checkout.test.ts/checkout-summary-diff-chromium-linux.png',
    },
  },
];
const active = ref(0);
const tab = computed(() => TABS[active.value]!);
</script>

<template>
  <div class="not-prose my-6 space-y-3">
    <div class="flex flex-wrap gap-1 border-b border-default" role="tablist" aria-label="Producing tool">
      <button
        v-for="(t, i) in TABS"
        :key="t.label"
        type="button"
        role="tab"
        :aria-selected="i === active"
        class="-mb-px border-b-2 px-3 py-2 text-sm font-medium transition"
        :class="i === active ? 'border-primary text-highlighted' : 'border-transparent text-muted hover:text-default'"
        @click="active = i"
      >
        {{ t.label }}
      </button>
    </div>
    <p class="text-xs text-muted">{{ tab.how }}</p>

    <div class="grid gap-3">
      <pre class="overflow-x-auto rounded-lg bg-zinc-900 p-4 font-mono text-xs leading-relaxed text-zinc-100"><template v-for="c in tab.commands" :key="c"><span class="text-zinc-500">$</span> {{ c }}
</template><template v-for="(line, i) in tab.output" :key="line">{{ line }}<span v-if="i === tab.output.length - 1" class="caret"></span>
</template></pre>

      <pre class="overflow-x-auto rounded-lg border border-default bg-elevated p-4 font-mono text-xs leading-relaxed">{
  <span class="text-primary">"reportFormat"</span>: "visual-regression-manifest",
  <span class="text-primary">"specVersion"</span>: "{{ data.specVersion }}",
  <span class="text-primary">"tool"</span>: { "name": "{{ tab.tool.name }}", "version": "{{ tab.tool.version }}" },
  <span class="text-primary">"runner"</span>: { "name": "{{ tab.runner.name }}", "version": "{{ tab.runner.version }}" },
  <span class="text-primary">"summary"</span>: { "entries": {{ tab.summary.entries }}, "passed": {{ tab.summary.passed }}, "failed": {{ tab.summary.failed }}, "needsHuman": {{ tab.summary.needsHuman }} },
  <span class="text-primary">"entries"</span>: [
    {
      "name": "{{ tab.name }}",
      "status": "failed",
      "comparison": { "diffRatio": 0.0231, "maxDiffRatio": 0.01, "colorThreshold": 0.1, "colorMetric": "yiq" },
      "images": {
        "baseline": { "path": "{{ tab.images.baseline }}" },
        "actual":   { "path": "{{ tab.images.actual }}" },
        "diff":     { "path": "{{ tab.images.diff }}" }
      }
    }
  ]
}</pre>
    </div>
    <p class="text-xs text-muted">
      The <code>tool</code>, the <code>runner</code>, the names and the paths change, but every manifest has the same keys, the same statuses and three images per entry. That is why a PR bot, a review app or the <NuxtLink to="/viewer" class="underline">viewer</NuxtLink> can read any of them.
    </p>
  </div>
</template>

<style scoped>
.caret::after {
  content: '▌';
  animation: blink 1s steps(1) infinite;
}
@keyframes blink {
  50% {
    opacity: 0;
  }
}
@media (prefers-reduced-motion: reduce) {
  .caret::after {
    animation: none;
  }
}
</style>
