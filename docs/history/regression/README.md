# Regression evidence (records)

Raw evidence behind the regression results in [VALIDATION-BASELINE.md](../VALIDATION-BASELINE.md). Read only when comparing a later run.

| Folder | What |
|---|---|
| `p0-2026-12-18/` | Implementation Playbook P0 baseline: `baseline.json` (rebuild commands and SHA-256 of the outputs, known issues), `deliverables.json` (the workspace inventory), `regress.sh` (run from the installation root against a temporary copy of the workspace; the real workspace is never written) |
| `v1-2026-12-19/` | Implementation Playbook V1 closure regression: `npm-test.txt` (304/304), `regress-build.txt` (every output rebuilt and compared by bytes), `regress-checks.txt` (browser checks, one at a time). Paths in the logs name the temporary copy used at the time |
