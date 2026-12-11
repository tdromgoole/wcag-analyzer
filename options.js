(() => {
  const $ = selector => document.querySelector(selector);
  const tabs = [...document.querySelectorAll('[role="tab"]')];
  function selectTab(tab, focus = false) {
    for (const item of tabs) {
      const active = item === tab;
      item.setAttribute('aria-selected', String(active)); item.tabIndex = active ? 0 : -1;
      document.getElementById(item.getAttribute('aria-controls')).hidden = !active;
    }
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    if (focus) tab.focus();
  }
  for (const [index, tab] of tabs.entries()) {
    tab.onclick = () => selectTab(tab);
    tab.onkeydown = event => {
      let next;
      if (event.key === 'ArrowRight') next = (index + 1) % tabs.length;
      if (event.key === 'ArrowLeft') next = (index - 1 + tabs.length) % tabs.length;
      if (event.key === 'Home') next = 0;
      if (event.key === 'End') next = tabs.length - 1;
      if (next === undefined) return;
      event.preventDefault(); selectTab(tabs[next], true);
    };
  }
  let settings;
  async function showAuditor() {
    const attribution = await accessLensSettings.auditor();
    $('#auditorFirstName').value = attribution?.firstName || '';
    $('#auditorLastName').value = attribution?.lastName || '';
    $('#auditorStatus').textContent = attribution ? `Self-declared auditor saved. Identifier: ${attribution.auditorId}. Not authenticated.` : 'No auditor name saved. Future scans and reviews record unknown attribution.';
  }
  $('#saveAuditor').onclick = async () => {
    try { await accessLensSettings.saveAuditor($('#auditorFirstName').value, $('#auditorLastName').value); await showAuditor(); }
    catch { $('#auditorStatus').textContent = 'Could not save auditor. Enter both names (up to 100 characters each), or leave both blank. The previous profile was retained.'; }
  };
  $('#clearAuditor').onclick = async () => {
    try { await accessLensSettings.saveAuditor('', ''); await showAuditor(); }
    catch { $('#auditorStatus').textContent = 'Could not clear auditor settings. The previous profile was retained.'; }
  };
  showAuditor().catch(() => { $('#auditorStatus').textContent = 'Auditor settings could not be read. Reload Settings and retry.'; });
  (async () => {
    const snapshots = Object.values(await accessLensSettings.retainedSnapshots());
    const status = await accessLensSettings.read('archive-status');
    $('#evidenceStatus').textContent = `${snapshots.length} snapshot(s) locally staged. ` +
      (status?.ok === false ? 'Automatic archival needs attention. Local evidence was retained. Restore folder access and retry archiving. ' : '') +
      'With a save folder selected, each successful folder save appends a verified line to the page history file, and remaining staging is archived before capacity is reached.';
  })().catch(() => {});
  $('#archiveEvidence').onclick = async () => {
    const button = $('#archiveEvidence'); button.disabled = true;
    try {
      const result = await accessLensSettings.archiveSnapshots();
      $('#evidenceStatus').textContent = `${result.archived} snapshot(s) archived and verified. ${result.remaining} remain locally staged. Archived files were retained in the selected folder.`;
    } catch (error) { $('#evidenceStatus').textContent = accessLensSettings.saveError(error).error; }
    finally { button.disabled = false; }
  };
  $('#exportEvidence').onclick = async () => {
    try {
      const bundle = await accessLensSettings.preservedEvidence();
      const snapshots = bundle.snapshots;
      if (!snapshots.length) { $('#evidenceStatus').textContent = 'No preserved snapshots are available.'; return; }
      const url = URL.createObjectURL(new Blob([JSON.stringify(bundle)], { type: 'application/json' }));
      const link = document.createElement('a'); link.href = url; link.download = 'access-lens-preserved-evidence.json';
      document.body.append(link); link.click(); link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      $('#evidenceStatus').textContent = `Download requested for ${snapshots.length} preserved snapshot(s). Local evidence was retained. Confirm the download before relying on it.`;
    } catch { $('#evidenceStatus').textContent = 'Could not export preserved evidence. Existing snapshots were retained.'; }
  };
  $('#exportCompactEvidence').onclick = async () => {
    const button = $('#exportCompactEvidence'); button.disabled = true;
    try {
      const bundle = await accessLensSettings.compactEvidence();
      if (!bundle.snapshots.length) { $('#evidenceStatus').textContent = 'No preserved snapshots are available.'; return; }
      const url = URL.createObjectURL(new Blob([JSON.stringify(bundle)],{type:'application/json'}));
      const link = document.createElement('a'); link.href=url; link.download=`access-lens-bundle-${bundle.bundleId}.json`;
      document.body.append(link); link.click(); link.remove(); setTimeout(()=>URL.revokeObjectURL(url),1000);
      $('#evidenceStatus').textContent = `Compact bundle download requested for ${bundle.snapshots.length} snapshots and ${bundle.payloads.length} technical payloads. ${Math.round(new TextEncoder().encode(JSON.stringify(bundle)).byteLength/1024).toLocaleString()} KiB; ${bundle.values?.length||0} repeated values stored once. Local evidence was retained; confirm the download before relying on it.`;
    } catch(error) { $('#evidenceStatus').textContent = accessLensSettings.saveError(error).error; }
    finally { button.disabled=false; }
  };
  $('#archiveCompactEvidence').onclick = async () => {
    const button=$('#archiveCompactEvidence'); button.disabled=true;
    try {
      const result=await accessLensSettings.archiveCompactEvidence();
      $('#evidenceStatus').textContent=`${result.archived} snapshot(s) archived in a verified self-contained compact bundle. ${result.remaining} remain locally staged. Existing archives were retained.`;
    } catch(error) { $('#evidenceStatus').textContent=accessLensSettings.saveError(error).error; }
    finally { button.disabled=false; }
  };
  let bundleInspectionToken = 0;
  $('#inspectBundleFile').onchange = async () => {
    const token = ++bundleInspectionToken, file = $('#inspectBundleFile').files[0];
    const output = $('#bundleInspectionResults'); output.replaceChildren();
    if (!file) { $('#bundleInspectionStatus').textContent = ''; return; }
    $('#bundleInspectionStatus').textContent = 'Checking bundle integrity…';
    try {
      if (file.size > 25*1024*1024) throw accessLensSettings.failure('BUNDLE_TOO_LARGE');
      const summary = await accessLensSettings.inspectCompactBundle(JSON.parse(await file.text()));
      if (token !== bundleInspectionToken) return;
      $('#bundleInspectionStatus').textContent = `Validated ${summary.snapshots} historical snapshot(s), ${summary.technicalPayloads} technical payload(s), ${summary.pageStates} page/state file(s), and ${summary.events} preserved event(s). ${Math.round(summary.storedBytes/1024).toLocaleString()} KiB stored; ${summary.dictionaryValues} repeated values shared. Read-only inspection; current verification is unchanged.`;
      const id = document.createElement('p'); id.textContent = `Bundle ${summary.bundleId}`; output.append(id);
      const list = document.createElement('ul');
      for (const row of summary.rows) {
        const item = document.createElement('li'); item.textContent = `${row.pagePath || row.filename} · scanned ${row.scannedAt || 'unknown'} · ${row.findings} violation occurrence(s) · ${row.manualDecisions} recorded checklist item(s) · snapshot ${row.snapshotId}`; list.append(item);
      }
      output.append(list);
    } catch {
      if (token === bundleInspectionToken) $('#bundleInspectionStatus').textContent = 'This file could not be validated as a supported compact bundle. Check its format, integrity and 25 MiB limit. No evidence was restored or changed.';
    }
  };
  async function keyboardPermission() {
    const allowed = await globalThis.chrome?.permissions?.contains({ permissions: ['debugger'] });
    const enabled = (await accessLensSettings.read()).keyboardTestingEnabled;
    $('#keyboardPermissionStatus').textContent = !allowed ? 'Install or reload the current extension build and accept its debugger permission to use keyboard testing.' : enabled ? 'Keyboard testing is enabled. Start a run from View > Keyboard test in the inspector.' : 'Keyboard testing is disabled.';
  }
  $('#enableKeyboard').onclick = async () => {
    try {
      if (!await chrome.permissions.contains({ permissions: ['debugger'] })) throw new Error();
      settings = { ...(await accessLensSettings.read()), keyboardTestingEnabled: true };
      await accessLensSettings.write(settings);
      await keyboardPermission();
    } catch { $('#keyboardPermissionStatus').textContent = 'Keyboard testing could not be enabled. Install or reload the current build and accept its debugger permission.'; }
  };
  $('#disableKeyboard').onclick = async () => {
    try {
      settings = { ...(await accessLensSettings.read()), keyboardTestingEnabled: false };
      await accessLensSettings.write(settings);
      if (globalThis.chrome?.runtime?.sendMessage) await chrome.runtime.sendMessage({ type: 'access-lens-keyboard-disable' });
      await keyboardPermission();
    }
    catch { $('#keyboardPermissionStatus').textContent = 'Could not change keyboard permission.'; }
  };
  $('#deleteKeyboard').onclick = async () => {
    try {
      await accessLensSettings.write({}, 'keyboard-last-run');
      $('#keyboardPermissionStatus').textContent = 'Last transcript deleted. Existing exported files and an active run are unchanged.';
    } catch { $('#keyboardPermissionStatus').textContent = 'Could not delete the transcript.'; }
  };
  keyboardPermission().catch(() => {});
  function render() {
    $('#folder').textContent = settings.directory ? `Selected folder: ${settings.directory.name}` : 'Browser default download location';
    $('#autoSave').checked = Boolean(settings.autoSave);
    $('#autoSave').disabled = !settings.directory;
    $('#rememberHistory').checked = Boolean(settings.rememberHistory);
    $('#restore').disabled = !settings.directory;
    $('#enableBrowsing').disabled = !settings.directory || !globalThis.chrome?.scripting;
    $('#paused').checked = Boolean(settings.paused);
    $('#queryKeys').value = (settings.queryKeys || []).join(', ');
    $('#hashRoutes').checked = Boolean(settings.hashRoutes);
    $('#exclusions').value = (settings.exclusions || []).join('\n');
    $('#staleDays').value = settings.staleDays || 7;
    if (!settings.directory) $('#permission').textContent = '';
    else settings.directory.queryPermission({ mode: 'readwrite' }).then(permission => {
      $('#permission').textContent = permission === 'granted' ? 'Folder write access is granted.' : 'Folder write access needs to be restored before saving.';
    }).catch(() => { $('#permission').textContent = 'Could not check folder access. Choose the folder again.'; });
  }
  async function queueList() {
    if (!accessLensSettings.pending) return;
    const entries = Object.entries(await accessLensSettings.pending());
    $('#queueStatus').textContent = `${entries.length} queued report(s).`;
    $('#queueList').replaceChildren();
    for (const [filename, entry] of entries) {
      const li = document.createElement('li'); li.textContent = `${entry.report.pagePath} · ${new Date(entry.at).toLocaleString()} `;
      const button = document.createElement('button'); button.textContent = 'Delete queued report';
      button.onclick = async () => { await accessLensSettings.deletePending(filename); await queueList(); };
      li.append(button); $('#queueList').append(li);
    }
  }
  async function retryQueue() {
    if (globalThis.chrome?.runtime?.sendMessage) await chrome.runtime.sendMessage({ type: 'access-lens-queue-retry' });
    await queueList();
  }
  $('#retryQueue').onclick = () => retryQueue().catch(() => { $('#queueStatus').textContent = 'Could not retry queued reports. Restore folder access and retry.'; });
  $('#deleteQueue').onclick = async () => { await accessLensSettings.deletePending(); await queueList(); };
  $('#savePolicy').onclick = async () => {
    try {
      const queryKeys = $('#queryKeys').value.split(',').map(value => value.trim()).filter(Boolean);
      const exclusions = $('#exclusions').value.split('\n').map(value => value.trim()).filter(Boolean);
      if (queryKeys.length > 20 || queryKeys.some(key => !/^[\w.-]{1,64}$/.test(key))) throw new Error('Use up to 20 query parameter names containing letters, numbers, underscores, dots, or hyphens.');
      if (exclusions.length > 100 || exclusions.some(path => !path.startsWith('/') || /[?#]/.test(path) || path.slice(0, -1).includes('*'))) throw new Error('Use up to 100 paths beginning with /, with an optional * only at the end.');
      await update({ ...settings, paused: $('#paused').checked, queryKeys, hashRoutes: $('#hashRoutes').checked, exclusions, staleDays: Math.max(1, Math.min(365, Number($('#staleDays').value) || 7)) });
      if (globalThis.chrome?.runtime?.sendMessage) await chrome.runtime.sendMessage({ type: 'access-lens-policy-changed' });
      if (globalThis.chrome?.scripting) await accessLensAutoMode.retry();
    } catch (error) { $('#status').textContent = error.message; }
  };
  async function browsingSites() {
    if (!globalThis.chrome?.scripting) return;
    let restoreError;
    try { await accessLensAutoMode.restore(); } catch (error) { restoreError = error.message; }
    const list = $('#browsingSites'); list.replaceChildren();
    for (const script of await accessLensAutoMode.list()) {
      const li = document.createElement('li'); li.append(document.createTextNode(script.matches.join(', ') + ' '));
      const stop = document.createElement('button'); stop.textContent = 'Disable';
      stop.onclick = async () => {
        try { await accessLensAutoMode.stop(script); await browsingSites(); $('#browsingStatus').textContent = 'Browsing scans disabled for this site.'; }
        catch { $('#browsingStatus').textContent = 'Could not disable this site. Try again.'; }
      };
      li.append(stop); list.append(li);
    }
    const latest = await accessLensSettings.read('auto-status');
    if (latest.at) $('#browsingStatus').textContent = `Last browsing scan ${new Date(latest.at).toLocaleString()}: ${latest.ok ? 'JSON saved.' : accessLensSettings.saveError({ code: latest.code, name: latest.code }).error}`;
    if (restoreError) $('#browsingStatus').textContent = `Could not restore browsing scans. ${restoreError}`;
  }
  $('#enableBrowsing').onclick = async () => {
    try {
      const pattern = accessLensAutoMode.pattern($('#autoSite').value);
      // Request site permission directly from this user gesture, before any awaits.
      const granted = await chrome.permissions.request({ origins: [pattern] });
      if (!granted) { $('#browsingStatus').textContent = 'Site access was not granted. Browsing scans remain off.'; return; }
      await accessLensAutoMode.start(pattern);
      await browsingSites();
      $('#browsingStatus').textContent = 'Browsing scans enabled. Browse this site normally; the panel will stay closed.';
    } catch (error) { $('#browsingStatus').textContent = error.message || 'Could not enable browsing scans.'; }
  };
  async function update(next) {
    await accessLensSettings.write(next);
    settings = next;
    render();
    $('#status').textContent = 'Settings saved.';
  }
  $('#choose').onclick = async () => {
    try {
      const directory = await showDirectoryPicker({ mode: 'readwrite', id: 'access-lens-reports' });
      await accessLensSettings.ensureFolderReadme(directory);
      await update({ ...settings, directory });
      if (globalThis.chrome?.scripting) await accessLensAutoMode.retry();
      await retryQueue();
    } catch (error) {
      if (error.name !== 'AbortError') $('#status').textContent = `Could not select folder: ${error.message}`;
    }
  };
  $('#restore').onclick = async () => {
    try {
      // Called directly from the click while the browser's user activation is available.
      const permission = await settings.directory.requestPermission({ mode: 'readwrite' });
      if (permission === 'granted') await accessLensSettings.ensureFolderReadme(settings.directory);
      if (permission === 'granted' && globalThis.chrome?.scripting) await accessLensAutoMode.retry();
      if (permission === 'granted') await retryQueue();
      render();
      $('#status').textContent = permission === 'granted'
        ? 'Folder access restored. Return to the page and click Retry save. Keep Settings open if access expires when this tab closes.'
        : 'Folder access was not granted. Choose another folder or use browser downloads.';
    } catch { $('#status').textContent = 'Could not restore access. Choose the folder again.'; }
  };
  $('#reset').onclick = () => update({ ...settings, directory: undefined, autoSave: false }).catch(error => { $('#status').textContent = error.message; });
  $('#rememberHistory').onchange = async () => {
    try {
      const enabled = $('#rememberHistory').checked;
      if (!enabled) await accessLensSettings.clearHistory();
      await update({ ...settings, rememberHistory: enabled });
    } catch (error) { render(); $('#status').textContent = error.message; }
  };
  $('#clearHistory').onclick = async () => {
    try { await accessLensSettings.clearHistory(); $('#status').textContent = 'Saved comparison history and checklists cleared. Reopen inspectors to clear their in-memory history.'; }
    catch { $('#status').textContent = 'Could not clear history. Try again.'; }
  };
  $('#autoSave').onchange = async () => {
    try { await update({ ...settings, autoSave: $('#autoSave').checked }); }
    catch (error) { render(); $('#status').textContent = error.message; }
  };
  accessLensSettings.read().then(async value => { settings = value; render(); await browsingSites(); await queueList(); }).catch(error => {
    $('#status').textContent = `Could not load settings: ${error.message}`;
    $('#choose').disabled = $('#reset').disabled = true;
  });
})();
