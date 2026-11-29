# AI collaboration logging

Use one concise daily log per member:

- `person-a/YYYY-MM-DD.md`
- `person-b/YYYY-MM-DD.md`
- `person-c/YYYY-MM-DD.md`
- `shared/YYYY-MM-DD.md` for meaningful cross-team decisions, with actual participants named

A participant directory can first appear with its first actual log. The validator warns when an optional directory is absent and checks the filenames and contents of every existing daily Markdown log.

Create `.college-cup-member` containing `A`, `B`, or `C` (ignored by Git) before substantive work. Never infer a developer from Git metadata. Append new work to that member's daily file and group small fixes under a feature or development phase; do not create a file for each prompt or code edit.

Each daily log records the date, member, AI tools, objectives, grouped work, AI and human contributions, meaningful feedback or rejected alternatives, outcomes, actual verification, remaining issues, and task/commit/artifact references when known. Preserve evidence of human evaluation and debugging, but avoid repetitive implementation detail. Mark unknown or pending items honestly and redact secrets.

For a new day, create the dated daily file from `TEMPLATE.md`. For shared work, use `shared` only when collaboration is meaningful and the participants are known. Run `npm run ai:validate` before completion. `npm run ai:report` writes an ignored review report from the daily source logs.
