# Local release preparation

```powershell
npm run package
```

This builds the unpacked extension, creates `dist/access-lens-1.17.0.zip` and writes its SHA-256 sidecar. The archive contains exactly the 33 paths in `scripts/extension-files.js`, with `manifest.json` at its root and the axe license included. It uses a fresh staging directory; stale unpacked files, scan folders, tests, benchmark results, laboratory/media assets, Node dependencies and native-reader profiles are excluded.

The existing unpacked build remains available at `dist/access-lens`. Build directories and output files must be ordinary workspace paths rather than links. Packaging cleans only its newly created staging directory and temporary archive. It creates the new archive before replacing an earlier local ZIP. It does not delete scan evidence, apply a retention policy or publish anything.

The tested Windows archiver uses .NET ZIP entries with explicit forward-slash paths. Other platforms require the `zip` utility and have not been verified by the Windows archive-reading test. The regression checks the complete entry allowlist, every entry's bytes against the unpacked build, manifest entry points, the archive checksum and exclusion/preservation of a synthetic stale private file.

Before any public release, the owner still needs to approve the supported browser/test scope, publisher/store destination, listing text and privacy disclosure, required imagery, current store requirements, third-party license notices and the final artifact. Those publication decisions are not implied by a passing local package check. Existing human accessibility reviews remain outstanding; automated results must not be advertised as WCAG certification.

No secured-application data, database module or AI service is part of this extension package. For the evidence-format preflight command, see [read-only validation](EVIDENCE-VALIDATION.md).
