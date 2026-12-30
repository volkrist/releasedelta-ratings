# ReleaseDelta · Which app complaints rose after the update?

Give QA a short list of things to reproduce. Compare two versions of one app using the reviews you already export from Google Play or the App Store.

**Example QA ticket · 2.4 → 2.5**

In this fictional sample, 1–2 star reviews rose from **1 of 5 (20%) to 3 of 5 (60%)**. Check startup first.

| Complaint in low ratings | 2.4 | 2.5 | Suggested QA check |
| --- | ---: | ---: | --- |
| Stability | 0 | 2 | Upgrade from 2.4, close the app and launch it again. Check whether it reaches the home screen. |
| Sign-in | 0 | 1 | Sign out and sign back in with a test account. Record any error. |

[See the ten sample reviews](release_check.py#L16) · [Inspect the expected topic counts](test_release_check.py#L9)

The checks are suggestions. With five reviews per version, the counts alone cannot establish that the update caused a bug.

**[Turn a review CSV into a QA checklist](#csv-to-a-qa-checklist)**

[Try the ratings demo](https://release-delta-reviews.lithegleam2.chatgpt.site/ratings?utm_source=github&utm_medium=readme&utm_campaign=ratings) to count ratings locally for free. For complaint topics, remove personal data first. With `--send --anonymized`, the Python client sends text and ratings for both releases in one API request. [RapidAPI plans](https://rapidapi.com/AlexSHVETSOV/api/releasedelta-app-review-analytics/pricing) include BASIC (5 requests per month, free) and PRO (300 requests per month, $9). Both have hard request caps.

**Need this report in Sheets, n8n or your issue tracker?** [Describe the integration](https://github.com/volkrist/releasedelta-ratings/issues/new?title=Integration%20request%20%E2%80%94%20&body=What%20should%20the%20report%20help%20you%20decide%3F%0ASource%20and%20column%20names%20%28two%20invented%20rows%20only%29%0ADestination%20and%20frequency%0AWhat%20would%20count%20as%20a%20successful%20first%20report%3F%0AIs%20this%20a%20paid%20integration%20request%20or%20a%20question%20about%20the%20existing%20tool%3F%0A%0AThis%20issue%20is%20public.%20Do%20not%20post%20files%2C%20real%20reviews%2C%20identifiers%2C%20keys%2C%20private%20links%20or%20contact%20details.) with two invented rows and what a successful report should contain. Issues are public. For private inquiries, message Alex on [RapidAPI](https://rapidapi.com/AlexSHVETSOV/api/releasedelta-app-review-analytics). Keep real reviews, keys and customer details out of messages.

[Compare complaints across apps](#compare-complaints-across-apps) · [Merge overlapping Apify exports](#merge-daily-apify-exports) · [Compare two markets](#weekly-report-for-multiple-apps) · [Prepare an API request](#compare-complaint-topics-for-one-market)

## Run it locally

[Try the interactive sample](https://release-delta-reviews.lithegleam2.chatgpt.site/ratings?utm_source=github&utm_medium=readme&utm_campaign=ratings) · [Download the standalone HTML](https://github.com/volkrist/releasedelta-ratings/raw/refs/heads/main/ratings.html) · [Report an import issue](https://github.com/volkrist/releasedelta-ratings/issues)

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

### How a larger sample changes the picture

Compare the share of 1–2 star reviews alongside the raw counts.

| Synthetic example | Version 2.4 | Version 2.5 |
| --- | ---: | ---: |
| Reviews | 100 | 200 |
| Reviews with 1–2 stars | 4 | 6 |
| Share with 1–2 stars | 4% | 3% |
| Mean rating | 3.88 | 3.91 |

Two more low ratings, yet their share fell by one percentage point. A small change like this can easily be noise. Check the underlying complaints before making a release decision.

## CSV to a QA checklist

[Download release_check.py](https://github.com/volkrist/releasedelta-ratings/raw/refs/heads/main/release_check.py) · [View the tests](test_release_check.py) · [RapidAPI plans and limits](https://rapidapi.com/AlexSHVETSOV/api/releasedelta-app-review-analytics/pricing)

Python 3.9+ with no extra packages. Run `python release_check.py` for a local example. Use one app, store, market and language per file, with comparable observation windows. Supply a comma-separated UTF-8 CSV with headers `version,rating,text`. Include `review_id` if available. Resolve repeated IDs and edits before comparing. Keep version labels as text. A blank text cell still counts toward the star distribution.

```sh
python release_check.py reviews.csv --before 2.4 --after 2.5
```

This prints a local Markdown table of counts, mean stars and low-rating shares. For a QA checklist of rising complaint topics, first remove all personal data and secrets from the text. The local filter catches some patterns only. Inspect the file yourself. Configure `RAPIDAPI_KEY` in your own environment using a local secret manager. Never put a key in a file, message or issue.

```sh
python release_check.py reviews.csv --before 2.4 --after 2.5 --send --anonymized > qa.md
```

The second command sends **one** comparison of ratings and text to ReleaseDelta through RapidAPI using your plan. It omits extra fields, including review IDs and authors. No retries or redirects. After a connection error, check usage before trying again. Limits are 5,000 reviews per release, 10,000 UTF-16 units per text, 4 MiB for the JSON request and 16 MiB for the local CSV.

In the built-in synthetic case the low-rating share goes from 20% to 60%. The [test response](test_release_check.py) for those rows flags **Stability** (+40 percentage points) and **Sign-in** (+20). One review can mention both. With only five reviews per version, use these as prompts for QA. The offline command never calls the API or classifies topics.

Run `python test_release_check.py` beside the client to check input handling, privacy filters, request limits and response formatting without an account.

## Compare complaints across apps

[Try the comparison in your browser](https://release-delta-reviews.lithegleam2.chatgpt.site/topics) or [download the standalone HTML](https://github.com/volkrist/releasedelta-ratings/raw/refs/heads/main/topic-comparison.html). The built-in example is fictional and uses no API calls.

| Topic | Northstar 2.4 → 2.5 | Orbit 4.1 → 4.2 | Juniper 7 → 8 |
| --- | ---: | ---: | ---: |
| Stability | +10 pp | +2 pp | −1 pp |
| Sign-in | +4 pp | +4 pp | +4 pp |
| Ads | −3 pp | Not reported | 0 pp |

Check Northstar’s stability first. Its share of reviews mentioning stability in a low rating went from 4/100 to 14/100. Sign-in complaints rose by the same amount across all three apps, so check for a shared issue before attributing it to one release.

1. Match the store, market, language and time windows. Save one [comparison response](#compare-complaint-topics-for-one-market) per app as JSON. Each new API comparison uses one call.
2. Click **Use my files**, enter an alias and both version numbers, then select the response for your app. Add up to five other apps. The first column stays fixed in the comparison order.
3. Review the counts and use **Print / Save PDF** to keep the report. An absent topic is marked **Not reported**. Only an explicit count of zero is treated as zero.

The viewer runs locally. It needs no API key, makes no requests and works with saved responses. Use aliases you can share and check the report before passing it on.

## Weekly report for multiple apps

[Open the report in your browser](https://release-delta-reviews.lithegleam2.chatgpt.site/portfolio?utm_source=github&utm_medium=readme&utm_campaign=portfolio) or start with [four example rows](weekly-reviews.csv).

In the synthetic Northstar example, low ratings across both markets fell from 40/400 to 28/400. In the US they rose from 4/100 to 14/100. The first row tells a QA lead which release and storefront to investigate.

| Use it in | How to start |
| --- | --- |
| Google Sheets | Add [the function](releasedelta-sheets.gs) to Apps Script. Put the CSV in A1:I5 with versions as plain text and enter `=RELEASEDELTA(A1:I5)` in an empty area. |
| n8n | Download [the workflow](releasedelta-n8n.json) and import the JSON. Run manually to see the example. Replace the sample node with one input item per app, store and market. |

The templates use aggregate counts only and contain no network calls. Keep each comparison to equivalent time windows. Use the count of one- and two-star reviews for each Low column and the count of all reviews for each Total column. The change is in percentage points. The 30-review threshold flags small samples for separate interpretation.

For a custom export, [request an integration](https://github.com/volkrist/releasedelta-ratings/issues) with invented rows and the output format you need.

## Merge daily Apify exports

A daily scrape can repeat yesterday’s reviews. A customer can also change a rating when they update an app. [Download the local merger](https://github.com/volkrist/releasedelta-ratings/raw/refs/heads/main/merge-reviews.mjs) to keep one latest observation per review in each country. It uses Node.js 20+ and makes no network calls.

```sh
node merge-reviews.mjs --demo
node merge-reviews.mjs 1001 ios 2.4 2.5 monday.json tuesday.json > markets.json
```

Replace the app ID, versions and filenames. Use `play` for Android. Select one source, consistent language settings, comparable time windows and the full rating range. Supply JSON arrays. These independent examples follow the documented fields of [Steadyline](https://apify.com/steadyline/app-store-reviews), [Cleanrow](https://apify.com/cleanrow/app-store-play-reviews), [Clearfeed](https://apify.com/clearfeed-data/app-store-google-play-reviews) and [Steadyrow](https://apify.com/steadyrow/app-reviews). For Steadyline, use the review’s `appVersion`. App metadata rows are ignored.

In the synthetic demo, review **b** moves from 2 stars on 2.4 to 4 stars on 2.5. The old 2-star observation disappears before counting. US ends at 0/1 versus 1/2 low ratings. GB has only one release and stays out of the comparison. This tiny example illustrates counting only.

[Open the portfolio report](https://release-delta-reviews.lithegleam2.chatgpt.site/portfolio?utm_source=github&utm_medium=readme&utm_campaign=merge) and load `markets.json`. The report file contains aggregate counts. Diagnostics go to stderr. Check exclusions, especially undated reviews and conflicting timestamps. Exports can miss edits if a source never updates its timestamps.

### Compare complaint topics for one market

First remove names, personal details and secrets from the review text locally. The optional command below **retains the text**. Inspect the file before sending it anywhere.

```sh
node merge-reviews.mjs 1001 ios 2.4 2.5 --request US monday.json tuesday.json > request.json
```

Paste the resulting body into [Compare App Reviews on RapidAPI](https://rapidapi.com/AlexSHVETSOV/api/releasedelta-app-review-analytics) when ready. Each comparison uses one call. [Check current plans](https://rapidapi.com/AlexSHVETSOV/api/releasedelta-app-review-analytics/pricing).

## From review events to release comparisons

Run the [offline Review Expert example](review-events.mjs) with Node.js 20 or later. This independent example follows the [public webhook sample](https://review.expert/integrations/webhooks). It uses invented events and needs no account.

```sh
node review-events.mjs > markets.json
```

Open `markets.json` in [ReleaseDelta Portfolio](https://release-delta-reviews.lithegleam2.chatgpt.site/portfolio?utm_source=github&utm_medium=example&utm_campaign=events). The US row goes from 2 of 50 low ratings to 6 of 50, an increase of 8 percentage points. The GB sample lacks a second version, so the script lists it separately on stderr.

For your own local analysis, import `compareEvents` and pass verified events plus `{app, store, previous, current}`. Use matching time windows, unfiltered ratings, and the app's external ID. The function returns counts by country, incomplete markets and skipped-event totals. It deduplicates within the supplied batch and rejects conflicting edits. It does not receive live webhooks or persist events. Keep raw customer data out of public issues.

## For developers

Run `node ratings-check.mjs` from this folder to check the parser and the comparison using Node.js. No install step is required.

If an export fails, [open an issue](https://github.com/volkrist/releasedelta-ratings/issues) with the column names and two invented rows. Keep customer data and keys out of the issue.

For automated reports using anonymized review text, see the [worked sign-in example](https://release-delta-reviews.lithegleam2.chatgpt.site/#login) and the [RapidAPI integration](https://rapidapi.com/AlexSHVETSOV/api/releasedelta-app-review-analytics).
