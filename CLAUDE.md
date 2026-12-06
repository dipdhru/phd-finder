# PhD Finder

Finds funded PhD positions and master's programmes for the repo owner's move into academia.
**Current focus: Germany.** Each data source is a small Bun CLI packaged as an agent skill in
`.agents/skills/<source>-search/` (linked into `.claude/skills/` so sessions load them).

| Skill | Use it for |
|-------|------------|
| `daad-search` | Master's programmes to enrol in: English-taught, Berlin/Brandenburg, tuition-free by default |
| `euraxess-search` | PhD and research positions, e.g. `search -c germany` |
| `jobs-ac-uk-search` | UK studentships (out of the current focus; keep, don't promote) |

Each skill's `SKILL.md` has every flag. Run the CLIs from the repo root:

```bash
bun run .agents/skills/daad-search/cli/src/cli.ts search -q health --format table
bun run .agents/skills/daad-search/cli/src/cli.ts detail 5252 --format plain
bun run .agents/skills/euraxess-search/cli/src/cli.ts search -c germany -q "machine learning" --format table
```

## Workflow commands

`/scrape` → `/rank` → `/apply <key>` → `/status`. They're in `.claude/commands/`, they share state
through `bun run tools/src/workspace.ts` (`scrape`, `list`, `mark`, `status`), and they judge and
write using the `academic-assistant` skill (`evaluation.md` for gates and scores, `documents.md`
for drafts).
- Never read `workspace/seen.json` into the conversation; use `list`.
- Everything in `workspace/` and `search-config.json` is git-ignored and personal.

## When answering "what can I apply to?"

- **Always run `detail` before recommending a programme or position.** For DAAD, use its `nonEuDeadline`, not the search table's deadline: that can be the EU applicants' date.
- **Hints are not verdicts.** Funding signals, requirement signals and deadline statuses are flags to check. Quote the source text and say when the user should confirm with the university.
- **Judge eligibility against the owner's background** where it is available to you (Claude's project memory). Don't copy personal details into files in this repo; it is pushed to GitHub.
- **Leave out MSCA posts hosted in Germany** when the owner has lived in Germany for more than 12 of the last 36 months (MSCA mobility rule).
- **Keep scans small.** The CLIs pace their own requests; don't loop them over many pages or programmes without a reason.

## Working on the code

- Each CLI has zero runtime dependencies. Its tests: `cd .agents/skills/<name>/cli && bunx tsc --noEmit && bun test --timeout 30000`. One test per skill is live and skips itself when the site is down.
- The workspace tool's tests: `cd tools && bunx tsc --noEmit && bun test`.
- The ground rules for new sources are in `README.md`. Designs and plans are in `docs/superpowers/`.
- Commit messages carry no `Co-Authored-By: Claude` trailer in this repo.
