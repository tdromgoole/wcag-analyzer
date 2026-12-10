# Local release preparation

```powershell
npm run package
```

This builds the unpacked extension, creates `dist/access-lens-2.4.1.zip` and writes its SHA-256 sidecar. The archive contains exactly the 36 paths in `scripts/extension-files.js`, including the debugger readiness check, with `manifest.json` at its root and the axe license included. It uses a fresh staging directory; stale unpacked files, scan folders, tests, benchmark results, laboratory/media assets, Node dependencies and native-reader profiles are excluded.

The existing unpacked build remains available at `dist/access-lens`. Build directories and output files must be ordinary workspace paths rather than links. Packaging cleans only its newly created staging directory and temporary archive. It creates the new archive before replacing an earlier local ZIP. It does not delete scan evidence, apply a retention policy or publish anything.

The tested Windows archiver uses .NET ZIP entries with explicit forward-slash paths. Other platforms require the `zip` utility and have not been verified by the Windows archive-reading test. The regression checks the complete entry allowlist, every entry's bytes against the unpacked build, manifest entry points, the archive checksum and exclusion/preservation of a synthetic stale private file.

Before any public release, the owner still needs to approve the supported browser/test scope, publisher/store destination, listing text and privacy disclosure, required imagery, current store requirements, third-party license notices and the final artifact. Those publication decisions are not implied by a passing local package check. Existing human accessibility reviews remain outstanding; automated results must not be advertised as WCAG certification.

No secured-application data, database module or AI service is part of this extension package. For the evidence-format preflight command, see [read-only validation](EVIDENCE-VALIDATION.md).


## Scan regression tests

### Check-level laboratory

```powershell
npm run test:lab:checks
```

This dedicated diagnostic lane inventories individual checks and writes the [check-level report](laboratory/CHECK-REGRESSION-REPORT.md) and [recorded results](laboratory/check-lab-results.json). It requires evaluated results on the intended fixtures and preserves failures and unavailable observations. It is separate from the ordinary test suite so documented diagnostic failures remain visible without being counted as passing coverage.

The committed report records the 2.2.0 run: two engine coverage gaps and a reproduced native state-contrast measurement defect remain visible in that record. Release 2.4.1 includes a state-capture fix verified in a [focused follow-up](laboratory/STATE-CONTRAST-REPAIR.md); the full-inventory entry remains open pending a new full-lab run and review. Updating release metadata does not relabel earlier evidence. A new run records its actual tested version. See [gap and reproduction notes](laboratory/CHECK-LAB-GAPS.md).

NVDA comparison development uses the existing optional Windows reader lane. Browser/model comparator checks are separate from real NVDA observations; real-reader verification of the new comparison remains pending. Follow [NVDA setup](NVDA-SETUP.md) for that lane.

### Scanner and saved evidence

Run the scanner and evidence regression suite with:

```powershell
npm run test:scans
```

The suite starts the local fixture server and uses installed Chrome. It covers the expanded scan, native keyboard/hover/tooltip/skip-link interactions, layout and zoom restoration, image/media/orientation/timing inventories, page comparisons, approved process replay, cancellation, privacy, saved reports and exports. Individual scan cases include real loaded/failed caption tracks, running/paused animations, cross-origin CSS limits, shadow-root context and configured scan ceilings.

All of these specs also run with `npm test`. To select a particular case, use `npm run test:scans -- --grep "media scans"`. Browser observations do not replace human WCAG or assistive-technology evaluation.

The GitHub Actions workflow in `.github/workflows/scans.yml` runs the scan suite on pull requests and pushes to `main`, using Windows and Chrome. Its manual dispatch also offers the full project suite. It installs locked dependencies and test browsers, rejects focused tests, and retains synthetic HTML reports and failure traces as CI artifacts for 14 days. This artifact lifetime is separate from audit-evidence retention. The workflow is active on GitHub; its first hosted run passed all 235 scan regressions.

Use `npm run test:ci` locally for the CI reporter configuration. Set `ACCESS_LENS_CI_SUITE=full` to select the full suite; the default is `scans`. Representative work applications, physical devices and actual human/screen-reader evaluations remain the workplace checks tracked in `WORK-FOLLOW-UPS.md`.
