# Contributing

Use Node 26 LTS and the lockfile. Follow the [setup and test commands](README.md#run-locally) from the project folder.

## Reproduce the issue

Use synthetic data. Use the smallest pair of CSV files that shows the problem. Include the separator, key and expected result. Keep personal data out of screenshots, fixtures and issue reports.

## Make the change

Start with a failing test. Keep CSV parsing and comparisons independent of React. Run `npx prettier --write src tests` before review. If you change a dependency, inspect its license and check the notices in the production build.

## Review the result

Run the tests and open the production preview. For interface changes, try the sample with a keyboard. Check focus order, error messages and result announcements with a screen reader. Inspect widths of 360, 768 and 1440 CSS pixels and use the browser's 200% zoom setting.

In the pull request, describe what changed, which checks you ran and any remaining limitations. Deployment requires a separate manual workflow run from main.
