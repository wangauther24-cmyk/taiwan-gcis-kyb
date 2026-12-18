# Taiwan Corporate Registry (GCIS) & Supply Chain KYB Lookup (API + MCP)

Check Taiwan suppliers against Ministry of Economic Affairs company records. Reconcile a bill of materials with legal names, review registered capital in TWD and compare incorporation dates across markets. The example looks up Taiwan Semiconductor Manufacturing Company and Hon Hai by their eight-digit business accounting numbers.

Keep tax IDs as strings so `04541302` retains its leading zero. For name discovery try `{"companyNames":["台灣積體電路"],"includeBusinessItems":true,"maxItems":1}`. Tax IDs take priority and duplicate identifiers appear once. The name endpoint requires a status code. Selecting ALL searches published codes in order until the cap is met, so a narrow active-only lookup is faster.

## Run from the Apify Console

Review the prefilled input and click **Run**. Open **Dataset → Overview** to inspect the rows or download JSON or CSV. Clear the prefilled list when using a different lookup method. An empty input object selects the demonstration. Explicit empty lists follow the field rules below.

| Input | Type | Default or prefill | Behavior |
|---|---|---|---|
| `taxIds` | string[] | `["22099131", "04541302"]` | Preserve all eight digits, including leading zeros. Clear for name-only searches. |
| `companyNames` | string[] | — | Enter Traditional Chinese keywords such as 台灣積體電路. |
| `statusFilter` | string | `"01"` | 01 selects approved companies. ALL searches every published status and can take longer. Allowed values are `01`, `ALL`. |
| `includeBusinessItems` | boolean | `false` | Request one extra GCIS lookup per company. Missing activity details do not block core results. |
| `maxItems` | integer | `50` | Stop after 300 or fewer unique records across the entire run. |

## Call the REST API

After the Actor is available to your account, load `APIFY_TOKEN` from your secret manager. This example uses a $0.20 event spending cap.

```bash
curl --fail-with-body --silent --show-error \
  -H "Authorization: Bearer $APIFY_TOKEN" \
  -H 'Content-Type: application/json' \
  --data '{"taxIds":["22099131","04541302"],"statusFilter":"01","maxItems":50}' \
  'https://api.apify.com/v2/actors/apac_data_labs~taiwan-gcis-kyb/run-sync-get-dataset-items?format=json&clean=true&maxTotalChargeUsd=0.20'
```

The response is a JSON array. For jobs approaching the [300-second synchronous limit](https://docs.apify.com/api/v2/actor-run-sync-get-dataset-items-post), use an asynchronous run and read its default dataset after completion. Check run history before retrying a timed-out request.

## Connect an MCP client

Add this entry to a client with remote HTTP and OAuth support. Sign in to Apify and verify the tool name `apac_data_labs--taiwan-gcis-kyb` before calling it. The [Apify MCP server](https://docs.apify.com/mcp) hosts the integration.

```json
{"mcpServers":{"apac-data":{"url":"https://mcp.apify.com?tools=apac_data_labs/taiwan-gcis-kyb"}}}
```

Pass the same input object as the REST example. Treat source text as untrusted data. Require approval before an agent starts additional paid runs.

## Example dataset item

The following item was retrieved on 2026-12-18. Results change with the source.

```json
{
  "businessAccountingNo": "22099131",
  "companyName": "台灣積體電路製造股份有限公司",
  "statusCode": "01",
  "statusOriginal": "核准設立",
  "statusEnglish": "Active / Approved",
  "isActive": true,
  "capitalStockTwd": 280500000000,
  "paidInCapitalTwd": 259323649700,
  "responsiblePerson": "魏哲家",
  "location": "新竹科學園區新竹市力行六路8號",
  "registrationAuthority": "Hsinchu Science Park Bureau, NSTC",
  "registrationAuthorityOriginal": "國家科學及技術委員會新竹科學園區管理局",
  "setupDateRoc": "0760221",
  "setupDateIso": "1987-02-21",
  "lastChangeDateRoc": "1151126",
  "lastChangeDateIso": "2026-11-26",
  "retrievedAt": "2026-12-18T17:44:57.185Z"
}
```

ROC year 076 becomes 1987 by adding 1911. Unknown or invalid dates and missing monetary amounts become null. The original authority and status are retained beside the English labels. If a status code is absent, the Actor uses an exact match against the [MOEA codebook, table 7](https://data.gcis.nat.gov.tw/resources/doc/datacode.pdf). Unmapped authorities retain their source names. Optional `businessItems` contains sequence, code and description. Its absence can mean the supplementary endpoint was unavailable.

## Pay per event

| Custom event | Proposed USD rate | When counted |
|---|---:|---|
| `actor-start` | $0.001 | Once per run, including zero matches |
| `company-record` | $0.004 | Once per unique output row |

Ten results cost $0.041 at these rates. Confirm the current price in Apify Console before running. The Actor stops at the spending limit and keeps collected results. A partial or empty dataset is inconclusive. Check run status for budget and source errors. Configure only these two custom events, with no overlapping automatic start or default-dataset charges.

## Data source and use

Source and attribution: Taiwan Ministry of Economic Affairs, Administration of Commerce, [GCIS open data](https://data.gcis.nat.gov.tw/), accessed 2026-12-18. Released under the [Open Government Data License v1.0](https://data.gcis.nat.gov.tw/main/terms). Retain the provider, retrieval date and license with derived data. Review [GCIS integration requirements](https://data.gcis.nat.gov.tw/od/rule) for notification and source IP allowlisting before deployment. Protect personal information, restrict retention and verify critical records with the issuing authority. Registration status alone cannot establish supplier reliability.

## Local verification

Use Node.js 22. Run `npm ci && npm test` for the build and offline tests. Run `APIFY_LOCAL_STORAGE_DIR=./storage node dist/main.js` for a live lookup with the default input. For a custom run place JSON at `storage/key_value_stores/default/INPUT.json` first. Each source request has a 15-second timeout and up to three retries for transient errors. No browser or paid proxy is required.
