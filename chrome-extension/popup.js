import { validateLeaderboardPath, validateRelayUrl, validateSourceUrl } from './config.js';

const el = {
  statusDot: document.getElementById('statusDot'),
  relayStatus: document.getElementById('relayStatus'),
  destStatus: document.getElementById('destStatus'),
  sourceAccess: document.getElementById('sourceAccess'),
  traderCount: document.getElementById('traderCount'),
  lastSync: document.getElementById('lastSync'),
  startBtn: document.getElementById('startBtn'),
  stopBtn: document.getElementById('stopBtn'),
  syncNowBtn: document.getElementById('syncNowBtn'),
  autoSyncToggle: document.getElementById('autoSyncToggle'),
  messageBox: document.getElementById('messageBox'),
  settingsForm: document.getElementById('settingsForm'),
  sourceUrlInput: document.getElementById('sourceUrlInput'),
  leaderboardPathInput: document.getElementById('leaderboardPathInput'),
  relayUrlInput: document.getElementById('relayUrlInput'),
};

function showMessage(text, isInfo = false) {
  if (!text) {
    el.messageBox.classList.add('hidden');
    el.messageBox.textContent = '';
    return;
  }
  el.messageBox.textContent = text;
  el.messageBox.classList.toggle('info', isInfo);
  el.messageBox.classList.remove('hidden');
}

function formatTime(ms) {
  if (!ms) return 'Never';
  try {
    return new Date(ms).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  } catch {
    return 'Unknown';
  }
}

function renderState(runtime, settings, sourcePermitted) {
  if (settings) {
    el.sourceUrlInput.value = settings.sourceBaseUrl || '';
    el.leaderboardPathInput.value = settings.leaderboardPath || '/';
    el.relayUrlInput.value = settings.relayBaseUrl || '';
  }

  const relayLabel = runtime.relayOnline
    ? runtime.secretConfigured
      ? 'Online (Ready)'
      : 'Online (No Secret)'
    : 'Offline';
  el.relayStatus.textContent = relayLabel;

  const destMap = {
    fresh: 'Fresh',
    stale: 'Stale',
    empty: 'Empty',
    offline: 'Offline',
    unknown: 'Unknown',
  };
  el.destStatus.textContent = `${destMap[runtime.destinationStatus] || runtime.destinationStatus}${
    runtime.destinationPersistence === 'firestore' ? ' · DB' : ''
  }`;

  if (typeof sourcePermitted === 'boolean') {
    el.sourceAccess.textContent = sourcePermitted ? 'Granted' : 'Needs Approval';
  }

  const cappedNote = runtime.cappedCount > 0 ? ` (${runtime.cappedCount} capped+)` : '';
  el.traderCount.textContent = `${runtime.traderCount || 0} (T20:${runtime.top20Count || 0} / 21+:${runtime.overflowCount || 0})${cappedNote}`;
  el.lastSync.textContent = formatTime(runtime.lastSyncAtMs);

  el.autoSyncToggle.checked = runtime.autoSync !== false;
  el.startBtn.disabled = Boolean(runtime.isRunning);
  el.stopBtn.disabled = !runtime.isRunning;

  el.statusDot.className = 'dot';
  if (!runtime.relayOnline || runtime.destinationStatus === 'offline') {
    el.statusDot.classList.add('dot-offline');
  } else if (runtime.destinationStatus === 'fresh' && runtime.isRunning) {
    el.statusDot.classList.add('dot-fresh');
  } else {
    el.statusDot.classList.add('dot-stale');
  }

  if (runtime.lastError) {
    showMessage(runtime.lastError, false);
  } else if (runtime.lastSyncResult === 'synced') {
    showMessage('Leaderboard synced successfully.', true);
  } else if (runtime.lastSyncResult === 'deduplicated' || runtime.lastSyncResult === 'unchanged') {
    showMessage('Data unchanged (duplicate skipped).', true);
  } else {
    showMessage('');
  }
}

function sendMessage(msg) {
  return new Promise((resolve) => {
    chrome.runtime.sendMessage(msg, (response) => {
      resolve(response || { ok: false, error: 'Extension background unavailable.' });
    });
  });
}

async function refresh() {
  const res = await sendMessage({ type: 'GET_POPUP_STATE' });
  if (res.ok) {
    renderState(res.runtime, res.settings, res.sourcePermitted);
  }
}

el.startBtn.addEventListener('click', async () => {
  const res = await sendMessage({ type: 'START_SYNC' });
  if (!res.ok) showMessage(res.error || 'Could not start sync.', false);
  await refresh();
});

el.stopBtn.addEventListener('click', async () => {
  await sendMessage({ type: 'STOP_SYNC' });
  await refresh();
});

el.syncNowBtn.addEventListener('click', async () => {
  showMessage('Collecting visible rows...', true);
  const res = await sendMessage({ type: 'SYNC_NOW' });
  if (!res.ok && res.error) showMessage(res.error, false);
  await refresh();
});

el.autoSyncToggle.addEventListener('change', async () => {
  await sendMessage({ type: 'SET_AUTO_SYNC', autoSync: el.autoSyncToggle.checked });
  await refresh();
});

el.settingsForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const sourceCheck = validateSourceUrl(el.sourceUrlInput.value);
  if (!sourceCheck.ok) {
    showMessage(sourceCheck.error, false);
    return;
  }
  const pathCheck = validateLeaderboardPath(el.leaderboardPathInput.value);
  if (!pathCheck.ok) {
    showMessage(pathCheck.error, false);
    return;
  }
  const relayCheck = validateRelayUrl(el.relayUrlInput.value);
  if (!relayCheck.ok) {
    showMessage(relayCheck.error, false);
    return;
  }

  // Must run directly inside user submit gesture for Chrome MV3 optional_host_permissions.
  let granted = false;
  try {
    granted = await chrome.permissions.request({
      origins: [sourceCheck.originPattern],
    });
  } catch {
    granted = false;
  }
  if (!granted) {
    showMessage(`Permission denied for ${sourceCheck.origin}.`, false);
    return;
  }

  const res = await sendMessage({
    type: 'SAVE_SETTINGS',
    settings: {
      sourceBaseUrl: sourceCheck.value,
      leaderboardPath: pathCheck.value,
      relayBaseUrl: relayCheck.value,
    },
  });
  if (!res.ok) {
    showMessage(res.error || 'Failed to save settings.', false);
    return;
  }
  showMessage(`Saved! Source enabled for ${sourceCheck.origin}.`, true);
  await refresh();
});

void refresh();
