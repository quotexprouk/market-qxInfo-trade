import {
  CONTENT_SCRIPT_ID,
  DEFAULT_CONFIG,
  STORAGE_KEYS,
  validateLeaderboardPath,
  validateRelayUrl,
  validateSourceUrl,
} from './config.js';

const DEFAULT_RUNTIME = {
  isRunning: false,
  autoSync: true,
  lastSyncAtMs: null,
  lastSyncResult: 'idle',
  lastHash: '',
  traderCount: 0,
  top20Count: 0,
  overflowCount: 0,
  cappedCount: 0,
  relayOnline: false,
  secretConfigured: false,
  destinationStatus: 'unknown',
  destinationPersistence: 'unknown',
  lastError: null,
};

async function getSettings() {
  const data = await chrome.storage.local.get(STORAGE_KEYS.settings);
  const stored = data?.[STORAGE_KEYS.settings] || {};
  return {
    sourceBaseUrl: stored.sourceBaseUrl || DEFAULT_CONFIG.sourceBaseUrl,
    leaderboardPath: stored.leaderboardPath || DEFAULT_CONFIG.leaderboardPath,
    relayBaseUrl: stored.relayBaseUrl || DEFAULT_CONFIG.relayBaseUrl,
    sourceLabel: stored.sourceLabel || DEFAULT_CONFIG.sourceLabel,
  };
}

async function getRuntime() {
  const data = await chrome.storage.local.get(STORAGE_KEYS.runtime);
  return {
    ...DEFAULT_RUNTIME,
    ...(data?.[STORAGE_KEYS.runtime] || {}),
  };
}

async function setRuntimePatch(patch) {
  const current = await getRuntime();
  const next = { ...current, ...patch };
  await chrome.storage.local.set({ [STORAGE_KEYS.runtime]: next });
  return next;
}

async function sha256Hex(input) {
  const buf = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', buf);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function hasOriginPermission(originPattern) {
  try {
    return await chrome.permissions.contains({ origins: [originPattern] });
  } catch {
    return false;
  }
}

async function unregisterCollectorScript() {
  try {
    const existing = await chrome.scripting.getRegisteredContentScripts({
      ids: [CONTENT_SCRIPT_ID],
    });
    if (existing.length > 0) {
      await chrome.scripting.unregisterContentScripts({ ids: [CONTENT_SCRIPT_ID] });
    }
  } catch {
    // Ignore if none registered
  }
}

async function registerCollectorScript(sourceBaseUrl) {
  const check = validateSourceUrl(sourceBaseUrl);
  if (!check.ok) return check;

  const granted = await hasOriginPermission(check.originPattern);
  if (!granted) {
    return {
      ok: false,
      error: `Host permission missing for ${check.origin}. Open Settings and approve access.`,
    };
  }

  await unregisterCollectorScript();
  await chrome.scripting.registerContentScripts([
    {
      id: CONTENT_SCRIPT_ID,
      matches: [check.originPattern],
      js: ['content.js'],
      runAt: 'document_idle',
      persistAcrossSessions: true,
    },
  ]);

  return { ok: true, origin: check.origin, originPattern: check.originPattern };
}

async function broadcastStateToMatchingTabs(settings, runtime) {
  const check = validateSourceUrl(settings.sourceBaseUrl);
  if (!check.ok) return;
  const granted = await hasOriginPermission(check.originPattern);
  if (!granted) return;

  try {
    const tabs = await chrome.tabs.query({ url: [check.originPattern] });
    for (const tab of tabs) {
      if (!tab.id) continue;
      chrome.tabs.sendMessage(
        tab.id,
        {
          type: 'SET_COLLECTOR_STATE',
          state: {
            isRunning: runtime.isRunning,
            autoSync: runtime.autoSync,
            leaderboardPath: settings.leaderboardPath,
          },
        },
        () => {
          void chrome.runtime.lastError;
        }
      );
    }
  } catch {
    // Ignore tab query errors
  }
}

async function checkRelayAndDestinationStatus() {
  const settings = await getSettings();
  const relayCheck = validateRelayUrl(settings.relayBaseUrl);
  if (!relayCheck.ok) {
    return setRuntimePatch({
      relayOnline: false,
      secretConfigured: false,
      destinationStatus: 'offline',
      lastError: relayCheck.error,
    });
  }

  try {
    const healthRes = await fetch(`${relayCheck.value}/health`, { cache: 'no-store' });
    if (!healthRes.ok) {
      return setRuntimePatch({
        relayOnline: false,
        secretConfigured: false,
        destinationStatus: 'offline',
        lastError: `Local relay HTTP ${healthRes.status}.`,
      });
    }
    const health = await healthRes.json();

    let destinationStatus = 'unknown';
    let destinationPersistence = 'unknown';
    try {
      const statusRes = await fetch(`${relayCheck.value}/status`, { cache: 'no-store' });
      if (statusRes.ok) {
        const statusJson = await statusRes.json();
        destinationStatus = statusJson.status || 'unknown';
        destinationPersistence = statusJson.persistence || 'unknown';
      } else {
        destinationStatus = 'offline';
      }
    } catch {
      destinationStatus = 'offline';
    }

    return setRuntimePatch({
      relayOnline: true,
      secretConfigured: Boolean(health.secretConfigured),
      destinationStatus,
      destinationPersistence,
    });
  } catch {
    return setRuntimePatch({
      relayOnline: false,
      secretConfigured: false,
      destinationStatus: 'offline',
      lastError: `Local relay not reachable at ${relayCheck.value}. Start it with npm start.`,
    });
  }
}

async function forwardSnapshotToRelay(payload) {
  const settings = await getSettings();
  const runtime = await getRuntime();
  const relayCheck = validateRelayUrl(settings.relayBaseUrl);
  if (!relayCheck.ok) {
    return setRuntimePatch({ lastError: relayCheck.error, lastSyncResult: 'error' });
  }

  const entries = Array.isArray(payload?.entries) ? payload.entries : [];
  if (entries.length === 0) {
    return setRuntimePatch({ lastError: 'No valid entries collected.', lastSyncResult: 'error' });
  }

  const canonicalHash = await sha256Hex(
    JSON.stringify({
      source: settings.sourceLabel,
      entries: entries.map((e) => [e.rank, e.name, e.country, e.profit]),
    })
  );

  // Prevent self-sync feedback loops when source and destination show identical data.
  if (!payload.force && canonicalHash === runtime.lastHash) {
    return setRuntimePatch({
      traderCount: entries.length,
      top20Count: payload.top20Count ?? Math.min(20, entries.length),
      overflowCount: payload.overflowCount ?? Math.max(0, entries.length - 20),
      cappedCount: payload.cappedCount ?? 0,
      lastSyncResult: 'unchanged',
      lastError: null,
    });
  }

  const cycleId = new Date(payload.sourceUpdatedAtMs || Date.now()).toISOString().slice(0, 10);
  try {
    const res = await fetch(`${relayCheck.value}/relay/sync`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        source: settings.sourceLabel,
        cycleId,
        sourceUpdatedAtMs: payload.sourceUpdatedAtMs || Date.now(),
        entries,
      }),
    });
    const json = await res.json().catch(() => null);
    if (!res.ok || !json?.ok) {
      return setRuntimePatch({
        lastSyncResult: 'error',
        lastError: json?.error || `Relay sync failed (HTTP ${res.status}).`,
        traderCount: entries.length,
        top20Count: payload.top20Count ?? 0,
        overflowCount: payload.overflowCount ?? 0,
        cappedCount: payload.cappedCount ?? 0,
      });
    }

    return setRuntimePatch({
      lastHash: canonicalHash,
      lastSyncAtMs: json.receivedAtMs || Date.now(),
      lastSyncResult: json.deduplicated ? 'deduplicated' : 'synced',
      traderCount: entries.length,
      top20Count: payload.top20Count ?? 0,
      overflowCount: payload.overflowCount ?? 0,
      cappedCount: payload.cappedCount ?? 0,
      lastError: null,
    });
  } catch {
    return setRuntimePatch({
      relayOnline: false,
      lastSyncResult: 'error',
      lastError: `Local relay offline at ${relayCheck.value}.`,
    });
  }
}

async function triggerActiveTabCollect() {
  const settings = await getSettings();
  const sourceCheck = validateSourceUrl(settings.sourceBaseUrl);
  if (!sourceCheck.ok) {
    return { ok: false, error: sourceCheck.error };
  }

  const granted = await hasOriginPermission(sourceCheck.originPattern);
  if (!granted) {
    const error = `Permission required for ${sourceCheck.origin}. Click Save & Enable Source in Settings.`;
    await setRuntimePatch({ lastError: error, lastSyncResult: 'error' });
    return { ok: false, error };
  }

  const tabs = await chrome.tabs.query({ url: [sourceCheck.originPattern] });
  const targetTab = tabs.find((t) => t.active) || tabs[0];
  if (!targetTab?.id) {
    const error = `Open ${sourceCheck.origin} in a Chrome tab and log in first.`;
    await setRuntimePatch({ lastError: error, lastSyncResult: 'error' });
    return { ok: false, error };
  }

  try {
    await chrome.scripting.executeScript({
      target: { tabId: targetTab.id },
      files: ['content.js'],
    });
  } catch (err) {
    const error = 'Cannot inject collector into this tab. Make sure you are on the configured source site.';
    await setRuntimePatch({ lastError: error, lastSyncResult: 'error' });
    return { ok: false, error, detail: String(err) };
  }

  return new Promise((resolve) => {
    chrome.tabs.sendMessage(
      targetTab.id,
      { type: 'COLLECT_NOW', leaderboardPath: settings.leaderboardPath },
      (response) => {
        if (chrome.runtime.lastError) {
          const error = 'Collector did not respond. Refresh the source tab and try again.';
          void setRuntimePatch({ lastError: error, lastSyncResult: 'error' });
          resolve({ ok: false, error });
          return;
        }
        resolve(response || { ok: false, error: 'Empty collector response.' });
      }
    );
  });
}

chrome.runtime.onInstalled.addListener(async () => {
  const settings = await getSettings();
  const check = validateSourceUrl(settings.sourceBaseUrl);
  if (check.ok && (await hasOriginPermission(check.originPattern))) {
    await registerCollectorScript(settings.sourceBaseUrl);
  }
  await checkRelayAndDestinationStatus();
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (!message || typeof message !== 'object') return false;

  (async () => {
    if (message.type === 'GET_POPUP_STATE') {
      const settings = await getSettings();
      const sourceCheck = validateSourceUrl(settings.sourceBaseUrl);
      const sourcePermitted = sourceCheck.ok
        ? await hasOriginPermission(sourceCheck.originPattern)
        : false;
      const runtime = await checkRelayAndDestinationStatus();
      sendResponse({ ok: true, settings, runtime, sourcePermitted });
      return;
    }

    if (message.type === 'SAVE_SETTINGS') {
      const prevSettings = await getSettings();
      const sourceCheck = validateSourceUrl(message.settings?.sourceBaseUrl);
      if (!sourceCheck.ok) {
        sendResponse({ ok: false, error: sourceCheck.error });
        return;
      }
      const pathCheck = validateLeaderboardPath(message.settings?.leaderboardPath);
      if (!pathCheck.ok) {
        sendResponse({ ok: false, error: pathCheck.error });
        return;
      }
      const relayCheck = validateRelayUrl(message.settings?.relayBaseUrl);
      if (!relayCheck.ok) {
        sendResponse({ ok: false, error: relayCheck.error });
        return;
      }

      const prevSourceCheck = validateSourceUrl(prevSettings.sourceBaseUrl);
      const nextSettings = {
        sourceBaseUrl: sourceCheck.value,
        leaderboardPath: pathCheck.value,
        relayBaseUrl: relayCheck.value,
        sourceLabel: prevSettings.sourceLabel || DEFAULT_CONFIG.sourceLabel,
      };

      await chrome.storage.local.set({ [STORAGE_KEYS.settings]: nextSettings });

      // Remove previous optional origin permission if domain changed.
      if (
        prevSourceCheck.ok &&
        prevSourceCheck.originPattern !== sourceCheck.originPattern
      ) {
        await unregisterCollectorScript();
        try {
          await chrome.permissions.remove({ origins: [prevSourceCheck.originPattern] });
        } catch {
          // Safe to ignore if origin cannot be removed
        }
      }

      const regResult = await registerCollectorScript(nextSettings.sourceBaseUrl);
      const runtime = await setRuntimePatch({
        lastHash: '',
        lastError: regResult.ok ? null : regResult.error,
      });
      await broadcastStateToMatchingTabs(nextSettings, runtime);
      const refreshedRuntime = await checkRelayAndDestinationStatus();
      sendResponse({
        ok: true,
        settings: nextSettings,
        runtime: refreshedRuntime,
        sourcePermitted: regResult.ok,
        warning: regResult.ok ? null : regResult.error,
      });
      return;
    }

    if (message.type === 'START_SYNC') {
      const settings = await getSettings();
      const reg = await registerCollectorScript(settings.sourceBaseUrl);
      if (!reg.ok) {
        const runtime = await setRuntimePatch({ isRunning: false, lastError: reg.error });
        sendResponse({ ok: false, error: reg.error, runtime });
        return;
      }
      const runtime = await setRuntimePatch({ isRunning: true, lastError: null });
      await broadcastStateToMatchingTabs(settings, runtime);
      await triggerActiveTabCollect();
      sendResponse({ ok: true, runtime: await getRuntime() });
      return;
    }

    if (message.type === 'STOP_SYNC') {
      const settings = await getSettings();
      const runtime = await setRuntimePatch({ isRunning: false });
      await broadcastStateToMatchingTabs(settings, runtime);
      sendResponse({ ok: true, runtime });
      return;
    }

    if (message.type === 'SET_AUTO_SYNC') {
      const settings = await getSettings();
      const runtime = await setRuntimePatch({ autoSync: Boolean(message.autoSync) });
      await broadcastStateToMatchingTabs(settings, runtime);
      sendResponse({ ok: true, runtime });
      return;
    }

    if (message.type === 'SYNC_NOW') {
      const res = await triggerActiveTabCollect();
      sendResponse({ ...res, runtime: await getRuntime() });
      return;
    }

    if (message.type === 'LEADERBOARD_DATA_COLLECTED') {
      const runtime = await forwardSnapshotToRelay(message.payload);
      sendResponse({ ok: runtime.lastSyncResult !== 'error', runtime });
      return;
    }

    if (message.type === 'LEADERBOARD_COLLECTION_ERROR') {
      const runtime = await setRuntimePatch({
        lastSyncResult: 'error',
        lastError: message.error || 'Collection error.',
      });
      sendResponse({ ok: false, runtime });
      return;
    }

    sendResponse({ ok: false, error: 'Unknown message type.' });
  })();

  return true;
});
