# The State of MDB Financing in the 21st Century

The source of the website at <https://luukhakvoort.github.io/mdb-explorer/>. It covers the lending that multilateral development banks have approved since 2002, operation by operation where the banks publish it, and which countries could borrow from each bank. It accompanies the master's thesis *The Grand Bazaar of Development Finance* (Bocconi University, 2026), which the site offers as a PDF.

## What is here

- `src/`: the pages (Observable Framework: Markdown and JavaScript), their components, and the data the site is built from (`src/data/`).
- `scripts/`: the data build (`build_site_data.py`), the steps after the site build, and the checks.

The site and the copy of this repository on GitHub are the public edition. For the banks that have not yet agreed to their records being republished, or whose terms are still being checked, the public edition holds totals by country, year, sector and type of operation, but not the records themselves. The logos not yet cleared are empty placeholders, and those banks are left off the logo wheel. The site's [Sources & licences](https://luukhakvoort.github.io/mdb-explorer/data/sources) page gives each bank's status.

## Building the site

You need Node.js 20 or later.

```sh
npm ci
npm run build   # writes the site to dist/
npm run dev     # previews it locally
```

The data in `src/data/` are already built. Rebuilding them (`scripts/build_site_data.py`, Python with DuckDB) needs the full data from the two companion repositories:

- the lending data: <https://github.com/LuukHakvoort/mdbs_scraper_corrected-public>
- the eligibility data: <https://github.com/LuukHakvoort/mdb_eligibility-public>

## Checks

- `scripts/check_site_data.py` checks the data. Among other things, the totals must reconcile, and the thesis's numbers must be reproduced.
- `scripts/check_site_pages.py` loads every page in headless Chromium (Playwright). It fails on errors, on missing values, and on any request to a third party.
- `scripts/check_accessibility.py` runs axe-core's WCAG 2.1 A and AA rules on every page.

## Citing and licences

`CITATION.cff` and the site's [Downloads](https://luukhakvoort.github.io/mdb-explorer/data/downloads#how-to-cite) page say how to cite the data. The site's texts and charts, and the data compilation and the fields derived in it, are licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The licence does not cover the thesis PDF, the banks' logos or the banks' own records, which keep their publishers' terms. The site's [Legal](https://luukhakvoort.github.io/mdb-explorer/about/legal) and Sources pages give the details.

## Contact

Luuk Hakvoort, <luuk.hakvoort@hetnet.nl>
