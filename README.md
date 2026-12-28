# ReleaseDelta · App ratings by version

[Try the interactive sample](https://release-delta-reviews.lithegleam2.chatgpt.site/ratings.html?utm_source=github&utm_medium=readme&utm_campaign=ratings) · [Download the standalone HTML](https://github.com/volkrist/releasedelta-ratings/raw/refs/heads/main/ratings.html) · [Report an import issue](https://github.com/volkrist/releasedelta-ratings/issues)

Did the latest release get more low ratings because it reached more people? Compare the share of 1–2 star reviews alongside the raw counts.

| Synthetic example | Version 2.4 | Version 2.5 |
| --- | ---: | ---: |
| Reviews | 100 | 200 |
| Reviews with 1–2 stars | 4 | 6 |
| Share with 1–2 stars | 4% | 3% |
| Mean rating | 3.88 | 3.91 |

Two more low ratings, yet their share fell by one percentage point. A small change like this can easily be noise. Check the underlying complaints before making a release decision.

## Run it locally

1. Download `ratings.html` and open it in your browser. It works offline without packages, a key or a sign-up.
2. Choose a UTF-8 CSV or a JSON array with at least two versions and integer ratings from 1 to 5. The example below is a separate four-row import you can save as `demo.csv`.
3. Select the previous and current versions. Copy the summary or download the report for your QA ticket.

```csv
version,rating
2.4,1
2.4,4
2.5,5
2.5,3
```

The tool reads the file locally. You can leave out review text, names and email addresses. It accepts up to 8 MiB and 120,000 rows. Common headings like `App Version Name` and `Star Rating` work too.

Keep the store, app, country, language and observation window comparable. Keep the latest revision of each review. Duplicate IDs stop the import when IDs are supplied. Rows without a version are skipped. This describes the reviews in your file. It does not estimate all users' experience.

## For developers

Run `node ratings-check.mjs` from this folder to check the parser and the comparison using Node.js. No install step is required.

If an export fails, [open an issue](https://github.com/volkrist/releasedelta-ratings/issues) with the column names and two invented rows. Keep customer data and keys out of the issue.

For automated reports using anonymized review text, see the [worked sign-in example](https://release-delta-reviews.lithegleam2.chatgpt.site/#login) and the [RapidAPI integration](https://rapidapi.com/AlexSHVETSOV/api/releasedelta-app-review-analytics).
