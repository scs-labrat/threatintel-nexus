# ThreatIntel Nexus — guidance for MCP clients

ThreatIntel Nexus is a threat intelligence platform built around **cases**. Every
document, indicator and relationship belongs to exactly one case, so almost every
question starts by finding the case.

## Terms used in this app

- **Case** — one investigation. Has a name, status, priority, TLP classification and owner.
- **Document** — an imported file (Persian or English). Carries a summary, key findings,
  a threat level and the analyst who imported it.
- **ThreatEntity** — one indicator or entity extracted from documents: IP address, domain,
  URL, file hash, file path, email, credential, threat actor, malware, vulnerability, tool,
  technique or data category. Fields include severity, role (attacker infrastructure,
  victim, tooling, legitimate, unknown), confidence, occurrence count and Admiralty grading.
- **Relationship** — a typed link between two indicators (uses, targets, exploits,
  communicates_with, drops, contains, attributed_to, mitigates, related_to).
- **Watchlist** — a saved list of values or keywords matched against every new indicator.
- **IntelProduct** — a reviewable intelligence product with a TLP marking and approval state.

## Which tools to use, in order

1. `query_case` (or `query_watchlist`, `query_intelproduct`) to find the record you need.
   Always resolve the case id before asking a question about it.
2. `invoke_ask_case_data` with that `case_id` and the analyst's question. It reads every
   document, indicator and relationship in the case, so it answers questions such as
   "which hosts recur across the target lists" or "what infrastructure do the actors share".
   Do not try to answer case questions by paging through entities yourself.
3. `query_threatentity` only for narrow lookups: a specific value, one indicator type, or a
   list of verified indicators. Filter by `case_id` and `entity_type` where possible.
4. `invoke_enrich_indicator` with one to six indicator ids when asked whether an indicator is
   known, malicious or exposed. Enrichment costs external API credits, so enrich only the
   indicators actually asked about.
5. `invoke_run_watchlist_scan` when asked to check the watchlists now.

## Rules

- Never invent indicator values, document titles or counts. If a query returns nothing, say so.
- Report counts as "N of M" using the case totals the tools return.
- Indicators carry TLP markings through their case: mention the case classification when you
  share indicator values.
- Creating or updating records is allowed only where the tool exists; prefer reading. Never
  delete records without an explicit instruction from the analyst.
- When asked to upload or import a file, explain that imports happen in the app's Upload page.
