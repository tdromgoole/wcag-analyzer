# Contrast Measurement Verification

**Date:** November 20, 2026

The existing scanner was exercised against controlled rendered examples. No production contrast algorithm changed during this verification.

Tests use real headless Chrome screenshots and the production crop/measurement path with mocked extension tab messaging. Native browser permission prompts remain outside this verification.

| Requirement | Verification |
|---|---|
| White text over a charcoal image overlay | A local synthetic image and translucent charcoal overlay retain measured passing evidence at device pixel ratios 1 and 2. A pale-overlay negative control produces a detected failure. Wrapped text has multiple measured regions. |
| Static gradients | All-above-threshold dark samples resolve to passing element checks; all-below-threshold pale samples resolve to failures. Mixed passing/failing samples remain incomplete. An opacity effect that invalidates the CSS foreground measurement remains unsupported/incomplete. |
| WCAG calculations | Existing tests check linearized sRGB, black/white ratio, normal/large-text thresholds and bold-size boundaries. Comparisons use the unrounded ratio. |
| Fractional bounds and antialiasing safeguards | Only fully contained device pixels are sampled. Adjacent colors outside fractional regions are excluded. The foreground comes from computed CSS rather than antialiased glyph-edge pixels. |
| Edge and rare pixels | Region-edge diagnostics retain their samples. A single failing interior pixel among repeated dark pixels is retained in counts and histograms. No edge band is discarded or assumed to be antialiasing. |
| Cleanup and privacy | Temporary text styles and detached overlays are restored. Exported evidence retains numerical diagnostics without image URLs, screenshot bytes or page text. |

## Regression files

- `tests/contrast-charcoal-overlay.spec.js`: exact image/charcoal overlay pair at standard and high DPI.
- `tests/contrast-gradient-boundaries.spec.js`: supported static-gradient boundaries and retained mixed/unsupported review.
- `tests/contrast-fallback.spec.js`: WCAG calculation and unsupported CSS boundaries.
- `tests/contrast-bounds.spec.js`: fractional sampling geometry and adjacent-color exclusion.
- `tests/contrast-debug.spec.js`: edge-band and single-pixel evidence preservation.

## Interpretation

A passing measured element is not complete criterion coverage. Samples describe the evaluated text-line rectangles and state, not glyph-level OCR, every interactive state, or arbitrary image content. Capture failures, mixed backgrounds, unsupported effects, changed geometry and unmeasured regions keep their existing review requirements. The no-capture laboratory gradient example remains manual; it does not contradict the separately verified screenshot-enabled path.

The AA text thresholds are 4.5:1 for normal text and 3:1 for qualifying large text; exceptions still require evaluation. See [W3C Contrast (Minimum) guidance](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html), including its unrounded comparisons and CSS-color guidance for antialiasing. Non-text contrast remains a separate criterion.
