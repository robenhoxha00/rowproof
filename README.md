# Rowproof

Compare daily CSV exports by exact ID even when columns and records move. Investigate spreadsheet damage without guessing which records belong together.

![Synthetic report warning for 00123 and 123](docs/warning.png)

## Walkthrough

Select **Try sample reports** to load [yesterday](fixtures/yesterday.csv) and [today](fixtures/today.csv). Inspect 00123 and 123 in their original rows. They remain separate. Filter to Modified and open B7 to see Open → Paid. Export JSON to preserve the evidence.

The four rows on each side produce two additions, two removals, one modification and one unchanged record. Each input reconciles as two unmatched plus two matched rows. One warning overlaps those counts.

## Local setup

Use Node 26 LTS (tested with 26.13.1) and npm 11. From this directory run

```sh
npm ci
npx playwright install chromium firefox
npm run dev
```

Open the printed URL under `/rowproof/`. For the production preview run `npm run build` followed by `npm run preview`.

## Verification

```sh
npm run lint
npm run typecheck
npm test
npm run build
npm run test:e2e
```

Playwright starts a loopback server and uses one worker. Browser tests use Chromium and Firefox, check request URLs, exercise the sample, and run selected axe accessibility rules. Keyboard and assistive technology review complement automated checks. The scale test generates 25,000 rows per file in memory and times the comparison through visible results.

## Design

```mermaid
flowchart LR
  A[CSV inputs] --> B[Dedicated worker]
  B --> C[UTF-8 and CSV validation]
  C --> D[Exact key index]
  D --> E[Warnings and row details]
  E --> F[JSON download]
```

[Comparison logic](src/compare.ts) decodes UTF-8 strictly and validates quoting before Papa Parse reads arrays with dynamic typing disabled. A header is required. Automatic detection uses the first unquoted comma, semicolon or tab in the header. Override it for unusual headers. Keys and headers preserve whitespace and case. Duplicate and blank keys stop comparison.

Maps join exact strings. Only unmatched ASCII digits enter a second index that strips leading zeros while keeping one zero. This can surface unrelated IDs, so even unique candidates require human review. Shared non-key fields determine modifications. For N total rows, C columns and B input bytes, expected work is O(B + NC + C²) including schema lookups. The inputs, output and worker copies require O(B + NC) space.

Each file allows 5 MiB, 25,000 data rows and 100 columns. Wide reports with many changes can consume substantial memory during export. CSV only. No fuzzy matching or automatic repair.

See [Papa Parse configuration](https://www.papaparse.com/docs.html) and [fatal UTF-8 decoding](https://developer.mozilla.org/en-US/docs/Web/API/TextDecoder/TextDecoder).

## Privacy and delivery

Inputs stay in memory. Editing cancels prior work. Refresh clears the session. The saved schema version 1 JSON includes both header arrays and original values for all records, including unchanged rows. Runtime code and workers are served locally from the build.

Pushes and pull requests run checks. For a separately authorized release, select GitHub Actions as the Pages source, then manually run the workflow on main with deploy selected. The [Vite base path](https://vite.dev/guide/build) matches the repository name. See [GitHub Pages configuration](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site) and [WCAG 2.2](https://www.w3.org/TR/WCAG22/).

## License

MIT proposed, pending owner approval before public release.
