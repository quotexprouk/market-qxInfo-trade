(() => {
  if (window.__qxLeaderboardCollectorLoaded) return;
  window.__qxLeaderboardCollectorLoaded = true;

  const CONTROL_CHARS_RE = /[\u0000-\u001F\u007F]/g;
  const MAX_ENTRIES = 100;
  const OBSERVER_DEBOUNCE_MS = 1200;

  let isRunning = false;
  let autoSync = true;
  let expectedPath = '/';
  let observer = null;
  let debounceTimer = null;
  let lastCollectedHash = '';

  function cleanText(value, maxLen = 80) {
    if (typeof value !== 'string') return '';
    return value.replace(CONTROL_CHARS_RE, '').trim().replace(/\s+/g, ' ').slice(0, maxLen);
  }

  function sanitizeAvatarUrl(value) {
    if (typeof value !== 'string') return undefined;
    const trimmed = value.replace(CONTROL_CHARS_RE, '').trim();
    if (!trimmed || trimmed.length > 300) return undefined;
    if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return trimmed;
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === 'https:') return parsed.toString().slice(0, 300);
    } catch {
      return undefined;
    }
    return undefined;
  }

  function parseProfitText(rawText) {
    const text = cleanText(rawText, 64);
    if (!text) return null;
    const isNegative = text.startsWith('-') || text.includes('-$') || text.includes('-€');
    const isCapped = text.endsWith('+');
    const numericPart = text.replace(/[^0-9.]/g, '');
    if (!numericPart) return null;
    const num = Number.parseFloat(numericPart);
    if (!Number.isFinite(num)) return null;
    return {
      profit: Number((isNegative ? -num : num).toFixed(2)),
      isCapped,
    };
  }

  function matchesConfiguredPath() {
    if (!expectedPath || expectedPath === '/') return true;
    return window.location.pathname.startsWith(expectedPath);
  }

  // Uses verified selectors from src/components/SlidePanels.tsx (lines 970-1153).
  function findLeaderboardRowsContainer() {
    const panels = document.querySelectorAll('.slide-panel-120fps');
    for (const panel of panels) {
      const closeBtn = panel.querySelector('button[aria-label="Close Leader Board"]');
      if (!closeBtn) continue;
      const scroller = panel.querySelector('div.overflow-y-auto.dark-scroll');
      if (scroller) return scroller;
    }
    return null;
  }

  function collectVisibleLeaderboard() {
    if (!matchesConfiguredPath()) {
      return {
        ok: false,
        reason: `Open configured leaderboard path (${expectedPath}) first.`,
        entries: [],
        top20Count: 0,
        overflowCount: 0,
        cappedCount: 0,
      };
    }

    const container = findLeaderboardRowsContainer();
    if (!container) {
      return {
        ok: false,
        reason: 'Visible Leaderboard panel not open on this page.',
        entries: [],
        top20Count: 0,
        overflowCount: 0,
        cappedCount: 0,
      };
    }

    const rows = container.querySelectorAll(':scope > div');
    const entries = [];
    const seenKeys = new Set();
    let cappedCount = 0;

    for (let i = 0; i < rows.length && entries.length < MAX_ENTRIES; i++) {
      const row = rows[i];

      // Rank: ranks 1-3 use img[alt="#1"|"#2"|"#3"], ranks 4+ use span.tabular-nums
      let rank = null;
      const medalImg = row.querySelector('img[alt^="#"]');
      if (medalImg) {
        const parsedRank = Number.parseInt(medalImg.getAttribute('alt').replace('#', ''), 10);
        if (Number.isFinite(parsedRank) && parsedRank >= 1) rank = parsedRank;
      }
      if (rank === null) {
        const firstCol = row.firstElementChild;
        const rankSpan = firstCol ? firstCol.querySelector('span.tabular-nums') : null;
        if (rankSpan) {
          const parsedRank = Number.parseInt(cleanText(rankSpan.textContent, 10), 10);
          if (Number.isFinite(parsedRank) && parsedRank >= 1) rank = parsedRank;
        }
      }
      if (rank === null) {
        rank = entries.length + 1;
      }

      // Country & Avatar: overlapping flag img + avatar img pair
      const imgs = row.querySelectorAll('img');
      let country = 'Global';
      let avatarUrl;
      let fallbackName = '';

      if (medalImg) {
        if (imgs[1]) country = cleanText(imgs[1].getAttribute('alt'), 64) || 'Global';
        if (imgs[2]) {
          fallbackName = cleanText(imgs[2].getAttribute('alt'), 80);
          avatarUrl = sanitizeAvatarUrl(imgs[2].getAttribute('src'));
        }
      } else {
        if (imgs[0]) country = cleanText(imgs[0].getAttribute('alt'), 64) || 'Global';
        if (imgs[1]) {
          fallbackName = cleanText(imgs[1].getAttribute('alt'), 80);
          avatarUrl = sanitizeAvatarUrl(imgs[1].getAttribute('src'));
        }
      }

      // Trader Name: span.truncate
      const nameSpan = row.querySelector('span.truncate');
      const name = cleanText(nameSpan ? nameSpan.textContent : fallbackName, 80);
      if (!name) continue;

      // Profit: trailing span.tabular-nums.font-bold
      const profitSpans = row.querySelectorAll('span.tabular-nums.font-bold');
      const profitSpan = profitSpans.length > 0 ? profitSpans[profitSpans.length - 1] : null;
      const parsedProfit = profitSpan ? parseProfitText(profitSpan.textContent) : null;
      if (!parsedProfit) continue;
      if (parsedProfit.isCapped) cappedCount += 1;

      const dedupeKey = `${name.toLowerCase()}|${country.toLowerCase()}`;
      if (seenKeys.has(dedupeKey)) continue;
      seenKeys.add(dedupeKey);

      entries.push({
        rank,
        name,
        country,
        profit: parsedProfit.profit,
        ...(avatarUrl ? { avatarUrl } : {}),
      });
    }

    if (entries.length === 0) {
      return {
        ok: false,
        reason: 'No readable leaderboard rows found.',
        entries: [],
        top20Count: 0,
        overflowCount: 0,
        cappedCount: 0,
      };
    }

    entries.sort((a, b) => {
      if (b.profit !== a.profit) return b.profit - a.profit;
      return a.rank - b.rank;
    });

    const normalized = entries.map((e, idx) => ({ ...e, rank: idx + 1 }));
    const top20Count = normalized.filter((e) => e.rank <= 20).length;
    const overflowCount = Math.max(0, normalized.length - top20Count);

    return {
      ok: true,
      entries: normalized,
      top20Count,
      overflowCount,
      cappedCount,
      sourceUpdatedAtMs: Date.now(),
    };
  }

  function simpleHash(entries) {
    return JSON.stringify(entries.map((e) => [e.rank, e.name, e.country, e.profit]));
  }

  function emitCollectedIfNeeded(force = false) {
    const result = collectVisibleLeaderboard();
    if (!result.ok) {
      if (force) {
        chrome.runtime.sendMessage({
          type: 'LEADERBOARD_COLLECTION_ERROR',
          error: result.reason,
        });
      }
      return result;
    }

    const hash = simpleHash(result.entries);
    if (!force && hash === lastCollectedHash) {
      return { ...result, skippedUnchanged: true };
    }
    lastCollectedHash = hash;

    chrome.runtime.sendMessage({
      type: 'LEADERBOARD_DATA_COLLECTED',
      payload: {
        sourceUpdatedAtMs: result.sourceUpdatedAtMs,
        entries: result.entries,
        top20Count: result.top20Count,
        overflowCount: result.overflowCount,
        cappedCount: result.cappedCount,
        force,
      },
    });
    return result;
  }

  function startObserver() {
    if (observer) return;
    observer = new MutationObserver(() => {
      if (!isRunning || !autoSync) return;
      if (debounceTimer !== null) {
        window.clearTimeout(debounceTimer);
      }
      debounceTimer = window.setTimeout(() => {
        debounceTimer = null;
        if (isRunning && autoSync) {
          emitCollectedIfNeeded(false);
        }
      }, OBSERVER_DEBOUNCE_MS);
    });
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true,
    });
  }

  function stopObserver() {
    if (debounceTimer !== null) {
      window.clearTimeout(debounceTimer);
      debounceTimer = null;
    }
    if (observer) {
      observer.disconnect();
      observer = null;
    }
  }

  function applyState(next) {
    if (typeof next.isRunning === 'boolean') isRunning = next.isRunning;
    if (typeof next.autoSync === 'boolean') autoSync = next.autoSync;
    if (typeof next.leaderboardPath === 'string' && next.leaderboardPath.trim()) {
      expectedPath = next.leaderboardPath.trim();
    }
    if (isRunning && autoSync) {
      startObserver();
    } else {
      stopObserver();
    }
  }

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (!message || typeof message !== 'object') return false;

    if (message.type === 'SET_COLLECTOR_STATE') {
      applyState(message.state || {});
      sendResponse({ ok: true, isRunning, autoSync });
      return true;
    }

    if (message.type === 'COLLECT_NOW') {
      if (typeof message.leaderboardPath === 'string' && message.leaderboardPath.trim()) {
        expectedPath = message.leaderboardPath.trim();
      }
      const res = emitCollectedIfNeeded(true);
      sendResponse(res);
      return true;
    }

    if (message.type === 'PING_COLLECTOR') {
      const hasPanel = Boolean(findLeaderboardRowsContainer());
      sendResponse({ ok: true, hasPanel, isRunning, autoSync });
      return true;
    }

    return false;
  });

  // Hydrate initial state from non-sensitive extension storage only (never reads page cookies/auth/localStorage).
  chrome.storage.local.get(['lb_sync_settings_v1', 'lb_sync_runtime_v1'], (data) => {
    const settings = data?.lb_sync_settings_v1 || {};
    const runtime = data?.lb_sync_runtime_v1 || {};
    applyState({
      isRunning: Boolean(runtime.isRunning),
      autoSync: runtime.autoSync !== false,
      leaderboardPath: settings.leaderboardPath || '/',
    });
  });
})();
