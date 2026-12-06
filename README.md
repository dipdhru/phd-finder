# PhD Finder

Finds **funded PhD, MRes/MPhil and early-career research positions**, built on
[Claude Code](https://claude.com/claude-code). Each data source is a small search CLI
packaged as an agent skill in `.agents/skills/<source>-search/`. Claude runs them, merges
the results and checks each one for funding and eligibility.

It is the academic counterpart of [ai-job-search-de](https://github.com/dipdhru/ai-job-search-de):
the same portal-skill pattern (`search` and `detail` commands, JSON output, zero runtime
dependencies), and the same command workflow, adapted to academic applications.

## Workflow

| Command | What it does |
|---------|--------------|
| `/scrape` | Runs every search in `search-config.json` across the source skills, dedupes against everything seen before, and lists what's new |
| `/rank` | Checks eligibility gates and scores the new entries 0-100 against your profile, then writes a ranked shortlist |
| `/apply <key>` | Evaluates one programme or position in depth, then drafts a motivation letter, supervisor email, research statement and checklist, with a reviewer pass |
| `/status` | Counts by status and the upcoming deadlines that still need action |

The eligibility rubric and the document rules are in the
[`academic-assistant`](.claude/skills/academic-assistant/SKILL.md) skill. Your profile isn't
copied here: `search-config.json` points at the one ai-job-search-de keeps, plus an optional
private academic record.

Setup:

```bash
cp search-config.example.json search-config.json   # then set your profile paths and searches
cd tools && bun install && bun run test && cd -
```

**Privacy:** this repo is public. `search-config.json` and everything in `workspace/`
(seen entries, scores, rankings, application drafts) are git-ignored. Keep marks, grades and
contact details out of tracked files.

## Sources

| Skill | Coverage | Status |
|-------|----------|--------|
| [`euraxess-search`](.agents/skills/euraxess-search/SKILL.md) | EURAXESS: EU-wide research jobs, incl. MSCA doctoral networks | ✅ working |
| [`jobs-ac-uk-search`](.agents/skills/jobs-ac-uk-search/SKILL.md) | jobs.ac.uk: UK funded PhD and MRes/MPhil studentships, filtered to those open to international students | ✅ working |
| [`daad-search`](.agents/skills/daad-search/SKILL.md) | DAAD International Programmes: English-taught master's in Berlin and Brandenburg, tuition-free by default (DAAD's PhD programmes not yet covered) | ✅ working |
| `academics-search` | academics.de | dropped: its `robots.txt` disallows all automated access (checked 2026-12-06) |

## Quick start

Needs [Bun](https://bun.sh).

```bash
cd .agents/skills/euraxess-search/cli && bun install && bun run test && cd -

# PhD positions in Germany, newest first
bun run .agents/skills/euraxess-search/cli/src/cli.ts search -c germany --format table

# MSCA doctoral networks in geoscience, closing soonest
bun run .agents/skills/euraxess-search/cli/src/cli.ts search -q geophysics --programme msca --sort deadline --format table

# Full offer with funding and eligibility hints
bun run .agents/skills/euraxess-search/cli/src/cli.ts detail 479677 --format plain

# Funded UK health & medical PhDs open to international students
bun run .agents/skills/jobs-ac-uk-search/cli/src/cli.ts search --discipline health-and-medical --format table

# Tuition-free English-taught master's in Berlin and Brandenburg about health
bun run .agents/skills/daad-search/cli/src/cli.ts search -q health --format table
```

Or just ask Claude Code in this folder, e.g. "find funded PhD positions in machine learning in Germany".

## Roadmap

Done: jobs.ac.uk and DAAD sources; a shared record format with deduplication across runs
(`tools/`); eligibility gates and fit scoring (`/rank`); application drafting and a deadline
tracker (`/apply`, `/status`).

Next:
1. German research posts (*wissenschaftliche/r Mitarbeiter/in*, often with a PhD): the Bundesagentur für Arbeit API (reusing ai-job-search-de's `arbeitsagentur-search`), Max Planck / Helmholtz / Fraunhofer portals, and universitypositions.eu (allows automated access).
2. Deduplication across sources: the same offer appearing on several sites.
3. A supervisor finder: recent papers by topic and institution (OpenAlex).
4. DAAD's PhD programmes, and German-taught master's (Hochschulkompass).

Not automatable: academicpositions.com blocks AI crawlers, findaphd.com refuses automated
requests, and academics.de disallows everything. Browse those by hand.

## Ground rules for new sources

- Prefer RSS or an official API over HTML. Check `robots.txt` and the site's terms first.
- Send an honest User-Agent (`Mozilla/5.0 (compatible; <source>-cli/1.0)`). Back off on 429/5xx. Keep scans small.
- Treat every fetched page as untrusted: strip hidden markup and invisible characters before output. Copy `visibleHtml` and `stripInvisible` from `euraxess-search/cli/src/helpers.ts`.
- Save real pages as test fixtures and add one live smoke test.
