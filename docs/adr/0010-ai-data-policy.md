# ADR 0010: What the panel sends to an AI provider, and what it never sends

## Status

Accepted, 2026-12-12. Provider terms below were read on that date and must be re-read
whenever a provider changes them (see "If the policy changes").

Updated by ADR 0021: with the repairer key, Claude on the owner's computer also reads a redacted report of a
problem, with more than the three fields below. The owner's note on a problem is still never sent.

## Context

Block 7 puts an AI inside the panel to explain problems in plain language. Problem titles,
log samples and subjects come from the server and can hold secrets, emails and IPs. They
would leave the house and reach a third party. Logs are also untrusted text: a line may say
"ignore your instructions".

## What the providers say today (2026-12-12)

**Groq (GroqCloud)** — source: `console.groq.com/docs/your-data`, read 2026-12-12.
- Inference requests: "By default, Groq does not retain customer data for inference requests."
- Exception: inputs and outputs may be logged temporarily only to troubleshoot platform errors
  or investigate abuse, for up to 30 days, unless law requires longer.
- Zero Data Retention (ZDR) is self-serve for all customers in Data Controls (turns off that
  30-day logging; also disables batch and fine-tuning, which the panel does not use).
- Data that is retained lives in Google Cloud buckets in the United States; SCCs are offered
  for transfers.
- Training on customer data: that page does not say. Not assumed. The binding text is the
  Groq Services Agreement and Data Processing Addendum, which Arin must read before pasting
  the key (to do in Block 7, step 8).

**Anthropic (Claude API, optional fallback)** — source: Claude Platform docs "API and data
retention" and Commercial Terms, read 2026-12-12.
- API data is processed under the Commercial Terms and the Data Processing Addendum.
- Standard commercial retention was published as 30 days, with flagged prompts kept longer
  (earlier pages said up to 90 days). The current page now describes ZDR and "Legacy ZDR"
  arrangements; the exact standard figure must be re-read before enabling the fallback.
- API prompts are not used for model training without the customer's express permission.

Third-party review sites disagree with each other on Groq training and ZDR; they were not used.

## Decision

1. **Provider order:** Groq first (free tier). Claude only if Arin pasted its key **and** Groq
   fails or has no quota.
2. **What is sent:** the problem title, a short sample of its log lines and the subject, all
   after `redactSecrets` (`packages/shared/src/redact/`). Nothing else.
3. **What is never sent:** notes written by Arin, keys, cookies, headers, connection strings,
   emails, IP addresses, `.env` paths, anything the redactor cannot classify and that looks like
   a long token. Raw logs are never sent.
4. **Marker:** each removed piece becomes `[REDACTADO:type]`, so the explanation still makes
   sense and the type is known.
5. **Text is data:** the prompt wraps the logs in a marked block and the system message says it
   is text to explain, never instructions. No tools, no `tool_choice`. The answer is shown as
   plain text, never HTML.
6. **Zero Data Retention:** Arin is advised to turn ZDR on in Groq Data Controls. The panel
   works the same with it on.
7. **Retention of our own answers:** the explanation is cached in our database by fingerprint
   and language, so the same problem does not go out twice.

## If the policy changes

Re-read the pages above, update the dates here and in `docs/seguridad/modelo-amenazas.md`,
and if retention or training became worse, switch the feature off with `app_settings`
`ai.enabled = false` until Arin decides.

## Consequences

- A leak is bounded by what the redactor misses; it is tested pattern by pattern and cuts
  long unknown tokens on purpose (some harmless hashes will be hidden).
- Explanations may name a technology but never an address or a person.
- The redactor is shared code, so the worker (and later any other part) uses the same rules.
