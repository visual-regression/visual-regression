---
seo:
  title: Visual regression testing, explained and compared
  description: Learn visual regression testing, compare the tools, and share one run manifest between them.
---

::u-page-hero
#headline
:brand-mark{class="mx-auto size-16"}

#title
:hero-headline

#description
Learn how visual regression testing works and compare the existing tools. [Help us shape](https://github.com/visual-regression/visual-regression/blob/main/CONTRIBUTING.md) one run manifest standard that any tool can write and any reporting/reviewing library can read.

#links
  :::u-button
  ---
  color: neutral
  size: xl
  to: /learn/what-is-visual-regression-testing
  trailing-icon: i-lucide-arrow-right
  ---
  Start learning
  :::

  :::u-button
  ---
  color: neutral
  size: xl
  to: /manifest
  variant: outline
  ---
  The run manifest
  :::
::

:scroll-hint

::u-page-section
#title
Tools

#description
Three things you can use right away, in your browser.

#default
  :::u-page-grid
    ::::u-page-card
    ---
    icon: i-lucide-images
    title: Image diff
    to: /image-diff
    spotlight: true
    ---
    #description
    Drop two images and see what five diff algorithms make of the difference. Nothing is uploaded.
    ::::

    ::::u-page-card
    ---
    icon: i-lucide-eye
    title: Viewer
    to: /viewer
    spotlight: true
    ---
    #description
    Drop a run manifest with its images, or a zip of them, and review baseline, actual and diff side by side.
    ::::

    ::::u-page-card
    ---
    icon: i-lucide-scale
    title: Compare the tools
    to: /compare
    spotlight: true
    ---
    #description
    Runner integrations, hosted review services and mobile tools, compared on facts from their own docs.
    ::::
  :::
::

::u-page-section
#title
Start here

#description
A short tutorial: five chapters and an FAQ. Read them in order or start with the one you prefer.

#default
:learn-path
::

::u-page-section
#title
Guides

#description
Once the basics are in place, the place to continue.

#default
  :::u-page-grid{class="lg:grid-cols-2"}
    ::::u-page-card
    ---
    icon: i-lucide-git-compare
    title: Diff algorithms
    to: /diff-algorithms
    spotlight: true
    ---
    #description
    Exact pixels, pixelmatch, Resemble.js, SSIM and a perceptual hash, measured on the same example images. Pick by situation.
    ::::

    ::::u-page-card
    ---
    icon: i-lucide-telescope
    title: Types of visual diffing
    to: /deep-dives/diff-engines
    spotlight: true
    ---
    #description
    Exact, tolerance-based, shift-tolerant, structural, hash-based and layout-aware comparison: what each type measures, what it ignores and which to pick.
    ::::
  :::
::

::u-page-section
#title
Compare the tools

#description
Four tools as a sample: two local runners, a hosted service and a self-contained tool. The full comparison has every tool.

#default
:tools-teaser
::

::u-page-section
#title
Diff algorithms

#description
Exact pixels, pixelmatch, Resemble.js, SSIM and a perceptual hash answer different questions. Pick by situation, with every claim measured on real example images.

#default
:diff-algorithm-cards{limit="3" class="mx-auto max-w-4xl"}

:diff-home-links
::
