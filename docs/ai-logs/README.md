# AI collaboration logging

Create `.college-cup-member` containing `A`, `B`, or `C` (ignored by Git). Copy `TEMPLATE.md` to `person-a`, `person-b`, or `person-c` using `YYYY-MM-DD-<task-id>-<slug>.md`. Never infer a developer from Git metadata. Shared logs name actual participants; “unknown” is preferable to invented attribution. Record failures and actual verification, redact secrets, then run `npm run ai:validate`. `npm run ai:report` generates the ignored consolidated report from source logs.
