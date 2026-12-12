// The examples the tool offers: the eight pairs of the guide, in its order,
// with the numbers measured there (data/diff-examples.json,
// scripts/make-diff-examples.mjs). The first one loads when the page opens
// without a pair in its address.
export interface Preset {
  id: string;
  label: string;
  /** what to look at, one sentence */
  hint: string;
  a: string;
  b: string;
}

export const presets: Preset[] = [
  {
    id: 'subpixel-text',
    label: 'Sub-pixel text',
    hint: 'Rendering noise, not a change: compare how many pixels each algorithm counts.',
    a: '/diff-examples/dashboard.png',
    b: '/diff-examples/subpixel-text.png',
  },
  {
    id: 'one-pixel-shift',
    label: '1 px shift',
    hint: 'The main column moved one pixel to the right: no algorithm here forgives it. Try the Blink view.',
    a: '/diff-examples/dashboard.png',
    b: '/diff-examples/one-pixel-shift.png',
  },
  {
    id: 'color-tint',
    label: 'Color tint',
    hint: 'A color drifted by three points: only a zero tolerance sees it. Set the pixelmatch threshold to 0.',
    a: '/diff-examples/checkout.png',
    b: '/diff-examples/color-tint.png',
  },
  {
    id: 'jpeg-compression',
    label: 'JPEG artifacts',
    hint: 'The same page through a JPEG: nothing changed, but look at the exact count.',
    a: '/diff-examples/blog-small.png',
    b: '/diff-examples/jpeg-compression.jpg',
  },
  {
    id: 'added-element',
    label: 'Added element',
    hint: 'A real regression, about 3% of the image: do all five algorithms see it?',
    a: '/diff-examples/dashboard.png',
    b: '/diff-examples/added-element.png',
  },
  {
    id: 'size-mismatch',
    label: 'Different sizes',
    hint: 'Two heights: the shorter image is padded, and the algorithms treat that differently.',
    a: '/diff-examples/settings-full.png',
    b: '/diff-examples/size-mismatch.png',
  },
  {
    id: 'noise',
    label: 'Noise',
    hint: 'Scattered noise nobody can see: the exact comparison counts it, the tolerant ones do not.',
    a: '/diff-examples/dashboard.png',
    b: '/diff-examples/noise.png',
  },
  {
    id: 'typo',
    label: 'One letter',
    hint: 'A real change smaller than the noise in the other examples: look how little each number moves.',
    a: '/diff-examples/dashboard.png',
    b: '/diff-examples/typo.png',
  },
];
