---
description: Show the application pipeline - counts by status and the upcoming deadlines that still need action
---

# /status - Pipeline and deadlines

1. Run, from the repo root:
   ```bash
   bun run tools/src/workspace.ts status
   ```
2. Show the counts by status (`new`, `ranked`, `shortlisted`, `applying`, `applied`, `skipped`,
   `rejected`, `offer`).
3. Show `upcoming` as a table ordered by deadline: deadline, days left, title, organisation,
   status, note. Flag anything closing within 21 days.
4. Suggest the next action for each upcoming entry:
   - `ranked` or `shortlisted` → `/apply <key>`;
   - `applying` → finish the checklist items marked `need`;
   - many `new` entries → `/rank`.
5. If `applying` entries have a passed deadline, ask whether they were submitted, so they can be
   marked `applied`, or `skipped` if not.
