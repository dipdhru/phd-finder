# Academic application documents

All drafts are Markdown in `workspace/applications/<slug>/` (git-ignored), where `<slug>` is
`<source>-<id>-<short-title>`. Every claim about the candidate must trace to the profile, the
private record or the user's own words (see SKILL.md, rule 1).

## Which documents to draft

| Opportunity | Draft |
|-------------|-------|
| Master's programme (DAAD) | `motivation-letter.md`, `checklist.md` |
| PhD / research position with a named supervisor or group | `motivation-letter.md`, `supervisor-email.md`, `research-statement.md`, `checklist.md` |
| Structured PhD programme (IMPRS, graduate school) asking for a proposal | `motivation-letter.md`, `research-proposal.md`, `checklist.md` |

If the posting names its own format (word limit, questions to answer, sections), that format
always wins over these defaults.

## motivation-letter.md (one page, 450-600 words unless the programme says otherwise)

1. **Opening (2-3 sentences).** The programme or position by name, and the one research interest that connects it to the candidate. No clichés ("since childhood…").
2. **Academic preparation.** The courses that meet this programme's stated requirements, named as on the transcript, and the master's modules that matter. Quote grades only if the programme asks for them and the profile doesn't say to leave them out.
3. **Research experience.** The thesis or main research project: question, data, method, result, and what it taught. Use the profile's figures exactly, and state the profile's stated limitations honestly.
4. **Why this programme or group.** Two or three concrete links: named modules, labs, faculty research areas, or the group's papers. Each must come from the posting or the university's pages; never guess.
5. **Goal.** What the candidate wants to do afterwards, e.g. a PhD in this area. Keep it specific and short.
6. **Practical fit (one sentence, if useful).** For example, already living in the city with a residence permit, or an English-medium bachelor's.

Avoid: restating the CV line by line; generic praise of the university; anything the candidate can't defend in an interview.

## supervisor-email.md (150-220 words)

- **Subject:** "Prospective PhD applicant: <specific topic> (<candidate name>)".
- **Paragraph 1:** who the candidate is, in one sentence, and why this professor: one paper or project of theirs, named, and what about it connects.
- **Paragraph 2:** the candidate's most relevant research result (the thesis, in two sentences, with its headline figure from the profile) and one skill that fits the group.
- **Paragraph 3:** a concrete ask: whether they are taking students or have a funded position, and whether a short call is possible. Mention attached CV and a one-page research statement.
- Plain, polite, no flattery, no long attachments list. Never send it from here: the user sends it.

## research-statement.md (one page) / research-proposal.md (2-3 pages if requested)

1. **Problem and motivation:** the gap, with 2-4 real references the user can verify. Never invent citations: mark them `[REF NEEDED: …]` for the user to fill.
2. **Prior work by the candidate:** the thesis as a starting point.
3. **Research questions:** 2-3, specific and testable.
4. **Approach:** data (name realistic, accessible datasets), methods, and evaluation. Address the limitations the thesis states, e.g. by adding external validation.
5. **Fit with the group:** why this lab is the right place.
6. **Timeline** (proposal only): a rough 3-year plan.

## checklist.md

A table of what the application needs and its state:
- language certificate (level and score asked);
- transcripts and degree certificates;
- APS certificate, if the bachelor's is from India and the university asks for it;
- GRE/GATE, if asked;
- CV;
- letters of recommendation (who; prefer a letter addressed to research programmes, as the profile's References section notes);
- portal (uni-assist or the university's own) and its processing time;
- **the non-EU deadline**.

Mark each item `have`, `need` or `check`.

## Review pass

Before showing drafts, `/apply` sends them to a reviewer subagent acting as an admissions committee member. It checks:
- every candidate claim against the sources (a claim with no source is removed or flagged);
- whether the letter answers this programme's stated requirements;
- specificity: generic sentences are named;
- tone and length against the limits above.
