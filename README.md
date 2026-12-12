# Rowproof

Rowproof compares two CSV reports by ID, even if someone rearranged the rows or columns. When yesterday's `00123` appears as `123` today, you can inspect both records before deciding whether a spreadsheet dropped the zeros.

[Open the live demo](https://robenhoxha00.github.io/rowproof/) · [Run locally](#run-locally) · [How it works](#how-it-works) · [![Build and browser tests](https://github.com/robenhoxha00/rowproof/actions/workflows/checks.yml/badge.svg?branch=main&event=push)](https://github.com/robenhoxha00/rowproof/actions/workflows/checks.yml)

![Two file selectors and the shared key field](docs/start.png)

## Try the example

1. Choose **Try sample reports** to compare [yesterday](fixtures/yesterday.csv) with [today](fixtures/today.csv).
2. Open **Inspect original rows**. The IDs `00123` and `123` might refer to the same person. Rowproof keeps them separate so you can check.
3. Select **Modified**, then **B7**. Sam's status changed from Open to Paid.
4. Choose **Export JSON** to save the complete report, including rows hidden by filters.

![Rowproof flags 00123 and 123 for review](docs/warning.png)

Each sample file contains four rows. Two IDs match across files, one changed and one stayed the same. The other rows account for two additions and two removals. The warning refers to one of each.

[Inspect the changed row](docs/change.png) · [Preview the export](docs/export.png)

## Compare your own reports

Drop each report into its box or choose it from your device. Use **Swap files** if the dates are reversed. Open **Preview** to check each report. If the columns look wrong, select comma, semicolon or tab for that file. Pick the shared column that identifies each record and choose **Compare files**. From the results, choose **Edit files** to change your selection.

Use UTF-8 CSV files with a header. Each file can contain up to 25,000 data rows and 100 columns within 5 MiB. Correct blank or duplicate IDs in the source file before retrying. Capitalization and spaces matter. Record numbers count the header and blank lines. A quoted multiline field belongs to one record.

If the ID is the only shared column, you can check which records appear in each file. Rowproof lists added and removed columns separately. A wide report with many changes can take more memory to export.

The JSON file uses schema version 1. It includes the key, totals, column changes, warnings and original values for every row. Check the contents before sharing.

## Privacy

Rowproof reads and compares files in your browser. The app keeps inputs in memory and makes no upload requests. Refresh to clear the session. Downloaded reports remain on your device. On GitHub Pages, the host logs visitor IP addresses for security. [GitHub Pages hosting details](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages)

## Run locally

Use Node.js 26.13.1 or a newer 26.x release with npm.

```sh
git clone https://github.com/robenhoxha00/rowproof.git
cd rowproof
npm ci
npm run dev
```

Open the address Vite prints in the terminal, including `/rowproof/`.

## Check your changes

Stop the development server with Ctrl+C. Install the Playwright browsers once per Playwright version.

```sh
npx playwright install chromium firefox
npm run lint
npm run typecheck
npm test
npm run build
npm run test:e2e
```

Playwright tests the production build in Chromium and Firefox with one worker. It checks sample interactions, network requests, layout and selected accessibility rules. The scale test builds two 25,000-row files in memory. To inspect the build yourself, run `npm run preview`. See [Contributing](CONTRIBUTING.md) for manual checks.

## How it works

```mermaid
flowchart LR
  A[CSV inputs] --> B[Dedicated worker]
  B --> C[UTF-8 and CSV validation]
  C --> D[Exact key index]
  D --> E[Warnings and row details]
  E --> F[JSON download]
```

The [comparison engine](src/compare.ts) checks UTF-8 and quoting, then reads fields as strings. It detects the separator from the first unquoted delimiter in the header. [Papa Parse configuration](https://www.papaparse.com/docs.html) · [UTF-8 decoding](https://developer.mozilla.org/en-US/docs/Web/API/TextDecoder/TextDecoder)

Maps match IDs exactly. A second lookup groups unmatched digit strings after removing leading zeros, keeping one zero for an all-zero ID. Several candidates in a group make it ambiguous. Only shared fields other than the ID count toward modifications.

For N total rows, C columns and B input bytes, expected work is O(B + NC + C²) including header lookups. Input storage, worker copies and comparison results use O(B + NC) space.

## Interface sources

The interface uses [Emerald Slate](https://21st.dev/community/themes/emerald-slate) by serafimcloud. The two file selectors use [react-dropzone](https://react-dropzone.js.org/) and follow the [Joyco dropzone](https://21st.dev/@joyco/components/file-dropzone) interaction pattern. Shared controls use [shadcn/ui](https://ui.shadcn.com/), Radix and Lucide. See the [shadcn license](public/shadcn-LICENSE.md).

## Deployment and licenses

[GitHub Actions](.github/workflows/checks.yml) checks pushes and pull requests. To deploy an approved release, select GitHub Actions in Pages settings. Run the workflow manually on main with **deploy** selected. Keep the repository name aligned with the Vite base path. [Vite paths](https://vite.dev/guide/build) · [Pages settings](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

The original code is available under the [MIT license](LICENSE). Third-party materials keep their own licenses. The production build includes third-party copyright and license notices in `dist/third-party-licenses.txt`, including IBM Plex Sans under the SIL Open Font License. The accessibility target is [WCAG 2.2 AA](https://www.w3.org/TR/WCAG22/).
