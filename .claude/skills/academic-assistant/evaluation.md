# Evaluation: eligibility gates and fit score

Used by `/rank` (triage, from `detail` output only) and `/apply` Step 1 (in depth). Read the
candidate's profile and private record first (paths in `search-config.json`).

## 1. Gates

Check these first. If any gate fails, **don't score**. Mark the entry `skipped` with the gate as
the note, e.g. `gate: German C1 required`. If a gate is merely unclear, score the entry and say
so in the note.

| Gate | Fails when | Evidence |
|------|------------|----------|
| **Deadline** | The non-EU deadline for the next intake has passed, and no later intake is listed | DAAD `nonEuDeadline` / application periods; EURAXESS `deadline` |
| **German** | It requires German above the candidate's working level (see the profile's Languages table) | DAAD `requirementSignals.germanRequired`; posting text |
| **Grade cutoff** | It states a minimum grade the candidate's relevant degree doesn't meet. A master's programme uses the **bachelor's** grade; a PhD uses the **master's** grade | Admission text; the private record's grade conversions |
| **Degree subject** | The required bachelor's or master's subject clearly excludes the candidate's degree, e.g. "CS or mathematics bachelor's" for a mechanical engineering B.Tech | `requirementSignals.bachelorSubject`; admission text |
| **MSCA mobility** | It's an MSCA post hosted in a country where the candidate lived or worked for more than 12 of the last 36 months | EURAXESS `fundingProgramme`; the profile's location and permit |
| **Funding** | A position is unfunded, or a programme charges tuition the user hasn't said they'll pay | DAAD `tuitionFees`; EURAXESS funding signals |
| **Other proof** | It requires a test the candidate can't get before the deadline, e.g. GRE/GATE for Indian bachelor's degrees at some universities | Admission text |

## 2. Fit score (0-100)

| Dimension | Points | How to score |
|-----------|--------|--------------|
| **Eligibility confidence** | 35 | 35: every stated requirement is clearly met. 25: likely met, one point to confirm (e.g. "or a related subject", credits not on the transcript). 15: two or more unclear points. |
| **Research fit** | 25 | 25: the candidate's core area (from the thesis and projects in the profile). 18: a data, ML or computational field next to it. 10: adjacent (e.g. engineering with computation). 0-5: unrelated. |
| **Practicality** | 20 | Location against the candidate's constraints in the profile and memory (e.g. staying where they already live and work): 20 there, 12 nearby, 6 elsewhere in the country. Subtract 5 if the deadline is under 3 weeks away and documents aren't ready. |
| **Requirement gap** | 10 | 10: nothing new needed. 6: one standard item (e.g. an IELTS certificate). 2: a costly extra (GRE/GATE, a credit statement, a syllabus). |
| **Path to a PhD** | 10 | 10: research-led (MPI/IMPRS, HPI, Helmholtz, a combined master's/PhD, a strong thesis component). 6: a research master's. 2: professional or coursework-only. |

**Bands:**
- **75+ → `shortlisted`**
- **55-74 → `ranked`** (worth considering)
- **below 55 → `skipped`**, with the main reason as the note

Keep the note to one line: the score's main driver plus the one thing to confirm. For example: "engineering accepted; confirm 24 maths CP; IELTS 6.5".
