# ReleaseDelta · App ratings by version

[Try the interactive sample](https://release-delta-reviews.lithegleam2.chatgpt.site/ratings?utm_source=github&utm_medium=readme&utm_campaign=ratings) · [Download the standalone HTML](https://github.com/volkrist/releasedelta-ratings/raw/refs/heads/main/ratings.html) · [Report an import issue](https://github.com/volkrist/releasedelta-ratings/issues)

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

## Weekly report for multiple apps

[Open the report in your browser](https://release-delta-reviews.lithegleam2.chatgpt.site/portfolio?utm_source=github&utm_medium=readme&utm_campaign=portfolio) or start with [four example rows](weekly-reviews.csv).

In the synthetic Northstar example, low ratings across both markets fell from 40/400 to 28/400. In the US they rose from 4/100 to 14/100. The first row tells a QA lead which release and storefront to investigate.

| Use it in | How to start |
| --- | --- |
| Google Sheets | Add [the function](releasedelta-sheets.gs) to Apps Script. Put the CSV in A1:I5 with versions as plain text and enter `=RELEASEDELTA(A1:I5)` in an empty area. |
| n8n | Download [the workflow](releasedelta-n8n.json) and import the JSON. Run manually to see the example. Replace the sample node with one input item per app, store and market. |

The templates use aggregate counts only and contain no network calls. Keep each comparison to equivalent time windows. Use the count of one- and two-star reviews for each Low column and the count of all reviews for each Total column. The change is in percentage points. The 30-review threshold flags small samples for separate interpretation.

For a custom export, [request an integration](https://github.com/volkrist/releasedelta-ratings/issues) with invented rows and the output format you need.

## For developers

Run `node ratings-check.mjs` from this folder to check the parser and the comparison using Node.js. No install step is required.

If an export fails, [open an issue](https://github.com/volkrist/releasedelta-ratings/issues) with the column names and two invented rows. Keep customer data and keys out of the issue.

For automated reports using anonymized review text, see the [worked sign-in example](https://release-delta-reviews.lithegleam2.chatgpt.site/#login) and the [RapidAPI integration](https://rapidapi.com/AlexSHVETSOV/api/releasedelta-app-review-analytics).
