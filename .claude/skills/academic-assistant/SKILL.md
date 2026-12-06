---
name: academic-assistant
description: >
  Use this skill when the user wants to judge whether they can get into a master's programme
  or a PhD position, rank programmes or positions by their chances, or write an academic
  application: a motivation letter / statement of purpose, a research proposal or research
  statement, an email to a potential PhD supervisor, or an application checklist (uni-assist,
  transcripts, language certificates). It is the academic counterpart of the job-application
  assistant in ai-job-search-de, and is used by /rank and /apply. Trigger phrases: can I get
  in, am I eligible, my chances, motivation letter, statement of purpose, research proposal,
  email a professor, contact a supervisor, PhD application, master's application, uni-assist.
---

# Academic Assistant

Judges eligibility and fit for **master's programmes** (DAAD) and **PhD / research positions**
(EURAXESS and others), and drafts academic application documents. Used by `/rank` and `/apply`.

| File | Use it for |
|------|------------|
| `evaluation.md` | The eligibility gates and the 0-100 fit score that `/rank` and `/apply` use |
| `documents.md` | How to write the motivation letter, the supervisor email and the research proposal |

## Where the candidate's facts come from

Read the paths in `search-config.json` at the repo root (git-ignored; see `search-config.example.json`):

- **`profile`**: the candidate profile maintained in the ai-job-search-de workspace (education, thesis, experience, skills, languages, permit). It is the single source of truth: never copy it into this repo.
- **`privateRecord`**: the private academic record (subject marks, ECTS, grade conversions). It is never committed anywhere.

Claude's project memory for this repo may also hold eligibility findings (e.g. grade conversions, programme rules already checked). Use them, and re-check anything the user will rely on.

## Standing rules

1. **No invented facts.** Every claim about the candidate in a draft must trace to the profile, the private record, the thesis notes in the profile, or something the user said in this session. If a fact is missing, ask; don't fill the gap.
2. **Write confirmed facts back.** When the user confirms or corrects a fact, add it: non-sensitive facts to the profile, and marks, grades and credits **only to the private record**. The ai-job-search-de repo is public on GitHub.
3. **Hints are not verdicts.** Admission is decided by the university. Say "likely", "unclear" or "unlikely", quote the rule, and say what to confirm and with whom.
4. **Non-EU deadlines.** For DAAD programmes, use `detail`'s `nonEuDeadline`, not the search's headline date.
5. **Privacy.** Application drafts and scores go in `workspace/` (git-ignored). Never put marks, grades, the date of birth or contact details in tracked files of this repo.
