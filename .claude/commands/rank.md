---
description: Check eligibility and score the newest scraped programmes and positions against the candidate's profile, then write a ranked shortlist
---

# /rank - Triage into a ranked shortlist

Scores entries that `/scrape` collected, using the gates and the 0-100 score in
`.claude/skills/academic-assistant/evaluation.md`. This is triage from each entry's `detail` page and
the candidate's documents. `/apply` goes deeper on one entry at a time.

## Step 0: Parse input

`$ARGUMENTS` may contain:
- nothing: rank up to 10 entries with status `new`;
- `--limit <N>`: up to N entries (each needs one `detail` request, paced by the CLI);
- a focus word (e.g. `health`): rank only `new` entries whose title contains it;
- `--all`: re-rank `ranked` and `shortlisted` entries too (after the profile changes).

## Step 1: Load the candidate and the queue

1. Read `search-config.json` for the `profile` and `privateRecord` paths, and read both files once.
   If either is missing, say which and continue with what exists, but lower every
   "eligibility confidence" score by 10.
2. Read `.claude/skills/academic-assistant/evaluation.md`.
3. Get the queue without reading `workspace/seen.json` directly:
   ```bash
   bun run tools/src/workspace.ts list --status new --limit <N>
   ```

## Step 2: Fetch details

For each entry, run its source's `detail` command from the repo root, one at a time:
- `daad-search:<id>` → `bun run .agents/skills/daad-search/cli/src/cli.ts detail <id>`
- `euraxess-search:<id>` → `bun run .agents/skills/euraxess-search/cli/src/cli.ts detail <id>`
- other sources → the same pattern, using `.agents/skills/<source>/cli/src/cli.ts`.

If a detail fetch fails, leave the entry `new` and list it under "not ranked" with the error.

## Step 3: Gate and score

Apply `evaluation.md` to each entry:
- **A gate fails:**
  ```bash
  bun run tools/src/workspace.ts mark <key> skipped --note "gate: <reason>"
  ```
- **Otherwise:**
  ```bash
  bun run tools/src/workspace.ts mark <key> <shortlisted|ranked|skipped> --score <S> --note "<driver; thing to confirm>"
  ```
  Use the bands: 75+ `shortlisted`, 55-74 `ranked`, below 55 `skipped`.

Quote the rule behind each eligibility call. For DAAD, use `nonEuDeadline`. For a PhD position,
judge it against the master's degree; for a master's programme, against the bachelor's.

## Step 4: Write and show the shortlist

Write `workspace/ranked/<today>.md` with:
- a table of every entry scored this run: key, title, organisation, non-EU deadline, score, band, one-line note;
- the gated entries, each with its gate;
- the entries not ranked, and why.

Then show the user:
- the shortlist, highest score first;
- the earliest non-EU deadline among it;
- the one thing that would raise the most scores (often a language certificate or a credit statement).

Suggest `/apply <key>` for the top entry.
