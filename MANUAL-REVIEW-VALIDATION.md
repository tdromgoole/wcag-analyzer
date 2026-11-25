# Laboratory human-review evidence validation

**Implemented:** November 24, 2026. This validates record structure and completeness; it does not perform, authenticate or approve human reviews.

Copy [the blank template](laboratory/manual-record-template.json) for each actual environment. Keep the original template blank. Follow [the manual protocol](laboratory/manual-nvda.html), record what actually happened, and preserve earlier review files instead of overwriting them.

```powershell
npm run validate:manual -- "C:\your-chosen-folder\review.json"
```

The command reads 1–100 explicitly selected regular files. It does not scan directories, follow file symlinks, write files, import results, launch a browser, start NVDA or connect to any application/database. Input limits are 2 MiB per file and 20 MiB per invocation. Output contains ordinal input numbers, validity and counts, without filenames, reviewer names, observations or environment prose. Exit codes: 0 all structurally valid, 1 at least one failed, 2 invalid argument count.

## Recording actual observations

Use exactly the existing schema 1.0 fields and current fixture version. Include each current manual-outcome case exactly once, including review-candidate cases with partial automated observations. Keep cases you have not examined as `not-tested`; deleting them would hide outstanding work. An older fixture version is rejected by this current-version checker, but its historical evidence must remain preserved. Rejection is not an instruction to relabel old evidence with the new version.

| Status | Required evidence | Interpretation |
|---|---|---|
| `not-tested` | `checkedAt: null`, empty `observations`; optional planning uncertainty | No human result |
| `needs-review` | Time, environment, observations and nonempty uncertainty | Observed but unresolved; still outstanding |
| `pass` | Time, environment and observations | Self-declared scoped human outcome |
| `fail` | Time, environment and observations | Self-declared scoped human outcome |
| `not-applicable` | Time, environment and observations explaining the scoped decision | Self-declared applicability judgment |

Every observed case needs an ISO timestamp with an explicit timezone, for example `2026-11-24T10:30:00-06:00`. Invalid calendar dates, timezone-free times and empty observations are rejected. Record all environment fields as nonempty strings when observations exist. For a tool not used in that particular review, state `Not used —` followed by the reason; do not invent a version or imply that NVDA ran. Use separate files for Chrome and Edge or other different environments.

Reviewer attribution may remain `null` when unknown. Any entered attribution remains self-declared; `authenticated` must stay `false`. Include only appropriate reviewer attribution and synthetic laboratory observations, never application credentials, real client records or private page content. This validator does not semantically sanitize arbitrary free text.

Observed results are not required to match the fixture's intended result: discrepancies must remain available for investigation. A structurally valid file does not prove the review happened, that observations are accurate, that uncertainty is resolved or that a WCAG criterion/page is compliant. Counts are scoped to this worksheet. Validation never updates extension decisions or the laboratory dashboard and never changes human entries automatically.

## Verification

Four focused regressions cover blank/partial records; duplicate, unknown and missing cases; unsupported fields/versions and authentication claims; invalid timestamps and missing evidence; unresolved-review explanations; unknown attribution; unchanged source bytes; bounded output; invalid argument count; oversized and nonfile inputs. These are synthetic validator tests, not performed human reviews.
