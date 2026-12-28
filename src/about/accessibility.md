---
title: Accessibility statement
---

```js
import {CONTACT} from "../components/site.js";
```

# Accessibility statement

<p class="note-inline">Prepared on 27 December 2026, from a review of the site that day</p>

I want everyone to be able to use this website, including people who use a screen reader, a keyboard instead of a mouse, screen magnification or other assistive technology. The aim is to meet the Web Content Accessibility Guidelines ([WCAG 2.1](https://www.w3.org/TR/WCAG21/)) at level AA.

This is a personal, non-commercial site, so the EU accessibility laws for public-sector websites ([Directive (EU) 2016/2102](https://eur-lex.europa.eu/eli/dir/2016/2102/oj)) and for products and services sold to consumers (the European Accessibility Act, [Directive (EU) 2019/882](https://eur-lex.europa.eu/eli/dir/2019/882/oj)) do not apply to it. This statement follows their model voluntarily.

## Conformance

The site is **partially conformant** with WCAG 2.1 level AA: most of it conforms, with the exceptions listed under [Known limitations](#known-limitations).

## What is in place

- Every chart has a **Table** tab with the same data as a plain table, and a CSV download. Screen readers announce each chart by its title and point to that tab.
- All filters, tabs and buttons are standard controls with labels, and work with a keyboard. In a chart, the arrow keys move between its tabs (Chart, Map, Table).
- The globe works without dragging: the country search selects a country and turns the globe to it; with the globe focused, the arrow keys rotate it and + and − zoom; and there are zoom and reset buttons. It never spins by itself, and if your system is set to reduce motion, it jumps to a country instead of turning.
- Text and controls meet the 4.5:1 contrast minimum, links in running text are underlined, the page language is declared, and you can zoom in, including on phones.
- Pages reflow to a width of 320 pixels (the equivalent of 400% zoom) without sideways scrolling; only wide data tables scroll, inside their own frame.
- The thesis PDF is a tagged PDF with its language set. The tags of the thesis text come from Microsoft Word; those of the cover and title page, added later, from Chromium, and the cover picture has a text alternative. They have not been checked by hand.

## Known limitations

- **Colours in charts and maps.** Some series and map colours have less than 3:1 contrast with their neighbours or the background (WCAG 1.4.11). The legends and each chart’s Table tab give the same information without relying on colour.
- **Tooltips.** Exact values appear on hover or touch only; with a keyboard, use the Table tab.
- **Maps.** Selecting a country by clicking it on a map needs a mouse or touch; with a keyboard, use the country search next to the map.
- **Testing.** The site has been checked with automated tools and by me, but not yet by users of assistive technology or in depth with screen readers, so there may be problems these checks missed.

## How the site was checked

On 27 December 2026, every page was tested with [axe-core](https://github.com/dequelabs/axe-core) 4.14 against the WCAG 2.0 and 2.1 level A and AA rules, with no failures, and checked for reflow at a width of 320 pixels. Automated tools find only some accessibility problems.

## Feedback

```js
display(html`<p>If something on this site does not work for you, or you need its content in another form (for example the data behind a chart, or the thesis as plain text), please write to me at <a href=${CONTACT.href}>${CONTACT.email}</a>. I will reply and, where I can, fix the problem.</p>`);
```
