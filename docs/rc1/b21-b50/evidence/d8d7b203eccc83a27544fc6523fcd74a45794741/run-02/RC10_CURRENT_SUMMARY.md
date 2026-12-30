# Current B21–B50 local assurance summary

2026-12-15 America/Chicago. Staged evidence for Cybergents `d8d7b203eccc83a27544fc6523fcd74a45794741` / I-WAY `9e5b44d4773c8cc8d347018cb82ff783a5ba12a1`; original acceptance and release gates remain separate.

Actual local lint/default/PostgreSQL/I-WAY/native-restore commands ran at `ce0514cd685142fd5b4d085c3f8f6109bf07db25` and retain those pins. Optional captures at both sources failed; current full CI passed separately. No completed source-paired phase JSON or browser/axe/font/overflow package exists. Failed raw collections are verified diagnostics, and full-suite B50 assertion passes are recorded separately. The complete Git delta is only the reviewed test capture deadline/comment change; runtime/UI/SQL/SDK and all other files are byte-identical. These are source-equivalent predecessor local observations, not a claim that full local suites were rerun at the ending candidate. See [source-equivalence proof](source-equivalence.json) and [actual source diff](raw/local-suite-to-candidate.diff).

| Observed check | Result |
| --- | --- |
| Default full suite | 454 passed; 6 skipped; 0 failed |
| PostgreSQL full suite | 460 passed; 0 skipped; 0 failed |
| I-WAY complete suite | 807 passed; 0 skipped; 0 failed |
| Migrations / named database checks | 51 / 42; both backends |
| SDK / execution / fencing / additive controls | 0.4.0 / 3 / 3 / 1; exact generated vendor provenance matched |
| Golden and browser | BLOCKED; no completed browser/per-phase package; two failed source-pinned collections retained; full-suite B50 assertions passed separately |
| Native backup/restore | 8 deliberately archived live leases denied; original archive/history preserved; uncertain provider budget retained |
| Source-equivalent coordinated CI | [Passed run 49661506727](https://github.com/olu3242/Cybergent/actions/runs/49661506727); requested source `d8d7b203eccc83a27544fc6523fcd74a45794741`, actual PR merge checkout `af343c8ffd1b697f664f78317da376136314b177`; complete Git tree `d63f3a767cf60a8760f17d37c3bc6f17d2dd0413` identical at both commits; supplied job/checkout/artifact receipt |
| Historical integrity | Four collections; 372 raw artifacts and 101 prior source entries checked |

Backend/focused/golden/CI repetitions overlap; totals are not added as unique tests. Original37 cases remain33 LOCAL_PASS,1 PARTIAL(T32),3 NOT RUN(T24/T28/T30). T32 remains UNACCEPTED and release-blocking. T24/T30 retain owner-approved deferrals; T28 needs actual people and Auth/MFA. Hosted BLOCKED; live/customer/pilot/production NO-GO. No live AI, paid provider activation, customer willingness-to-pay or external independent security certification is established.

See [verification scope](verification-scope.json), [staged RC04 v5](RC04_RELEASE_MANIFEST.v5.json), [source hashes](source-hashes.json), [historical integrity](historical-integrity.json) and [raw artifact inventory](artifact-inventory.json). Canonical register/RC04/RC10 changes remain root-owned.
