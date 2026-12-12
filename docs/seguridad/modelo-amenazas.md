# Threat model

Short list of what can go wrong and what stops it. One section per area; no secrets here.

## AI (block 7)

Updated 2026-12-12. Provider terms: see `docs/adr/0010-ai-data-policy.md`.

| Threat | What stops it |
| --- | --- |
| Data goes to a third party (Groq, optionally Anthropic) | Only title, short sample and subject leave, after `redactSecrets`. Notes never leave. Groq says it keeps no inference data by default, with up to 30 days of troubleshooting/abuse logs unless Zero Data Retention is on (read 2026-12-12). Data kept there sits in the US. |
| A secret in a log reaches the provider | Redactor with one test per pattern; unknown long tokens are cut. Residual risk: a secret with a short, common shape. |
| Prompt injection through a log line ("ignore your instructions") | Logs go in a marked data block; no tools, no `tool_choice`; output validated with Zod, cut to 1500 characters, shown as text. The AI can only write words. |
| The AI key leaks | Stored encrypted (`key_cipher`), shown only as last 4 characters, never in logs, audit or API answers. Changing or deleting it needs the 6-digit code and leaves an audit line. |
| Surprise spending | Per-minute and per-day quota on Groq; monthly cap of 5 EUR on Claude counted in `ai_usage`. At the cap there is no call and the web says so. |
| AI failure breaks the panel | Errors in the AI job never stop ingestion; the problem just stays "without explanation". |
| Provider changes its terms | ADR 0010 says to re-read and, if worse, switch the feature off. |
