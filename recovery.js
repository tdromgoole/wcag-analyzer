// Bounded write-ahead queue of content-free reports. No raw scan results are accepted.
(() => {
  const locks = new Map();
  // Supported object fields are context-specific. A known name elsewhere is
  // not permission to add it to an unrelated diagnostic or review object.
  const scalar = (value) =>
    value == null || ["string", "number", "boolean"].includes(typeof value);
  const number = (value) =>
    value == null || (typeof value === "number" && Number.isFinite(value));
  const object = (keys, children = {}) =>
    Object.assign(
      Object.fromEntries(
        keys
          .split(" ")
          .filter(Boolean)
          .map((key) => [key, scalar]),
      ),
      children,
    );
  const array = (item) => ({ array: item });
  const map = (keys, item) => ({ map: keys, item });
  const strings = array((value) => typeof value === "string");
  const target = strings,
    targets = array(target);
  const counts = object(
    "violations incomplete passes inapplicable",
    Object.fromEntries(
      ["violations", "incomplete", "passes", "inapplicable"].map((key) => [
        key,
        number,
      ]),
    ),
  );
  const attribution = object(
    "auditorId firstName lastName identityType authenticated",
  );
  const assessment = object("status checkedAt runId", { attribution });
  const applicability = object("suggestionId reasonCode scanId");
  const suggestion = object("id reasonCode requiresAuditorConfirmation scope", {
    criteria: strings,
  });
  const elementReview = object(
    "reviewId scanId status checkedAt notApplicableReason",
    { attribution, target },
  );
  const manual = object("status checkedAt", {
    attribution,
    applicabilityDecision: applicability,
    elementReviews: array(elementReview),
  });
  const reviewKeys =
    /^(?:1\.1\.1|1\.2\.1|1\.2\.2|1\.2\.3|1\.2\.4|1\.2\.5|1\.3\.1|1\.3\.2|1\.3\.3|1\.3\.4|1\.3\.5|1\.4\.1|1\.4\.2|1\.4\.3|1\.4\.4|1\.4\.5|1\.4\.10|1\.4\.11|1\.4\.12|1\.4\.13|2\.1\.1|2\.1\.2|2\.1\.4|2\.2\.1|2\.2\.2|2\.3\.1|2\.4\.1|2\.4\.2|2\.4\.3|2\.4\.4|2\.4\.5|2\.4\.6|2\.4\.7|2\.4\.11|2\.5\.1|2\.5\.2|2\.5\.3|2\.5\.4|2\.5\.7|2\.5\.8|3\.1\.1|3\.1\.2|3\.2\.1|3\.2\.2|3\.2\.3|3\.2\.4|3\.2\.6|3\.3\.1|3\.3\.2|3\.3\.3|3\.3\.4|3\.3\.7|3\.3\.8|4\.1\.2|4\.1\.3|keyboard|focus|dialogs|zoom|reader|content|scope-(?:pages|processes|support|interference|set))$/;
  const statusKeys =
    /^(?:pass|fail|not-tested|not-applicable|needs-review|needs-revalidation|scope-limited)$/;
  const reasons =
    /^(?:link-context-unsupported|link-cue-unverified|no-handler|module-unavailable|capture-unavailable|capture-color-mismatch|page-unavailable|engine-exception|unsupported-check|text-run-limit|unsupported-element|generated-text|animated-content|input-geometry|unsupported-css|insufficient-sample-area|off-screen|obscured|limit-reached|element-removed|inline-style-changed|computed-style-changed|text-hide-blocked|text-layout-changed|changed-during-scan|mixed-background|shadow-dependent|handler-failed|resolved)$/;
  const numeric = (keys) =>
    object(
      keys,
      Object.fromEntries(keys.split(" ").map((key) => [key, number])),
    );
  const debug = object(
    "schemaVersion method foregroundSource samplingBounds textShadowSuppressed fgColor",
    {
      ...numeric(
        "expectedContrastRatio minimumContrastRatio maximumContrastRatio sampledPixels belowThresholdPixels edgeBandBelowThresholdPixels interiorBelowThresholdPixels minimumInteriorRatio edgeBandCssPixels screenshotScaleX screenshotScaleY",
      ),
      regions: array(
        numeric(
          "index width height pixelWidth pixelHeight leftInsetCss topInsetCss rightInsetCss bottomInsetCss",
        ),
      ),
      histogram: array(object("color", numeric("count ratio"))),
      worstSamples: array(
        object("color nearRegionEdge", numeric("region x y ratio")),
      ),
    },
  );
  const check = object("id impact reviewReason engineReviewCode", {
    targetSize: object("neighborsTruncated", {
      source: (value) => value === "axe-core",
      kind: (value) => ["size", "spacing"].includes(value),
      reason: (value) =>
        [
          "measured",
          "unavailable",
          "large",
          "obscured",
          "contentOverflow",
          "partiallyObscured",
          "partiallyObscuredNonTabbable",
          "tooManyRects",
          "nonTabbableNeighbor",
        ].includes(value),
      ...numeric(
        "width height minSize closestOffset minOffset unlocatedNeighbors",
      ),
      nearbyTargets: array(
        array(
          (value) =>
            typeof value === "string" &&
            value.length <= 4000 &&
            /^(?:[a-z*]+:nth-child\(\d+\))(?: > [a-z*]+:nth-child\(\d+\))*$/.test(
              value,
            ),
        ),
      ),
    }),
    measurements: object(
      "fgColor bgColor",
      numeric("contrastRatio fontSize fontWeight expectedContrastRatio"),
    ),
    contrastDebug: debug,
    supplementaryIcons: object("reason assessment", { kinds: strings }),
    linkDistinction: object(
      "method contextType limited hoverFocusVerified",
      numeric(
        "staticTextStyles minimumLinkToTextRatio requiredLinkToTextRatio",
      ),
    ),
    occlusion: object("relation blockerTag", numeric("region")),
    textRunSummary: object("limited", {
      ...numeric("total passed failed unresolved"),
      unresolvedReasons: map(reasons, number),
    }),
    automaticBackground: object(
      "method",
      numeric(
        "minimumContrastRatio maximumContrastRatio sampledPixels textRegions",
      ),
    ),
  });
  const reference = object("present valid", { count: number, targets });
  const node = object(
    "locatorAvailable elementType labelPresent labelReferencePresent descriptionReferencePresent altPresent role focusable disabled impact alternativeText",
    {
      target,
      states: map(
        /^aria-(?:hidden|expanded|selected|checked|disabled|required|invalid|busy|pressed|modal|multiselectable|readonly)$/,
        scalar,
      ),
      measurements: numeric(
        "width height fontSize fontWeight lineHeight outlineWidth",
      ),
      relationships: object("", {
        parent: target,
        labels: targets,
        labelledBy: reference,
        describedBy: reference,
        controls: reference,
        owns: reference,
      }),
      secondPass: object(
        "engine initialEngine initialStatus status attempted reason explanation",
      ),
      any: array(check),
      all: array(check),
      none: array(check),
    },
  );
  const rule = object("id impact help description", {
    tags: strings,
    guidance: object("fix example verify"),
    nodes: array(node),
  });
  const buckets = object(
    "",
    Object.fromEntries(
      ["violations", "incomplete", "passes", "inapplicable"].map((key) => [
        key,
        array(rule),
      ]),
    ),
  );
  const observationMeasurements = object(
    "property reason beforeObscured afterObscured rendered nativeControls muted autoplay audioElement videoElement captionsTrackPresent descriptionsTrackPresent paused loop nativeTable declaredTableRole declaredGridRole descendantHeaderCells descendantCaption descendantHeaderReferences rowCountAttributePresent columnCountAttributePresent nativeField editableRegion required disabled readOnly invalidIndicated nativeConstraintInvalid errorReferencePresent descriptionReferencePresent autocompleteAttributePresent imageElement graphicElement imageRole backgroundPresent alternativeAttributePresent emptyAlternative ariaHiddenAttribute presentationalRole nativeInteractive declaredInteractiveRole explicitTabStop editable pointerHandler pointerCursor inert horizontal vertical emailField telephoneField infinite clickListener pointerListener touchListener keyboardListener sameDocumentFragment fragmentTargetPresent fragmentDecodingFailed tooltipRole tooltipTriggerReference singleTooltipReference popupVisible triggerFocused triggerConnected actionAttempted phase twoDimensionalCandidate hiddenAfterLayout ariaInvalid nativeInvalid errorReferencePresent errorReferenceResolved descriptionReferencePresent descriptionReferenceResolved referenceTextPresent visible textChanged newlyVisible liveRegionPresent liveRegionChanged focused linkConnected observedKeyboardActivation defaultPrevented focusWithinDestination focusMoved documentFocused scrollChanged hashMatches destinationVisible visibilityChanged controlStateChanged stateChanged clickObserved releasedInside pressObservationAvailable controlConnected returnedToBaseline componentKind contentSize",
    numeric(
      "cssOrder expectedPx actualPx durationSeconds left right viewportWidth excessX excessY tabIndex durationMs iterations beforeExcessX beforeExcessY afterExcessX afterExcessY changedElements variantIndex headingCount imageCount linkCount controlCount missingAlternativeCount checkedControlCount expandedControlCount invalidControlCount",
    ),
  );
  Object.assign(
    observationMeasurements,
    Object.fromEntries(
      "headingLevelJump nameAttributePresent labelReferencePresent labelPresent accessKeyPresent shortcutDeclarationPresent listenerInventoryAvailable processRecorded motionPropertyHandler orientationPropertyHandler"
        .split(" ")
        .map((key) => [key, (value) => typeof value === "boolean"]),
    ),
    Object.fromEntries(
      "reviewCandidateCount headingLevel labelCount accessKeyCount shortcutDeclarationCount keyboardListenerCount motionListenerCount orientationListenerCount observedCharacterEvents preventedCharacterEvents focusChangeEvents domChangeEvents savedPageCount visitedStateCount pendingStateCount processStepCount checkpointCount supportObservationCount"
        .split(" ")
        .map((key) => [
          key,
          (value) =>
            Number.isSafeInteger(value) && value >= 0 && value <= 100000,
        ]),
    ),
    {
      observedAt: (value) =>
        typeof value === "string" &&
        Number.isFinite(Date.parse(value)) &&
        new Date(value).toISOString() === value,
      browserFamily: (value) =>
        ["Chrome", "Edge", "Firefox", "Safari"].includes(value),
      assistiveTechnology: (value) =>
        ["Keyboard only", "NVDA", "JAWS", "VoiceOver", "TalkBack"].includes(
          value,
        ),
      reviewOutcome: (value) =>
        ["Works in tested tasks", "Issue observed", "Not tested"].includes(
          value,
        ),
    },
  );
  const observation = object("locatorAvailable", {
    target,
    measurements: observationMeasurements,
  });
  Object.assign(
    observationMeasurements,
    numeric(
      "alternativePattern patternSize tracksLoaded trackLoadErrors captionCueCount inspectedRules orientationRules hidingRules rotatingRules unreadableSheets linkToTextRatio pagesCompared navigationDifferences identificationDifferences helpDifferences headingDifferences journeyStep embeddedFrames canvasElements openShadowRoots customWidgets mediaElements nativeForms",
    ),
    Object.fromEntries(
      "adjacentRepeat linkedImage captionPresent explicitPresentationalRole audiblePlayback mediaMetadataReady refreshTimer runningAnimation reducedMotionRequested pauseControlCandidatePresent underlineCue borderCue weightCue surroundingTextPresent hashChanged dialogCountChanged titleRepeated pageTitlePresent languagePresent replayApproved"
        .split(" ")
        .map((key) => [key, (value) => typeof value === "boolean"]),
    ),
  );
  // Passive keyboard observations mark human review requirements explicitly.
  Object.assign(observationMeasurements, {
    emptyAlternative: (value) => typeof value === "boolean",
    keyboardAccessReviewRequired: (value) => typeof value === "boolean",
    focusVisibilityReviewRequired: (value) => typeof value === "boolean",
  });
  Object.assign(
    observationMeasurements,
    object(
      "stateActivated textStatus indicatorStatus textReason indicatorReason fgColor bgColor method indicatorForeground indicatorBackground indicatorMethod",
      numeric(
        "contrastRatio expectedContrastRatio indicatorRatio indicatorExpectedRatio",
      ),
    ),
  );
  Object.assign(
    observationMeasurements,
    object(
      "dialogVisible nativeModal declaredModal focusInside documentFocused browserBoundary frameBoundary triggerConnected triggerReturned",
      numeric("step"),
    ),
  );
  const testLimit = (value) =>
    value == null || (Number.isSafeInteger(value) && value >= 0);
  const automaticRun = object("startedAt finishedAt", {
    status: (value) =>
      ["running", "completed", "limited", "interrupted"].includes(value),
    tests: array(
      object("id reason", {
        status: (value) =>
          ["completed", "limited", "interrupted", "unavailable"].includes(
            value,
          ),
      }),
    ),
    guidedChecks: strings,
  });
  const supplementalCheck = object(
    "id name reviewRequired truncated status runId scanId recordedAt finishedAt reason inspectedElements delegatedListeners framesPresent completeEnumeration windowMs initialPopupVisible selectionSource zoomFactor originalZoomFactor zoomRestored",
    {
      observationLimit: testLimit,
      elementLimit: testLimit,
      criteria: strings,
      target,
      popupTarget: target,
      triggerTarget: target,
      observations: array(observation),
      stateMeasurements: array(observation),
      dialogMeasurements: array(observation),
      attribution,
    },
  );
  const keyboard = object(
    "id status startedAt finishedAt scannedAt freshTraversalAfter pageStateKey mode stepsPerDirection reason reviewRequired",
    {
      limitations: strings,
      repeatedFocus: array(number),
      assessment,
      entries: array(
        object("step elapsedMs key direction boundary documentFocused", {
          target,
          flags: strings,
          visibility: object(
            "method",
            numeric(
              "sampledPoints visiblePoints coveredPoints unknownPoints outsideViewportPoints",
            ),
          ),
          rectangle: numeric("x y width height"),
          indicator: object(
            "outlineStyle boxShadowPresent",
            numeric("outlineWidth"),
          ),
        }),
      ),
    },
  );
  const ruleIDs = object(
    "",
    Object.fromEntries(
      ["violations", "incomplete", "passes", "inapplicable"].map((key) => [
        key,
        strings,
      ]),
    ),
  );
  const elementCoverage = object(
    "candidateEnumerationLimited relevantElementEnumeration completeAutomatedCoverage",
    {
      ...numeric(
        "uniqueLocatedTargets uniqueCandidateTargets uniqueObservedTargets unlocatedCandidateChecks unlocatedRuleElementChecks unavailableNodeLists additionalCandidateChecks",
      ),
      ruleElementChecks: counts,
    },
  );
  const issue = object("rule impact key", { target });
  const verification = object(
    "verificationId findingId sourceScanId sourceScannedAt verificationScanId rule status checkedAt",
    { target, attribution },
  );
  const schema = object("schemaVersion pagePath scanId scannedAt", {
    attribution,
    privacy: object(
      "mode alternativeTextIncluded structuralLocatorsOnly pagePathIncluded queryAndFragmentIncluded legacyAlternativeTextRemoved",
    ),
    tool: object("name version", { engine: object("name version") }),
    scope: object("description standard", { limitations: strings }),
    summary: object(
      "",
      Object.fromEntries(
        ["violations", "incomplete", "passes", "inapplicable"].map((key) => [
          key,
          numeric("rules elements"),
        ]),
      ),
    ),
    completeness: object(
      "status scanCompleted closedShadowRoots manualInteractionTestingRequired assetPreloadStatus mediaMetadataUnavailable domSettledBeforeScan domChangedDuringScan",
      {
        ...numeric(
          "excludedFrames sameOriginFrames hiddenTabPanels openShadowRoots durationMs",
        ),
        limitations: strings,
      },
    ),
    contrastAnalysis: object(
      "status pageSweep interrupted",
      numeric("candidates resolved viewports"),
    ),
    scanPasses: object("", {
      first: object("engine", { elements: counts }),
      second: object(
        "engine",
        numeric(
          "considered attempted passed failed unresolved unsupported handlerFailures continuations",
        ),
      ),
      limitations: strings,
    }),
    supplementalChecks: object("recordedAt status truncated", {
      automaticRun,
      observationLimit: testLimit,
      elementLimit: testLimit,
      sampledElements: number,
      viewport: numeric("width height documentWidth"),
      checks: array(supplementalCheck),
      applicabilitySuggestions: array(suggestion),
      applicabilityInvalidatedAt: (value) =>
        typeof value === "string" && Number.isFinite(Date.parse(value)),
      applicabilityReopened: array((value) =>
        [
          "1.2.1",
          "1.2.2",
          "1.2.3",
          "1.2.4",
          "1.2.5",
          "1.4.2",
          "1.3.5",
        ].includes(value),
      ),
      applicabilityScope: object("scanId source status checkedAt", {
        attribution,
      }),
      samplingPlans: array(
        object(
          "id familyId groupId scanId pageKey stateKey approvedAt source scope",
          {
            attribution,
            members: array(object("variant selected", { target })),
          },
        ),
      ),
      automaticApplicability: array(
        object("source scope status reasonCode recordedAt", {
          criteria: strings,
        }),
      ),
      limitations: strings,
    }),
    pageIdentity: object("hashRouteUsed routeValuesExported pageKey", {
      queryKeysUsed: number,
    }),
    pageState: object(
      "key",
      numeric("slot dialogs selectedTabs expandedControls"),
    ),
    inventory: object(
      "",
      Object.fromEntries(
        ["features", "alerts", "structure", "aria", "order"].map((key) => [
          key,
          array(object("id help", { nodes: array(node) })),
        ]),
      ),
    ),
    results: buckets,
    manualChecks: map(reviewKeys, manual),
    keyboardTest: keyboard,
    findingVerifications: array(verification),
    comparison: object("previousScan previousScanId", {
      new: array(issue),
      remaining: array(issue),
      noLongerDetected: array(issue),
    }),
    textSpacingTest: object(
      "id name startedAt finishedAt status reason reviewRequired sampledElements truncated",
      {
        observationLimit: testLimit,
        elementLimit: testLimit,
        criteria: strings,
        observations: array(observation),
        overrideProblems: array(observation),
        settings: numeric(
          "lineHeight paragraphSpacingEm letterSpacingEm wordSpacingEm",
        ),
        limitations: strings,
      },
    ),
    wcagCoverage: object(
      "standard level total reviewComplete conformanceEstablished scope",
      {
        counts: map(statusKeys, number),
        scopeChecks: array({ ...manual, ...object("id name instruction") }),
        keyboardEvidence: object(
          "runId status recordedSteps reviewRequired reviewStatus",
          { assessment, relatedCriteria: strings },
        ),
        criteria: array(
          object("id level name instruction reference method status", {
            rules: ruleIDs,
            supplemental: array(
              object("check recordedAt", { candidates: number }),
            ),
            elementCoverage,
            manual,
            automaticApplicability: (value) => {
              try {
                return accessLensAutomaticApplicability([value]).length === 1;
              } catch {
                return false;
              }
            },
            applicabilitySuggestion: suggestion,
          }),
        ),
      },
    ),
  });
  function supportedFields(value, shape, depth = 0) {
    if (depth > 60) return false;
    if (value == null) return true; // Optional historical fields remain optional.
    if (typeof shape === "function") return shape(value);
    if (shape.array)
      return (
        Array.isArray(value) &&
        value.every((item) => supportedFields(item, shape.array, depth + 1))
      );
    if (typeof value !== "object" || Array.isArray(value)) return false;
    return Object.entries(value).every(([key, child]) =>
      shape.map
        ? shape.map.test(key) && supportedFields(child, shape.item, depth + 1)
        : Object.hasOwn(shape, key) &&
          supportedFields(child, shape[key], depth + 1),
    );
  }

  Object.assign(accessLensSettings, {
    // A scan counts as preserved while it is staged locally or once it has
    // been archived to the selected folder's page history.
    async hasScanEvidence(filename, scanId) {
      const matches = (report) => report?.scanId === scanId;
      if (
        Object.values(await this.retainedSnapshots()).some(
          (entry) => entry.filename === filename && matches(entry.report),
        )
      )
        return true;
      const settings = await this.read();
      return (
        await this.archivedFindingReports(filename, settings)
      ).reports.some(matches);
    },
    async archivedFindingReports(filename, settings) {
      const sources = {
        folderSelected: Boolean(settings.directory),
        archiveFound: false,
        scannedFiles: 0,
        matchingSnapshots: 0,
        bytesRead: 0,
        invalid: 0,
        unreadable: 0,
        limited: false,
      };
      const reports = [];
      if (!settings.directory) return { reports, sources };
      if (
        (await settings.directory.queryPermission({ mode: "readwrite" })) !==
        "granted"
      )
        throw this.failure("FOLDER_PERMISSION");
      let directory;
      try {
        directory = await settings.directory.getDirectoryHandle(
          "access-lens-history",
        );
      } catch (error) {
        if (error.name === "NotFoundError") return { reports, sources };
        throw error;
      }
      sources.archiveFound = true;
      const historyName = this.snapshotHistoryName(filename);
      for await (const [name, handle] of directory.entries()) {
        if (handle.kind === "file" && name === historyName) {
          // The page's line-per-save history; read every line it holds.
          if (sources.scannedFiles >= 1000) {
            sources.limited = true;
            break;
          }
          sources.scannedFiles++;
          let text;
          try {
            const file = await handle.getFile();
            if (sources.bytesRead + file.size > 100 * 1024 * 1024) {
              sources.limited = true;
              break;
            }
            sources.bytesRead += file.size;
            text = await file.text();
          } catch {
            sources.unreadable++;
            continue;
          }
          for (const line of text.split("\n")) {
            if (!line.trim()) continue;
            try {
              const raw = JSON.parse(line);
              if (raw?.filename !== filename) throw new Error();
              reports.push((await this.verifiedSnapshotEntry(raw)).report);
              sources.matchingSnapshots++;
            } catch {
              sources.invalid++;
            }
          }
          continue;
        }
        if (
          handle.kind !== "file" ||
          !/^(?:snapshot-[a-f0-9]{64}|scan-[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}|bundle-[a-f0-9]{64})\.json$/i.test(
            name,
          )
        )
          continue;
        if (sources.scannedFiles >= 1000) {
          sources.limited = true;
          break;
        }
        sources.scannedFiles++;
        let raw;
        try {
          const file = await handle.getFile();
          if (file.size > 25 * 1024 * 1024) {
            sources.invalid++;
            continue;
          }
          if (sources.bytesRead + file.size > 100 * 1024 * 1024) {
            sources.limited = true;
            break;
          }
          sources.bytesRead += file.size;
          raw = JSON.parse(await file.text());
        } catch {
          sources.unreadable++;
          continue;
        }
        if (raw?.reportType === "compact-preserved-evidence") {
          try {
            if (
              name !== `bundle-${raw.bundleId}.json` ||
              !this.expandCompactBundle
            )
              throw new Error();
            const entries = await this.expandCompactBundle(raw);
            for (const entry of entries)
              if (entry.filename === filename) {
                reports.push(entry.report);
                sources.matchingSnapshots++;
              }
          } catch {
            sources.invalid++;
          }
          continue;
        }
        if (raw?.filename !== filename) continue;
        try {
          if (
            raw.schemaVersion !== "1.0" ||
            raw.reportType !== "preserved-snapshot"
          )
            throw new Error();
          const identity = await this.snapshotIdentity(
            raw.report,
            raw.filename,
          );
          if (
            identity.id !== raw.id ||
            (name !== `snapshot-${raw.id}.json` &&
              name !== this.snapshotArchiveName({ report: raw.report }, raw.id))
          )
            throw new Error();
          const entry = {
            id: raw.id,
            filename: raw.filename,
            report: identity.snapshot,
            recordedAt: raw.recordedAt,
            ...(raw.events ? { events: raw.events } : {}),
          };
          if (
            raw.events &&
            JSON.stringify(raw.events) !==
              JSON.stringify(this.snapshotEvents(entry))
          )
            throw new Error();
          reports.push(identity.snapshot);
          sources.matchingSnapshots++;
        } catch {
          sources.invalid++;
        }
      }
      return { reports, sources };
    },
    async tooltipPairSuggestions(
      filename,
      currentReport,
      includeArchive = false,
    ) {
      if (!/^access-lens-[a-f0-9]{64}\.json$/.test(filename || ""))
        throw this.failure("UNSAFE_EVIDENCE");
      const current = this.normalizeEvidence(currentReport),
        scannedAt = Date.parse(current.scannedAt);
      if (
        !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(
          current.scanId || "",
        ) ||
        !Number.isFinite(scannedAt) ||
        scannedAt > Date.now()
      )
        throw this.failure("UNSAFE_EVIDENCE");
      const local = [];
      // Verify copies directly: this read-only feature must not migrate staging.
      for (const [id, entry] of Object.entries(
        (await this.read("evidence-snapshots")).entries || {},
      )) {
        if (entry.filename !== filename) continue;
        const identity = await this.snapshotIdentity(entry.report, filename);
        if (entry.id !== id || identity.id !== id)
          throw this.failure("HISTORY_CONFLICT");
        local.push(identity.snapshot);
      }
      const archive = includeArchive
        ? await this.archivedFindingReports(filename, await this.read())
        : null;
      const pairs = new Map();
      // Suggestions are structural choices only, never restored observations or decisions.
      for (const report of [...local, ...(archive?.reports || [])]) {
        if (
          report.scanId === current.scanId ||
          report.pagePath !== current.pagePath ||
          report.pageState?.key !== current.pageState?.key ||
          report.pageIdentity?.pageKey !== current.pageIdentity?.pageKey ||
          !Number.isFinite(Date.parse(report.scannedAt)) ||
          Date.parse(report.scannedAt) >= scannedAt
        )
          continue;
        for (const value of report.supplementalChecks?.checks || []) {
          if (
            value.id !== "tooltip-interaction" ||
            value.selectionSource !== "auditor-selected-pair"
          )
            continue;
          const check = accessLensTooltipInteraction(value);
          if (
            check.scanId !== report.scanId ||
            !check.observations.length ||
            Date.parse(check.recordedAt) < Date.parse(report.scannedAt) ||
            Date.parse(check.finishedAt) > scannedAt
          )
            continue;
          const item = {
            target: check.target,
            popupTarget: check.popupTarget,
            sourceScanId: report.scanId,
            sourceRunId: check.runId,
            recordedAt: new Date(check.recordedAt).toISOString(),
            finishedAt: new Date(check.finishedAt).toISOString(),
          };
          const key = JSON.stringify([item.target, item.popupTarget]),
            previous = pairs.get(key);
          // Ties choose a reproducible historical example of the identical pair,
          // not a current run winner. Different popup paths remain separate choices.
          if (
            !previous ||
            Date.parse(item.finishedAt) > Date.parse(previous.finishedAt) ||
            (item.finishedAt === previous.finishedAt &&
              (Date.parse(item.recordedAt) > Date.parse(previous.recordedAt) ||
                (item.recordedAt === previous.recordedAt &&
                  item.sourceRunId < previous.sourceRunId)))
          )
            pairs.set(key, item);
        }
      }
      const items = [...pairs.values()].sort(
        (a, b) =>
          Date.parse(b.finishedAt) - Date.parse(a.finishedAt) ||
          JSON.stringify([a.target, a.popupTarget]).localeCompare(
            JSON.stringify([b.target, b.popupTarget]),
          ),
      );
      return {
        items: items.slice(0, 100),
        limited: items.length > 100 || Boolean(archive?.sources.limited),
        scope: archive?.sources.folderSelected
          ? "local-and-selected-folder-archive"
          : "local",
        ...(archive ? { archiveSources: archive.sources } : {}),
        requiresConfirmation: true,
      };
    },
    async findingCandidates(reports, limit = 100) {
      const findings = [],
        seen = new Set();
      let limited = false,
        unsupportedSources = false;
      const ordered = [...reports].sort(
        (a, b) => Date.parse(b.scannedAt) - Date.parse(a.scannedAt),
      );
      scan: for (const report of ordered)
        for (const rule of report.results?.violations || [])
          for (const node of rule.nodes || []) {
            const key = JSON.stringify([report.scanId, rule.id, node.target]);
            if (seen.has(key)) continue;
            seen.add(key);
            try {
              accessLensElementReviews([
                {
                  reviewId: report.scanId,
                  scanId: report.scanId,
                  target: node.target,
                  status: "fail",
                  checkedAt: report.scannedAt,
                  attribution: null,
                },
              ]);
              if (!/^[a-z][a-z0-9-]{0,100}$/.test(rule.id || ""))
                throw new Error();
            } catch {
              unsupportedSources = true;
              continue;
            }
            if (findings.length >= limit) {
              limited = true;
              break scan;
            }
            findings.push({
              findingId: await accessLensWorkflow.findingId(
                report.scanId,
                rule.id,
                node.target,
              ),
              sourceScanId: report.scanId,
              sourceScannedAt: report.scannedAt,
              rule: rule.id,
              target: structuredClone(node.target),
            });
          }
      return {
        findings,
        limited,
        unsupportedSources,
        scope: "local-preserved-snapshots",
      };
    },
    async mutate(key, transform) {
      const db = await this.database();
      try {
        return await new Promise((resolve, reject) => {
          const tx = db.transaction("preferences", "readwrite"),
            store = tx.objectStore("preferences");
          const request = store.get(key);
          let result, failure;
          request.onsuccess = () => {
            try {
              result = transform(request.result);
              result === undefined ? store.delete(key) : store.put(result, key);
            } catch (error) {
              failure = error;
              tx.abort();
            }
          };
          tx.oncomplete = () => resolve(result);
          tx.onerror = tx.onabort = () =>
            reject(
              failure || tx.error || new Error("Storage transaction failed."),
            );
        });
      } finally {
        db.close();
      }
    },
    async pending() {
      // Normalize supported legacy queued copies in the same IDB transaction.
      const queue = await this.mutate("pending-saves", (previous) => {
        const entries = previous?.entries || {};
        for (const entry of Object.values(entries)) {
          entry.report = this.normalizeEvidence(entry.report);
          if (entry.resolutionGuard) {
            if (
              Object.keys(entry.resolutionGuard).some(
                (key) => !["conflict", "confirmation"].includes(key),
              )
            )
              throw this.failure("INVALID_REPORT");
            entry.resolutionGuard.conflict = accessLensReviewConflict(
              entry.resolutionGuard.conflict,
            );
            this.assertReviewResolution(
              entry.report,
              entry.report,
              entry.resolutionGuard,
            );
          }
          entry.bytes =
            JSON.stringify({
              report: entry.report,
              metadata: entry.metadata,
              ...(entry.resolutionGuard
                ? { resolutionGuard: entry.resolutionGuard }
                : {}),
            }).length * 2;
        }
        return { entries };
      });
      return queue.entries;
    },
    validateEvidenceFields(report) {
      if (
        !report ||
        typeof report !== "object" ||
        Array.isArray(report) ||
        !supportedFields(report, schema)
      )
        throw this.failure("UNSAFE_EVIDENCE");
      for (const rules of Object.values(report.results || {}))
        for (const rule of rules || [])
          for (const node of rule?.nodes || [])
            for (const check of [
              ...(node?.any || []),
              ...(node?.all || []),
              ...(node?.none || []),
            ])
              if (check?.targetSize) {
                const value = check.targetSize;
                if (
                  !["target-size", "target-offset"].includes(check.id) ||
                  value.kind !==
                    (check.id === "target-size" ? "size" : "spacing") ||
                  value.source !== "axe-core" ||
                  !value.reason ||
                  typeof value.neighborsTruncated !== "boolean" ||
                  !Number.isInteger(value.unlocatedNeighbors) ||
                  value.unlocatedNeighbors < 0 ||
                  value.unlocatedNeighbors > 10 ||
                  !Array.isArray(value.nearbyTargets) ||
                  value.nearbyTargets.length > 10 ||
                  value.nearbyTargets.some(
                    (target) =>
                      !Array.isArray(target) ||
                      !target.length ||
                      target.length > 30 ||
                      target.some(
                        (part) =>
                          typeof part !== "string" ||
                          part.length > 4000 ||
                          !/^(?:[a-z*]+:nth-child\(\d+\))(?: > [a-z*]+:nth-child\(\d+\))*$/.test(
                            part,
                          ),
                      ),
                  ) ||
                  [
                    "width",
                    "height",
                    "minSize",
                    "closestOffset",
                    "minOffset",
                  ].some(
                    (key) =>
                      value[key] !== undefined &&
                      (typeof value[key] !== "number" ||
                        !Number.isFinite(value[key]) ||
                        value[key] < 0 ||
                        (key.startsWith("min") && value[key] === 0)),
                  )
                )
                  throw this.failure("UNSAFE_EVIDENCE");
              }
      for (const check of (report.supplementalChecks?.checks || []).filter(
        (check) => check?.id?.startsWith("review-helper-"),
      )) {
        const id = check.id.slice("review-helper-".length),
          guide = globalThis.accessLensWorkflow?.reviewGuides?.[id];
        if (
          !guide ||
          !Object.hasOwn(accessLensWorkflow.reviewGuides, id) ||
          check.name !== guide.title ||
          check.scanId !== report.scanId ||
          check.reviewRequired !== true ||
          check.completeEnumeration !== false ||
          JSON.stringify(check.criteria) !==
            JSON.stringify(id.startsWith("scope-") ? [] : [id]) ||
          !["completed-for-scope", "limited"].includes(check.status) ||
          !Number.isFinite(Date.parse(check.finishedAt))
        )
          throw this.failure("UNSAFE_EVIDENCE");
        for (const observation of check.observations || []) {
          const phase = observation.measurements.phase;
          if (
            ![
              "review-summary",
              "structure-candidate",
              "support-result",
              "shortcut-observation",
            ].includes(phase) ||
            (phase === "support-result" && id !== "scope-support") ||
            (phase === "shortcut-observation" && id !== "2.1.4")
          )
            throw this.failure("UNSAFE_EVIDENCE");
        }
      }
      if (
        (report.supplementalChecks?.checks || []).some(
          (check) =>
            !check ||
            (Object.hasOwn(check, "selectionSource") &&
              (check.id !== "tooltip-interaction" ||
                !["declared-association", "auditor-selected-pair"].includes(
                  check.selectionSource,
                ))),
        )
      )
        throw this.failure("UNSAFE_EVIDENCE");
      if (
        (report.supplementalChecks?.checks || []).some(
          (check) =>
            Object.hasOwn(check, "stateMeasurements") &&
            check.id !== "state-contrast",
        )
      )
        throw this.failure("UNSAFE_EVIDENCE");
      if (
        (report.supplementalChecks?.checks || []).some(
          (check) =>
            (Object.hasOwn(check, "dialogMeasurements") ||
              Object.hasOwn(check, "triggerTarget")) &&
            check.id !== "dialog-behavior",
        )
      )
        throw this.failure("UNSAFE_EVIDENCE");
      return report;
    },
    // Preserve distinct submissions independently of the mutable current queue.
    normalizeEvidence(report) {
      // Supported legacy exports differ by verbatim image alternatives. Remove
      // those from the new copy; reject raw/unknown report formats rather than
      // pretending that an arbitrary input's privacy label is trustworthy.
      if (report.supplementalChecks?.applicabilityScope)
        accessLensApplicabilityScope(
          report.supplementalChecks.applicabilityScope,
        );
      if (report.supplementalChecks?.samplingPlans) {
        if (
          !Array.isArray(report.supplementalChecks.samplingPlans) ||
          report.supplementalChecks.samplingPlans.length > 100
        )
          throw this.failure("UNSAFE_EVIDENCE");
        for (const plan of report.supplementalChecks.samplingPlans)
          accessLensSamplingPlan(plan);
      }
      if (report.supplementalChecks?.automaticApplicability)
        accessLensAutomaticApplicability(
          report.supplementalChecks.automaticApplicability,
        );
      const roots = new Set([
        "schemaVersion",
        "pagePath",
        "scanId",
        "privacy",
        "tool",
        "scannedAt",
        "scope",
        "summary",
        "completeness",
        "contrastAnalysis",
        "scanPasses",
        "supplementalChecks",
        "pageIdentity",
        "inventory",
        "results",
        "wcagCoverage",
        "pageState",
        "manualChecks",
        "keyboardTest",
        "comparison",
        "textSpacingTest",
      ]);
      roots.add("attribution");
      roots.add("findingVerifications");
      if (!report || Object.keys(report).some((key) => !roots.has(key)))
        throw this.failure("UNSAFE_EVIDENCE");
      this.validateEvidenceFields(report);
      const copy = JSON.parse(JSON.stringify(report));
      if (Array.isArray(copy.supplementalChecks?.checks)) {
        const discovered = copy.supplementalChecks.checks.filter(
          (check) => check?.id === "listener-interaction",
        );
        if (discovered.length > 1) throw this.failure("UNSAFE_EVIDENCE");
        for (const check of discovered) {
          try {
            Object.assign(check, accessLensListenerDiscovery(check));
            if (check.scanId !== copy.scanId) throw new Error();
          } catch {
            throw this.failure("UNSAFE_EVIDENCE");
          }
        }
      }
      const tooltipChecks = (copy.supplementalChecks?.checks || []).filter(
        (check) => check?.id === "tooltip-interaction",
      );
      const stateChecks = (copy.supplementalChecks?.checks || []).filter(
        (check) => check?.id === "state-contrast",
      );
      const dialogChecks = (copy.supplementalChecks?.checks || []).filter(
        (check) => check?.id === "dialog-behavior",
      );
      if (
        dialogChecks.length > 100 ||
        new Set(dialogChecks.map((check) => JSON.stringify(check.target)))
          .size !== dialogChecks.length
      )
        throw this.failure("UNSAFE_EVIDENCE");
      for (const check of dialogChecks) {
        try {
          accessLensDialogCheck(check);
          if (check.scanId !== copy.scanId) throw new Error();
        } catch {
          throw this.failure("UNSAFE_EVIDENCE");
        }
      }
      if (
        stateChecks.length > 100 ||
        new Set(stateChecks.map((check) => JSON.stringify(check.target)))
          .size !== stateChecks.length
      )
        throw this.failure("UNSAFE_EVIDENCE");
      for (const check of stateChecks) {
        try {
          accessLensStateContrastCheck(check);
          if (check.scanId !== copy.scanId) throw new Error();
        } catch {
          throw this.failure("UNSAFE_EVIDENCE");
        }
      }
      if (
        tooltipChecks.length > 100 ||
        new Set(
          tooltipChecks.map((check) =>
            JSON.stringify([check.scanId, check.target]),
          ),
        ).size !== tooltipChecks.length ||
        new Set(tooltipChecks.map((check) => check.runId)).size !==
          tooltipChecks.length
      )
        throw this.failure("UNSAFE_EVIDENCE");
      for (const check of tooltipChecks) {
        try {
          Object.assign(check, accessLensTooltipInteraction(check));
          if (check.scanId !== copy.scanId) throw new Error();
        } catch {
          throw this.failure("UNSAFE_EVIDENCE");
        }
      }
      const forbidden = new Set([
        "html",
        "text",
        "attributes",
        "value",
        "failureSummary",
        "message",
        "relatedNodes",
        "rawHTML",
        "dataUrl",
        "screenshot",
        "credentials",
        "sourceMetadata",
        "applicationBuild",
        "commitHash",
      ]);
      let removed = false;
      const visit = (value, criterionId) => {
        if (!value || typeof value !== "object") return;
        const criterion = /^[1-4]\.\d+\.\d+$/.test(value.id || "")
          ? value.id
          : criterionId;
        for (const key of Object.keys(value)) {
          if (key === "findingVerifications") {
            try {
              value[key] = accessLensFindingVerifications(value[key]);
            } catch {
              throw this.failure("UNSAFE_EVIDENCE");
            }
            continue;
          }
          if (key === "elementReviews") {
            try {
              value[key] = accessLensElementReviews(value[key]);
            } catch {
              throw this.failure("UNSAFE_EVIDENCE");
            }
            continue;
          }
          if (key === "applicabilityDecision") {
            try {
              if (value.status !== "not-applicable") throw new Error();
              value[key] = accessLensApplicabilityDecision(
                value[key],
                criterion,
              );
            } catch {
              throw this.failure("UNSAFE_EVIDENCE");
            }
            continue;
          }
          if (key === "attribution") {
            try {
              value[key] =
                value[key] == null ? null : accessLensAttribution(value[key]);
            } catch {
              throw this.failure("UNSAFE_EVIDENCE");
            }
            continue;
          }
          if (key === "freshTraversalAfter") {
            try {
              value[key] = accessLensFreshTraversalAfter(value);
            } catch {
              throw this.failure("UNSAFE_EVIDENCE");
            }
            continue;
          }
          if (key === "alternativeText") {
            delete value[key];
            removed = true;
            continue;
          }
          if (forbidden.has(key)) throw this.failure("UNSAFE_EVIDENCE");
          if (key === "target" && Array.isArray(value[key])) {
            const tags = new Set(
              "html head title body main header footer nav section article aside div span p a button input select option textarea label img svg path ul ol li dl dt dd table caption thead tbody tfoot tr th td h1 h2 h3 h4 h5 h6 form fieldset legend video audio source iframe dialog details summary br hr strong em b i canvas slot *".split(
                " ",
              ),
            );
            for (const selector of value[key]) {
              if (
                typeof selector !== "string" ||
                !selector.split(" > ").every((segment) => {
                  const match =
                    /^([a-z*][a-z0-9-]*)(?::nth-child\([1-9]\d*\))?$/.exec(
                      segment,
                    );
                  return match && tags.has(match[1]);
                })
              )
                throw this.failure("UNSAFE_EVIDENCE");
            }
          }
          visit(value[key], /^[1-4]\.\d+\.\d+$/.test(key) ? key : criterion);
        }
      };
      visit(copy);
      if (copy.pagePath) {
        const address = new URL(copy.pagePath);
        if (!["http:", "https:"].includes(address.protocol))
          throw this.failure("UNSAFE_EVIDENCE");
        address.username = "";
        address.password = "";
        address.search = "";
        address.hash = "";
        copy.pagePath = address.href;
      }
      if (copy.privacy?.mode === "alternative-text-included" || removed)
        copy.privacy = {
          ...copy.privacy,
          mode: "content-free",
          alternativeTextIncluded: false,
          legacyAlternativeTextRemoved: true,
        };
      return copy;
    },
    async retainedSnapshots() {
      // Migrate staging copies atomically before exposing them to export/archive.
      // Original disk reports and already-written archives are never rewritten.
      for (let attempt = 0; attempt < 4; attempt++) {
        const previous = (await this.read("evidence-snapshots")).entries || {};
        const normalized = {};
        let changed = false;
        for (const [oldId, entry] of Object.entries(previous)) {
          const identity = await this.snapshotIdentity(
            entry.report,
            entry.filename,
          );
          const differs =
            JSON.stringify(entry.report) !== JSON.stringify(identity.snapshot);
          if (!differs && identity.id !== oldId)
            throw this.failure("HISTORY_CONFLICT");
          const next = differs
            ? {
                ...entry,
                id: identity.id,
                report: identity.snapshot,
                bytes:
                  identity.bytes +
                  new TextEncoder().encode(JSON.stringify(entry.events || []))
                    .byteLength,
                sourceSnapshotIds: [
                  ...new Set([...(entry.sourceSnapshotIds || []), oldId]),
                ],
              }
            : entry;
          const existing = normalized[next.id];
          normalized[next.id] = existing
            ? {
                ...existing,
                sourceSnapshotIds: [
                  ...new Set([
                    ...(existing.sourceSnapshotIds || []),
                    ...(next.sourceSnapshotIds || []),
                  ]),
                ],
              }
            : next;
          changed ||= differs || Boolean(existing);
        }
        if (!changed) return previous;
        let committed = false;
        await this.mutate("evidence-snapshots", (current) => {
          if (
            JSON.stringify(current?.entries || {}) !== JSON.stringify(previous)
          )
            return current;
          committed = true;
          return { entries: normalized };
        });
        if (committed) return normalized;
      }
      throw this.failure("HISTORY_CONFLICT");
    },
    mergeSnapshotEvents(...groups) {
      const events = new Map();
      for (const event of groups.flat()) {
        const key =
          {
            "scan-evidence-preserved": `${event.eventType}:${event.scanId}`,
            "sampling-plan-evidence-preserved": `${event.eventType}:${event.scanId}:${event.planId}`,
            "media-scope-evidence-preserved": `${event.eventType}:${event.scanId}:${event.occurredAt}:${event.status}`,
            "control-discovery-evidence-preserved": `${event.eventType}:${event.scanId}:${event.runId}`,
            "tooltip-interaction-evidence-preserved": `${event.eventType}:${event.scanId}:${event.runId}`,
            "finding-verification-evidence-preserved": `${event.eventType}:${event.scanId}:${event.verificationId}`,
            "element-review-evidence-preserved": `${event.eventType}:${event.scanId}:${event.reviewId}`,
            "manual-review-evidence-preserved": `${event.eventType}:${event.scanId}:${event.checkId}:${event.occurredAt}:${event.status}`,
            "keyboard-review-evidence-preserved": `${event.eventType}:${event.scanId}:${event.occurredAt}:${event.status}`,
          }[event.eventType] || event.eventId;
        events.set(key, event);
      }
      return [...events.values()].sort((first, second) =>
        first.eventId.localeCompare(second.eventId),
      );
    },
    snapshotEvents(entry) {
      const report = entry.report;
      const timestamp = (value) =>
        Number.isFinite(Date.parse(value))
          ? new Date(value).toISOString()
          : null;
      const base = {
        schemaVersion: "1.0",
        snapshotId: entry.id,
        filename: entry.filename,
        scanId:
          report.scanId ||
          `legacy:${entry.filename}:${report.scannedAt || "unknown"}`,
        recordedAt: entry.recordedAt,
        attribution: report.attribution || null,
      };
      const outcomes = Object.fromEntries(
        ["violations", "incomplete", "passes", "inapplicable"].map((bucket) => [
          bucket,
          (report.results?.[bucket] || []).reduce(
            (total, rule) => total + (rule.nodes?.length || 0),
            0,
          ),
        ]),
      );
      const events = [
        {
          ...base,
          eventId: `${entry.id}:snapshot`,
          eventType: "scan-evidence-preserved",
          occurredAt: timestamp(report.scannedAt),
          outcomes,
        },
      ];
      for (const plan of report.supplementalChecks?.samplingPlans || [])
        events.push({
          ...base,
          eventId: entry.id + ":sampling:" + plan.id,
          eventType: "sampling-plan-evidence-preserved",
          occurredAt: timestamp(plan.approvedAt),
          planId: plan.id,
          familyId: plan.familyId,
          source: plan.source,
          scope: plan.scope,
          observedPopulation: plan.members.length,
          selectedSamples: plan.members.filter((member) => member.selected)
            .length,
          attribution: plan.attribution,
        });
      const mediaScope = report.supplementalChecks?.applicabilityScope;
      if (mediaScope)
        events.push({
          ...base,
          eventId: entry.id + ":media-scope",
          eventType: "media-scope-evidence-preserved",
          occurredAt: timestamp(mediaScope.checkedAt),
          source: mediaScope.source,
          status: mediaScope.status,
          attribution: mediaScope.attribution,
        });
      for (const check of report.supplementalChecks?.checks || [])
        if (check.id === "listener-interaction")
          events.push({
            ...base,
            eventId: `${entry.id}:control-discovery:${check.runId}`,
            eventType: "control-discovery-evidence-preserved",
            occurredAt: timestamp(check.finishedAt),
            runId: check.runId,
            startedAt: check.recordedAt,
            status: check.status,
            reason: check.reason,
            inspectedElements: check.inspectedElements,
            candidates: check.observations.length,
            truncated: check.truncated,
            delegatedListeners: check.delegatedListeners,
            framesPresent: check.framesPresent,
            completeEnumeration: false,
            attribution: check.attribution,
          });
      for (const check of report.supplementalChecks?.checks || [])
        if (check.id === "tooltip-interaction")
          events.push({
            ...base,
            eventId: entry.id + ":tooltip-interaction:" + check.runId,
            eventType: "tooltip-interaction-evidence-preserved",
            occurredAt: timestamp(check.finishedAt),
            runId: check.runId,
            startedAt: check.recordedAt,
            status: check.status,
            reason: check.reason,
            target: check.target,
            popupTarget: check.popupTarget,
            ...(check.selectionSource
              ? { selectionSource: check.selectionSource }
              : {}),
            observations: check.observations.length,
            windowMs: check.windowMs,
            completeEnumeration: false,
            attribution: check.attribution,
          });
      for (const verification of report.findingVerifications || [])
        events.push({
          ...base,
          eventId: `${entry.id}:verification:${verification.verificationId}`,
          eventType: "finding-verification-evidence-preserved",
          occurredAt: timestamp(verification.checkedAt),
          ...verification,
        });
      for (const [checkId, review] of Object.entries(
        report.manualChecks || {},
      )) {
        for (const element of review.elementReviews || [])
          events.push({
            ...base,
            eventId: `${entry.id}:element-review:${element.reviewId}`,
            eventType: "element-review-evidence-preserved",
            occurredAt: timestamp(element.checkedAt),
            checkId,
            reviewId: element.reviewId,
            scanId: element.scanId,
            target: element.target,
            status: element.status,
            attribution: element.attribution,
            ...(element.notApplicableReason
              ? { notApplicableReason: element.notApplicableReason }
              : {}),
          });
        if (
          !/^(?:[1-4]\.\d{1,2}\.\d{1,2}|keyboard|focus|dialogs|zoom|reader|content|scope-(?:pages|processes|support|interference|set))$/.test(
            checkId,
          ) ||
          !["pass", "fail", "not-applicable", "not-tested"].includes(
            review?.status,
          ) ||
          !timestamp(review.checkedAt)
        )
          continue;
        events.push({
          ...base,
          eventId: `${entry.id}:review:${checkId}`,
          eventType: "manual-review-evidence-preserved",
          occurredAt: timestamp(review.checkedAt),
          checkId,
          status: review.status,
          attribution: review.attribution || null,
          ...(review.applicabilityDecision
            ? { applicabilityDecision: review.applicabilityDecision }
            : {}),
        });
      }
      const review = report.keyboardTest?.assessment;
      if (
        ["pass", "fail", "not-reviewed"].includes(review?.status) &&
        timestamp(review.checkedAt)
      )
        events.push({
          ...base,
          eventId: `${entry.id}:keyboard-review`,
          eventType: "keyboard-review-evidence-preserved",
          occurredAt: timestamp(review.checkedAt),
          status: review.status,
          attribution: review.attribution || null,
        });
      return this.mergeSnapshotEvents(entry.events || [], events);
    },
    async preservedEvidence() {
      const snapshots = Object.values(await this.retainedSnapshots());
      return {
        schemaVersion: "1.0",
        reportType: "preserved-evidence",
        generatedAt: new Date().toISOString(),
        snapshots,
        events: snapshots.flatMap((entry) => this.snapshotEvents(entry)),
      };
    },
    async snapshotIdentity(report, filename) {
      if (
        !/^access-lens-[a-f0-9]{64}\.json$/.test(filename || "") ||
        !["2.0", "2.1"].includes(report?.schemaVersion) ||
        !["content-free", "alternative-text-included"].includes(
          report?.privacy?.mode,
        )
      )
        throw this.failure("INVALID_REPORT");
      const canonical = (value) =>
        Array.isArray(value)
          ? value.map(canonical)
          : value && typeof value === "object"
            ? Object.fromEntries(
                Object.keys(value)
                  .sort()
                  .map((key) => [key, canonical(value[key])]),
              )
            : value;
      const snapshot = this.normalizeEvidence(report);
      const serialized = JSON.stringify(
        canonical({ filename, report: snapshot }),
      );
      const digest = await crypto.subtle.digest(
        "SHA-256",
        new TextEncoder().encode(serialized),
      );
      const id = [...new Uint8Array(digest)]
        .map((byte) => byte.toString(16).padStart(2, "0"))
        .join("");
      const bytes = new TextEncoder().encode(serialized).byteLength;
      return { snapshot, serialized, id, bytes };
    },
    snapshotArchiveName(entry, id) {
      const scanId = entry.report?.scanId;
      return /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(
        scanId || "",
      )
        ? `scan-${scanId.toLowerCase()}.json`
        : `snapshot-${id}.json`;
    },
    snapshotHistoryName(filename) {
      return filename.replace(/\.json$/, ".jsonl");
    },
    // Parses one preserved-snapshot wrapper and verifies its hash and events.
    async verifiedSnapshotEntry(raw) {
      if (raw?.schemaVersion !== "1.0" || raw.reportType !== "preserved-snapshot")
        throw this.failure("HISTORY_CONFLICT");
      const identity = await this.snapshotIdentity(raw.report, raw.filename);
      const entry = {
        id: raw.id,
        filename: raw.filename,
        report: identity.snapshot,
        recordedAt: raw.recordedAt,
        ...(raw.events ? { events: raw.events } : {}),
      };
      if (
        identity.id !== raw.id ||
        (raw.events &&
          JSON.stringify(raw.events) !==
            JSON.stringify(this.snapshotEvents(entry)))
      )
        throw this.failure("HISTORY_CONFLICT");
      return entry;
    },
    // Returns the verified line holding snapshot `id`, if the history has one.
    async historyLine(text, id, filename) {
      const prefix = `{"schemaVersion":"1.0","reportType":"preserved-snapshot","id":"${id}"`;
      const line = text.split("\n").find((value) => value.startsWith(prefix));
      if (!line) return null;
      let raw;
      try {
        raw = JSON.parse(line);
      } catch {
        throw this.failure("HISTORY_CONFLICT");
      }
      if (raw.filename !== filename) throw this.failure("HISTORY_CONFLICT");
      return this.verifiedSnapshotEntry(raw);
    },
    async retainSnapshot(report, filename) {
      const { snapshot, id, bytes } = await this.snapshotIdentity(
        report,
        filename,
      );
      const staged = Object.values(await this.retainedSnapshots());
      const settings = await this.read();
      // Every distinct save is its own snapshot, so each becomes its own line
      // in the page's history file. Identical re-saves reuse the same ID.
      // Drain verified staging before a new snapshot would exceed capacity.
      if (
        settings.directory &&
        !staged.some((entry) => entry.id === id) &&
        (staged.length >= 100 ||
          staged.reduce((sum, entry) => sum + entry.bytes, bytes) >
            20 * 1024 * 1024)
      ) {
        await this.archiveSnapshots();
      }
      await this.mutate("evidence-snapshots", (previous) => {
        const entries = previous?.entries || {};
        if (entries[id]) return { entries };
        if (
          Object.keys(entries).length >= 100 ||
          Object.values(entries).reduce((sum, entry) => sum + entry.bytes, bytes) >
            20 * 1024 * 1024
        )
          throw this.failure("HISTORY_FULL");
        entries[id] = {
          id,
          filename,
          report: snapshot,
          bytes,
          recordedAt: new Date().toISOString(),
        };
        return { entries };
      });
      // Leave headroom for concurrent scans and large review changes. Failed
      // archival keeps the local copy; the hard capacity check remains in force.
      const retained = Object.values(await this.retainedSnapshots());
      if (
        settings.directory &&
        (retained.length >= 80 ||
          retained.reduce((sum, entry) => sum + entry.bytes, 0) >=
            16 * 1024 * 1024)
      ) {
        try {
          const result = await this.archiveSnapshots();
          await this.write(
            { ...result, ok: true, at: new Date().toISOString() },
            "archive-status",
          );
        } catch (error) {
          await this.write(
            {
              ok: false,
              code: this.saveError(error).code,
              at: new Date().toISOString(),
            },
            "archive-status",
          );
        }
      }
      return id;
    },
    async archiveSnapshots({ filename } = {}) {
      // Web Locks serialize Settings tabs in this extension origin. They do not
      // lock another developer's browser or applications editing these files.
      // A filename limits archival to that report's staged snapshots so an
      // unrelated conflicting entry cannot block a just-saved scan.
      return navigator.locks.request(
        "access-lens-evidence-archive",
        async () => {
          const settings = await this.read();
          if (!settings.directory) throw this.failure("NO_FOLDER");
          if (
            (await settings.directory.queryPermission({
              mode: "readwrite",
            })) !== "granted"
          )
            throw this.failure("FOLDER_PERMISSION");
          // Oldest first, so each history file reads in save order.
          const entries = Object.entries(await this.retainedSnapshots())
            .filter(([, entry]) => !filename || entry.filename === filename)
            .sort(
              ([, first], [, second]) =>
                Date.parse(first.recordedAt) - Date.parse(second.recordedAt),
            );
          if (entries.length) await this.ensureFolderReadme(settings.directory);
          const directory = await settings.directory.getDirectoryHandle(
            "access-lens-history",
            { create: true },
          );
          let archived = 0;
          for (const [id, entry] of entries) {
            const identity = await this.snapshotIdentity(
              entry.report,
              entry.filename,
            );
            if (identity.id !== id || entry.id !== id)
              throw this.failure("HISTORY_CONFLICT");
            const payload = {
              schemaVersion: "1.0",
              reportType: "preserved-snapshot",
              id,
              filename: entry.filename,
              recordedAt: entry.recordedAt,
              report: entry.report,
              events: this.snapshotEvents(entry),
              ...(entry.sourceSnapshotIds
                ? { sourceSnapshotIds: entry.sourceSnapshotIds }
                : {}),
            };
            // Each page has one history file with one snapshot per line. Saves
            // append; existing lines are never changed or removed.
            const name = this.snapshotHistoryName(entry.filename);
            let file;
            try {
              file = await directory.getFileHandle(name);
            } catch (error) {
              if (error.name !== "NotFoundError") throw error;
              file = await directory.getFileHandle(name, { create: true });
            }
            const read = async () => (await file.getFile()).text();
            const before = await read();
            if (!(await this.historyLine(before, id, entry.filename))) {
              const stream = await file.createWritable();
              try {
                await stream.write(
                  `${before}${before && !before.endsWith("\n") ? "\n" : ""}${JSON.stringify(payload)}\n`,
                );
                await stream.close();
              } catch (error) {
                await stream.abort().catch(() => {});
                throw error;
              }
            }
            const after = await read();
            if (
              !after.startsWith(before) ||
              !(await this.historyLine(after, id, entry.filename))
            )
              throw this.failure("HISTORY_CONFLICT");
            // Release only the local staging copy after read-back verification.
            // The immutable folder file is retained; this is not evidence cleanup.
            await this.mutate("evidence-snapshots", (previous) => {
              const entries = previous?.entries || {};
              if (JSON.stringify(entries[id]) === JSON.stringify(entry))
                delete entries[id];
              return { entries };
            });
            archived++;
          }
          return {
            archived,
            remaining: Object.keys(await this.retainedSnapshots()).length,
          };
        },
      );
    },
    async deletePending(filename) {
      await this.mutate("pending-saves", (queue) => {
        const entries = queue?.entries || {};
        if (filename) delete entries[filename];
        else return { entries: {} };
        return { entries };
      });
    },
    async enqueue(report, filename, metadata, resolutionGuard) {
      if (
        !["content-free", "alternative-text-included"].includes(
          report?.privacy?.mode,
        ) ||
        !["2.0", "2.1"].includes(report.schemaVersion)
      )
        throw this.failure("INVALID_REPORT");
      if (!/^access-lens-[a-f0-9]{64}\.json$/.test(filename || ""))
        throw this.failure("INVALID_FILENAME");
      report = this.normalizeEvidence(report);
      await this.retainSnapshot(report, filename);
      const { staleDays } = await this.read();
      const entry = {
        token: crypto.randomUUID(),
        report,
        metadata,
        at: new Date().toISOString(),
        bytes: JSON.stringify({ report, metadata }).length * 2,
      };
      if (resolutionGuard) entry.resolutionGuard = resolutionGuard;
      await this.mutate("pending-saves", (queue) => {
        const entries = queue?.entries || {},
          existing = entries[filename];
        if (resolutionGuard && existing)
          this.assertReviewResolution(
            entry.report,
            existing.report,
            resolutionGuard,
          );
        if (
          existing &&
          Date.parse(existing.report.scannedAt) > Date.parse(report.scannedAt)
        )
          return { entries };
        if (existing) {
          entry.report = this.normalizeEvidence(
            this.mergeSameScanEvidence(
              entry.report,
              this.normalizeEvidence(existing.report),
              staleDays,
            ),
          );
          entry.bytes =
            JSON.stringify({ report: entry.report, metadata }).length * 2;
        }
        if (
          !entry.resolutionGuard &&
          existing?.resolutionGuard &&
          existing.report.scanId === entry.report.scanId &&
          JSON.stringify(
            this.reviewDecision(
              accessLensConflictSubject(
                entry.report,
                existing.resolutionGuard.conflict,
              ),
            ),
          ) === JSON.stringify(existing.resolutionGuard.confirmation)
        )
          entry.resolutionGuard = existing.resolutionGuard;
        entry.bytes =
          JSON.stringify({
            report: entry.report,
            metadata: entry.metadata,
            ...(entry.resolutionGuard
              ? { resolutionGuard: entry.resolutionGuard }
              : {}),
          }).length * 2;
        const bytes = Object.entries(entries).reduce(
          (sum, [key, value]) => sum + (key === filename ? 0 : value.bytes),
          entry.bytes,
        );
        if (
          (!existing && Object.keys(entries).length >= 100) ||
          bytes > 20 * 1024 * 1024
        )
          throw this.failure("QUEUE_FULL");
        entries[filename] = entry;
        return { entries };
      });
    },
    async flushOne(filename) {
      const previous = locks.get(filename) || Promise.resolve();
      const operation = previous
        .catch(() => {})
        .then(async () => {
          const entry = (await this.pending())[filename];
          if (!entry) return { saved: true };
          const policy = accessLensFeatures.policy(
            await this.read(),
            entry.report.pagePath,
          );
          if (policy.excluded)
            return {
              queued: true,
              error:
                "This queued page is now excluded. Delete its queued report or remove the exclusion before retrying.",
              code: "EXCLUDED",
            };
          try {
            const lastSaved = await this.read("saved-at:" + filename);
            if (Date.parse(lastSaved) > Date.parse(entry.report.scannedAt)) {
              const hasNewDecisions =
                Object.values(entry.report.manualChecks || {}).some(
                  (check) =>
                    Date.parse(check.checkedAt) >= Date.parse(lastSaved) ||
                    check.elementReviews?.some(
                      (review) =>
                        Date.parse(review.checkedAt) >= Date.parse(lastSaved),
                    ),
                ) ||
                entry.report.findingVerifications?.some(
                  (record) =>
                    Date.parse(record.checkedAt) >= Date.parse(lastSaved),
                ) ||
                Date.parse(entry.report.keyboardTest?.assessment?.checkedAt) >=
                  Date.parse(lastSaved);
              if (hasNewDecisions)
                return {
                  ...this.saveError(this.failure("NEWER_REPORT")),
                  queued: true,
                };
              await this.mutate("pending-saves", (queue) => {
                const entries = queue?.entries || {};
                if (entries[filename]?.token === entry.token)
                  delete entries[filename];
                return { entries };
              });
              return { saved: true, superseded: true };
            }
            const previousReview = JSON.stringify([
              entry.report.manualChecks,
              entry.report.keyboardTest,
              entry.report.findingVerifications,
            ]);
            const result = await this.save(
              entry.report,
              false,
              filename,
              entry.resolutionGuard,
            );
            if (!result.saved) throw this.failure("NO_FOLDER");
            const mergedReview =
              previousReview !==
              JSON.stringify([
                entry.report.manualChecks,
                entry.report.keyboardTest,
                entry.report.findingVerifications,
              ]);
            if (entry.metadata?.site) {
              if (
                globalThis.accessLensWorkflow?.coverage &&
                entry.report.results
              ) {
                Object.assign(
                  entry.metadata,
                  await accessLensFeatures.scanMetadata(
                    entry.report,
                    policy.staleDays,
                  ),
                  {
                    manualFailures:
                      Object.values(entry.report.manualChecks || {}).filter(
                        (check) =>
                          check.status === "fail" ||
                          check.elementReviews?.some(
                            (review) =>
                              review.scanId === entry.report.scanId &&
                              review.status === "fail",
                          ),
                      ).length +
                      (entry.report.keyboardTest?.assessment?.status === "fail"
                        ? 1
                        : 0),
                  },
                );
              }
              await this.sitemap(entry.metadata.site, {
                ...entry.metadata,
                status: "saved",
              });
              await this.saveSitemap(entry.metadata.site);
            }
            await this.write(entry.report.scannedAt, "saved-at:" + filename);
            await this.mutate("pending-saves", (queue) => {
              const entries = queue?.entries || {};
              if (entries[filename]?.token === entry.token)
                delete entries[filename];
              return { entries };
            });
            // save() staged the final merged report, so archive it now. The
            // report save already succeeded; an archive failure keeps the
            // staged copy and is reported instead of re-queuing the report.
            let archive;
            try {
              archive = {
                ok: true,
                ...(await this.archiveSnapshots({ filename })),
                at: new Date().toISOString(),
              };
            } catch (error) {
              archive = {
                ok: false,
                ...this.saveError(error),
                at: new Date().toISOString(),
              };
            }
            await this.write(
              archive.ok
                ? archive
                : { ok: false, code: archive.code, at: archive.at },
              "archive-status",
            );
            const tooltipChecks = (
              entry.report.supplementalChecks?.checks || []
            ).filter((check) => check.id === "tooltip-interaction");
            return {
              saved: true,
              ...(archive.ok ? {} : { archive }),
              ...(mergedReview || tooltipChecks.length
                ? {
                    review: {
                      checklist: entry.report.manualChecks || {},
                      keyboardTest: entry.report.keyboardTest,
                      ...(tooltipChecks.length ? { tooltipChecks } : {}),
                      ...(entry.report.findingVerifications
                        ? {
                            findingVerifications:
                              entry.report.findingVerifications,
                          }
                        : {}),
                    },
                  }
                : {}),
            };
          } catch (error) {
            return { ...this.saveError(error), queued: true };
          }
        });
      locks.set(filename, operation);
      try {
        return await operation;
      } finally {
        if (locks.get(filename) === operation) locks.delete(filename);
      }
    },
    async saveRecoverable(
      report,
      automatic,
      filename,
      metadata,
      forceQueue = false,
      reviewOnly = false,
      resolutionGuard,
    ) {
      const settings = await this.read();
      try {
        this.validateEvidenceFields(report);
        if (globalThis.accessLensWorkflow?.coverage)
          report.wcagCoverage = accessLensWorkflow.coverage(
            report,
            settings.staleDays,
          );
        report = this.normalizeEvidence(report);
        // Complete preservation before authorizing a download or skipping disk
        // auto-save. A canceled/overwritten browser download cannot erase it.
        await this.retainSnapshot(report, filename);
        if (
          (automatic && !settings.autoSave) ||
          (reviewOnly && !settings.directory)
        )
          return { skipped: true };
        if (!settings.directory && !automatic && !forceQueue)
          return { download: true };
        await this.enqueue(report, filename, metadata, resolutionGuard);
        return await this.flushOne(filename);
      } catch (error) {
        return { ...this.saveError(error), queued: false };
      }
    },
    async flushQueue(explicit = false) {
      if (!explicit && (await this.read()).paused) return { paused: true };
      let saved = 0;
      for (const filename of Object.keys(await this.pending()))
        if ((await this.flushOne(filename)).saved) saved++;
      const remaining = Object.keys(await this.pending()).length;
      if (saved)
        await this.write(
          {
            ok: remaining === 0,
            code: remaining ? "PENDING_SAVES" : undefined,
            at: new Date().toISOString(),
          },
          "auto-status",
        );
      return { saved, remaining };
    },
  });
})();
