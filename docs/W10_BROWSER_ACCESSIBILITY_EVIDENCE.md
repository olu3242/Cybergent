# W10 browser and accessibility evidence

Executed: 2026-12-14T22:52:09Z. Tooling: installed Google Chrome in headless mode through the official Playwright package, with axe WCAG 2 A/AA and WCAG 2.1 A/AA rules. Command: `node scripts/verify-local-browser.mjs` while the built Cybergents application is served at `127.0.0.1:3100`.

The script completed with exit code 0. Four browser checks passed:

| Check | Result and scope |
|---|---|
| Cybergents desktop agent registry | Navigation and visible sample-data labeling passed. This is sample UI data. |
| Cybergents mobile evidence screen | Navigation passed at 390x844; no horizontal viewport overflow. This is sample UI data. |
| I-WAY login and assigned load | Normal local account authentication succeeded; a real SQLite synthetic assigned-load record was visible. |
| I-WAY fail-closed assignment | After installing the mandatory boundary without a running Cybergents authorization service, the actual browser submitted a protected command. HTTP 403 was shown to the user and the load stayed at version 3. |

The assigned load in the screenshot was created by the standard synthetic fixture before boundary installation. That screenshot is not evidence of a positive Cybergents-governed mutation. The separate cross-application integration suite provides the actual positive governed mutation and system-of-record receipt evidence.

Four automated accessibility scans reported zero violations:

| Screen | Passing rules | Rules requiring manual review |
|---|---:|---:|
| Cybergents sample agents, desktop | 26 | 2 |
| Cybergents sample evidence, mobile | 26 | 1 |
| I-WAY local synthetic operations overview | 21 | 0 |
| I-WAY local denied protected assignment | 24 | 0 |

No browser page errors were recorded. These scans do not establish complete accessibility conformance: keyboard/screen-reader review, the incomplete rules, authenticated Cybergents live screens and latest hosted UI remain unverified. Screenshots were visually inspected for the actual denied assignment and the mobile sample evidence screen.

Artifacts in `.verification`:

- `browser-accessibility-report.json`: exact checks, scan counts, limitations and page errors.
- `cybergents-sample-agents.png`: desktop sample UI.
- `cybergents-sample-evidence-mobile.png`: mobile sample UI with explicit sample labels.
- `iway-synthetic-actual-load.png`: actual local SQLite synthetic business record.
- `iway-synthetic-fail-closed.png`: actual authorization refusal and unchanged protected business record.

The five browser artifacts are preserved in [the local browser evidence directory](evidence/browser-local-2026-12-14/). Direct image links: [desktop sample agents](evidence/browser-local-2026-12-14/cybergents-sample-agents.png), [mobile sample evidence](evidence/browser-local-2026-12-14/cybergents-sample-evidence-mobile.png), [actual synthetic I-WAY load](evidence/browser-local-2026-12-14/iway-synthetic-actual-load.png), [actual synthetic I-WAY refusal](evidence/browser-local-2026-12-14/iway-synthetic-fail-closed.png). All accounts and business records shown are synthetic; no passwords, API keys or private signing keys appear in these images.

The native browser connector reported an unavailable browser access host. One native app lookup then stalled and failed with an unknown/expired continuation; no native UI action succeeded. Execution continued using the official headless browser testing packages. The local Next server was stopped after the completed verification so the final build could run.

## Final governed workflow capture

The final PostgreSQL integrated evidence run passed all four cases and captured [the actual governed I-WAY assignment](evidence/local-2026-12-14/iway-governed-assignment.png). Its [provenance receipt](evidence/local-2026-12-14/iway-governed-browser.json) binds the visible reference to the actual load UUID, version and immutable audit receipt from that same test. The synthetic load was mutated through gateway policy, independent fixture-human approvals, an authorized immutable assignment/run and a fresh one-use claim. The UI uses actual local I-WAY login and SQLite persistence. The screenshot was visually inspected. Cybergents human Auth/MFA claims remain fixtures; no hosted or customer UAT claim follows. This additional screenshot was not included in the earlier four axe scans.
