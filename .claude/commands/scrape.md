---
description: Run every search in search-config.json across the source skills, keep only programmes and positions not seen before, and list them
---

# /scrape - Find new programmes and positions

Runs the searches in `search-config.json` (git-ignored; copy `search-config.example.json` if it
doesn't exist). Each search calls one source skill's CLI (DAAD, EURAXESS, …). Results are merged
into `workspace/seen.json`, so each programme or position appears once across runs, and only new
ones are reported.

`$ARGUMENTS` may name a config path (`--config <path>`); otherwise the default is used.

## Steps

1. Run, from the repo root:
   ```bash
   bun run tools/src/workspace.ts scrape $ARGUMENTS
   ```
   The sources pace their own requests, so a full run can take a minute or two.
2. If it exits 1 with "no search config", tell the user to copy `search-config.example.json` to
   `search-config.json`. Then help them set `profile`, `privateRecord` and the searches, and stop.
3. Report from the JSON output:
   - how many new entries were added, split by kind (programme / position) and source, and the total now tracked;
   - a table of the new entries, ordered by deadline: key, title, organisation, location, deadline (DAAD: with `deadlineStatus`);
   - every entry in `errors`, by source. A failed source doesn't stop the others, so say which searches to rerun later.
4. Remind the user that the DAAD deadline in this table can be the EU date, and that `/rank` checks
   each entry's non-EU deadline and eligibility.
5. Suggest `/rank` next. Don't rank or open details here: that's `/rank`'s job.
