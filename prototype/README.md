# Cybergents website

A static landing page plus a 14-screen interactive workspace prototype, built from the Cybergents screen atlas. **Every record and action is sample data.** No backend exists; nothing is stored or sent anywhere.

## Pages (16)
| Path | What it is |
|---|---|
| `index.html` | Landing page: problem, four independent judgments, interactive handshake sample, 8-step lifecycle, human approvals, honest coverage, incident response, audit package, who it is for, interoperability, status, FAQ, early access |
| `workspace/index.html` | Screen atlas (all 14 screens grouped) |
| `workspace/security-overview.html`, `workspace-setup.html` | Workspace |
| `workspace/agent-registry.html`, `agent-profile.html`, `external-verification.html` | Identity |
| `workspace/policies-guardrails.html`, `approval-inbox.html`, `review-sensitive-action.html` | Governance |
| `workspace/activity-timeline.html`, `incidents-containment.html`, `notifications.html` | Response |
| `workspace/audit-evidence.html`, `integrations-coverage.html`, `people-roles.html` | Assurance |

Interactive on the prototype: record filters on every screen; "Simulate review" (screen 08); "Simulate containment update" (screen 10); "Download sample evidence" (screen 12, a small JSON file of the sample rows).

## Persona theming
Eight roles from the product spec each have an accent color: Platform Administrator, Business Owner, Security Administrator, Security Analyst, Business Approver, Integration Administrator, Auditor, External Agent Owner or Provider. Pick one with **View as** in the header of any page, or from the role cards on the landing page (`#roles`). The choice is remembered on the device (localStorage) and can be set with `?persona=<key>`. It colors links, primary buttons, the active menu item and the header rule, shows a banner, and marks that role's relevant screens in the sidebar.
- **Appearance only.** Selecting a role never grants or removes access; the banner says so. Real permissions belong to the server.
- **Status colors never change.** Allowed, blocked, review required, unknown and monitor-only look the same for every role, and always carry text plus a shape.
- Roles and accents live in `src/personas.json`. `npm run build` regenerates `assets/personas.css` and darkens or lightens any accent that would fall below WCAG AA (4.5:1) on its surfaces; all eight currently pass without adjustment, in light and dark mode.
- If the browser blocks storage, the choice is carried in page links instead.

## Run
```bash
npm run serve    # http://localhost:4173  (or open index.html directly)
npm run verify   # rebuild, check links, structure and persona wiring, run behavior tests
npm test         # 11 behavior tests (jsdom): personas, handshake demo, filters, simulations
```
Node 18+. `npm install` is only needed for the tests (jsdom); the site itself has no dependencies. Workspace pages are generated from `src/screens.json` by `scripts/build.js`; edit the data, then `npm run build`. Generated files are committed so the site works without building.

## Before you publish
1. **Set the contact address** in `site.config.js`. The early-access form opens the visitor's email app addressed to it. The default `early-access@cybergents.example` is a placeholder that receives nothing.
2. Fonts use system stacks (Bricolage Grotesque and Instrument Sans are named but not loaded). Add them yourself if you want them.
3. Pricing, market figures and competitor claims are intentionally absent; they are unverified planning hypotheses.
4. Workspace pages carry `noindex`. The landing page does not.

## Honesty rules built into the copy
Prototype and sample data are labeled on every page. The site makes no claim of certification, compliance, completeness of agent discovery, or legal liability findings, and says integrations are in design and not live-verified.

## Design notes
Brand tokens match `brand/colors.json` in the product kit. Status is always shown with text and a shape, never color alone. Layout is mobile first: tables turn into stacked cards under 640px, the workspace sidebar collapses to a toggle under 860px, and motion is disabled for reduced-motion users. Dark mode follows the system setting.

## Not verified
Pages were built, link-checked, and their scripts exercised in jsdom (11 tests). They have **not** been opened in a real browser or on a phone, and no automated accessibility audit has been run. Persona accent contrast was computed against the page surfaces, not measured in a rendered page.
