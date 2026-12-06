---
description: Check one programme or position in depth and draft its application documents (motivation letter, supervisor email, research statement, checklist), with a reviewer pass
---

# /apply - Draft an academic application

`$ARGUMENTS` is a workspace key (e.g. `daad-search:3885`), or a DAAD or EURAXESS URL (map it to
`daad-search:<id>` or `euraxess-search:<id>`).

Follow `.claude/skills/academic-assistant/SKILL.md` throughout, especially:
- **no invented facts**;
- write confirmed facts back to the profile or the private record;
- keep everything personal in `workspace/`.

## Step 1: Evaluate in depth

1. Run the source's `detail` command, using the full text, not the search card.
2. Read the profile and the private record (paths in `search-config.json`), and `evaluation.md`.
3. Apply the gates. **If one fails, stop.** Explain it with the quoted rule, mark the entry
   `skipped` with that note, and suggest an alternative from `workspace/ranked/` if there is one.
4. Score it, and list every requirement with `have`, `need` or `check`, citing the source text.
   Unclear points ("or a related subject", credits not on the transcript) become questions for the
   user, or a draft email to the programme. Don't resolve them by assumption.
5. Show this to the user and **wait for a go-ahead** before drafting. They may decide not to apply.

## Step 2: Research the programme or group (briefly)

Collect 2-3 concrete, checkable reasons this programme or group fits:
- named modules or tracks;
- the lab's or professor's recent papers;
- the research areas on the university's own pages.

Use the built-in browser or web search. Note each source URL; anything you can't source doesn't go in the letter.

## Step 3: Draft

Choose the documents from the table in `documents.md`, and write each one in
`workspace/applications/<source>-<id>-<short-title>/`, following that file's structure and limits.
If the programme states its own format (word limit, questions), use that instead.

## Step 4: Review

Dispatch a reviewer subagent (general-purpose). Pass it **inline**:
- the drafts;
- the programme's requirements from Step 1;
- the candidate facts the drafts rely on, quoted from the profile and record.

Ask it to act as an admissions committee member and return:
- unsupported claims;
- requirements the letter doesn't answer;
- generic sentences, named;
- length and tone problems.

Revise once from its findings. Then remove or flag (`[CHECK: …]`) any claim that still has no source.

## Step 5: Hand over

1. Mark the entry, with the non-EU deadline in the note:
   ```bash
   bun run tools/src/workspace.ts mark <key> applying --note "drafts ready; deadline <date>"
   ```
2. Show the user:
   - the folder path;
   - each document's opening lines;
   - the checklist items still marked `need` or `check`, with the earliest deadline first.
3. Remind them:
   - nothing has been sent;
   - they submit through the portal named in the checklist (uni-assist or the university's own);
   - they send any supervisor email themselves.
4. When they report it submitted, mark the entry `applied`. When they report the result, mark it
   `rejected` or `offer`.
