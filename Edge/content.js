(function () {
  if (window.__cleanPrimeInjected) return;
  window.__cleanPrimeInjected = true;

  // Keep in sync with Edge/defaults.js (content scripts cannot importScripts).
  const DEFAULT_MANIFEST_URL =
    'https://raw.githubusercontent.com/Maestro232/CleanPrime/main/Data/manifest.json';

  let manifestUrl = null;
  let currentFilters = [];
  let lastAsin = null;
  let lastSkipKey = null;
  let lastSkipAt = 0;

  chrome.storage.local.get(['manifestUrl', 'cleanPrimeActive'], (result) => {
    const stored = (result.manifestUrl || '').trim();
    if (stored) {
      manifestUrl = stored;
    } else {
      manifestUrl = DEFAULT_MANIFEST_URL;
      chrome.storage.local.set({ manifestUrl: DEFAULT_MANIFEST_URL });
    }
    if (result.cleanPrimeActive && Array.isArray(result.cleanPrimeActive.filters)) {
      currentFilters = result.cleanPrimeActive.filters;
    }
    start();
  });

  chrome.storage.onChanged.addListener((changes) => {
    if (changes.manifestUrl) {
      manifestUrl = (changes.manifestUrl.newValue || '').trim() || DEFAULT_MANIFEST_URL;
      currentFilters = [];
      lastAsin = null;
      applyFilters();
    }
    if (changes.cleanPrimeActive) {
      const active = changes.cleanPrimeActive.newValue;
      currentFilters = active && Array.isArray(active.filters) ? active.filters : [];
    }
  });

  function showNotice(msg) {
    try {
      if (window !== window.top) return; // avoid stacked toasts from iframes
    } catch (e) {
      // cross-origin top access can throw; still show
    }
    const existing = document.getElementById('__cleanPrimeNotice');
    if (existing) existing.remove();
    const div = document.createElement('div');
    div.id = '__cleanPrimeNotice';
    div.textContent = msg;
    div.style.cssText = 'position:fixed;top:20px;left:50%;transform:translateX(-50%);background:rgba(0,0,0,0.85);color:#fff;padding:12px 24px;border-radius:8px;z-index:2147483647;font-size:16px;font-family:system-ui,sans-serif;pointer-events:none;max-width:90vw;';
    (document.body || document.documentElement).appendChild(div);
    setTimeout(() => div.remove(), 5000);
  }

  function showPicker(variants, onSelect) {
    const existing = document.getElementById('__cleanPrimePicker');
    if (existing) existing.remove();

    const container = document.createElement('div');
    container.id = '__cleanPrimePicker';
    container.style.cssText = 'position:fixed;top:80px;left:50%;transform:translateX(-50%);background:#1a1a1a;color:#fff;padding:16px;border-radius:10px;z-index:2147483647;font-family:system-ui,sans-serif;min-width:280px;box-shadow:0 8px 24px rgba(0,0,0,0.4);';

    const title = document.createElement('div');
    title.textContent = 'Choose filter';
    title.style.cssText = 'font-weight:600;margin-bottom:12px;';
    container.appendChild(title);

    variants.forEach((v, i) => {
      const btn = document.createElement('button');
      const label = v.name || v.description || ('Variant ' + (i + 1));
      btn.textContent = v.severity ? `${label} (${v.severity})` : label;
      btn.style.cssText = 'display:block;width:100%;margin:6px 0;padding:10px;background:#333;color:#fff;border:none;border-radius:6px;cursor:pointer;text-align:left;';
      btn.onclick = () => {
        container.remove();
        onSelect(v);
      };
      container.appendChild(btn);
    });

    (document.body || document.documentElement).appendChild(container);
  }

  function resolveFileUrl(entry) {
    if (entry.url && /^https?:\/\//i.test(entry.url)) return entry.url;
    const filePath = entry.file;
    if (!manifestUrl || !filePath) return null;
    if (/^https?:\/\//i.test(filePath)) return filePath;
    try {
      return new URL(filePath, manifestUrl).href;
    } catch (e) {
      const base = manifestUrl.replace(/\/[^/]*$/, '/');
      return base + String(filePath).replace(/^\//, '');
    }
  }

  async function loadManifest() {
    if (!manifestUrl) return [];
    try {
      const res = await fetch(manifestUrl, { cache: 'no-store' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json();
      if (Array.isArray(data)) return data;
      if (data && Array.isArray(data.filters)) return data.filters;
      throw new Error('manifest missing filters array');
    } catch (e) {
      console.warn('CleanPrime: manifest load failed', manifestUrl, e);
      showNotice('Manifest failed: ' + (e && e.message ? e.message : e));
      return [];
    }
  }

  function extractAsin() {
    const href = location.href;
    const candidates = [
      href.match(/\/detail\/([A-Z0-9]{10})(?:[/?]|$)/i),
      href.match(/\/gp\/video\/detail\/([A-Z0-9]{10})(?:[/?]|$)/i),
      href.match(/[?&]asin=([A-Z0-9]{10})(?:&|$)/i)
    ];
    for (const m of candidates) {
      if (m) return m[1].toUpperCase();
    }

    const og = document.querySelector('meta[property="og:url"]');
    if (og && og.content) {
      const m = og.content.match(/\/detail\/([A-Z0-9]{10})/i);
      if (m) return m[1].toUpperCase();
    }

    const asinEl = document.querySelector('[data-asin]');
    if (asinEl) {
      const raw = asinEl.getAttribute('data-asin') || '';
      const m = raw.match(/^([A-Z0-9]{10})$/i);
      if (m) return m[1].toUpperCase();
    }

    return null;
  }

  function setActiveFilters(filters, meta) {
    currentFilters = Array.isArray(filters) ? filters : [];
    chrome.storage.local.set({
      cleanPrimeActive: {
        asin: meta && meta.asin ? meta.asin : lastAsin,
        title: meta && meta.title ? meta.title : null,
        name: meta && meta.name ? meta.name : null,
        filters: currentFilters,
        updatedAt: Date.now()
      }
    });
  }

  async function applyFilters() {
    const asin = extractAsin();
    if (!asin) return;
    if (asin === lastAsin && currentFilters.length) return;
    lastAsin = asin;

    const manifest = await loadManifest();
    if (manifest.length === 0) return;

    const entry = manifest.find(e => (e.asin || '').toUpperCase() === asin);
    if (!entry) {
      showNotice('No filter for ASIN ' + asin);
      setActiveFilters([], { asin });
      return;
    }

    await loadTitleFile(entry);
  }

  async function loadTitleFile(entry) {
    const fileUrl = resolveFileUrl(entry);
    if (!fileUrl) {
      showNotice('Missing filter file/url for ' + (entry.asin || 'title'));
      setActiveFilters([], { asin: entry.asin });
      return;
    }

    showNotice('Loading: ' + (entry.title || entry.asin));
    try {
      const res = await fetch(fileUrl, { cache: 'no-store' });
      if (!res.ok) throw new Error('HTTP ' + res.status + ' @ ' + fileUrl);
      const data = await res.json();
      const variants = Array.isArray(data.variants) ? data.variants : [];

      if (variants.length === 0 && Array.isArray(data.filters)) {
        setActiveFilters(data.filters, {
          asin: entry.asin,
          title: entry.title,
          name: data.description || entry.title
        });
        showNotice('Active: ' + (data.description || entry.title || 'filter') +
          ' (' + currentFilters.length + ' rules)');
        return;
      }

      if (variants.length === 0) {
        showNotice('No variants in ' + fileUrl);
        setActiveFilters([], { asin: entry.asin });
        return;
      }

      if (variants.length === 1) {
        activateVariant(variants[0], entry);
      } else {
        showPicker(variants, (v) => activateVariant(v, entry));
      }
    } catch (e) {
      console.warn('CleanPrime: filter load failed', fileUrl, e);
      showNotice('Filter failed: ' + (e && e.message ? e.message : e));
      setActiveFilters([], { asin: entry.asin });
    }
  }

  function activateVariant(variant, entry) {
    setActiveFilters(variant.filters, {
      asin: entry && entry.asin,
      title: entry && entry.title,
      name: variant.name || variant.description
    });
    const first = currentFilters[0];
    const windowHint = first
      ? ` @ ${formatTime(first.start)}–${formatTime(first.end)}`
      : '';
    showNotice('Active: ' + (variant.name || variant.description || 'filter') +
      ' (' + currentFilters.length + ' rules' + windowHint + ')');
  }

  function formatTime(sec) {
    const s = Math.max(0, Math.floor(Number(sec) || 0));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return m + ':' + String(r).padStart(2, '0');
  }

  function pickMainVideo() {
    const videos = Array.from(document.querySelectorAll('video'));
    if (!videos.length) return null;

    // Prefer a playing video with real duration; otherwise largest painted box.
    let best = null;
    let bestScore = -1;
    for (const v of videos) {
      const rect = v.getBoundingClientRect();
      const area = Math.max(0, rect.width) * Math.max(0, rect.height);
      const dur = Number.isFinite(v.duration) && v.duration > 0 ? v.duration : 0;
      const playing = !v.paused && !v.ended && v.readyState >= 2 ? 1 : 0;
      const score = playing * 1e12 + dur * 1e3 + area;
      if (score > bestScore) {
        bestScore = score;
        best = v;
      }
    }
    return best;
  }

  function seekVideo(video, target) {
    const t = Math.max(0, Number(target) || 0);
    try {
      video.currentTime = t;
    } catch (e) {
      console.warn('CleanPrime: seek failed', e);
    }
    // Prime’s player often fights the first seek; reinforce a few times.
    const reinforce = [50, 150, 350, 700];
    reinforce.forEach((ms) => {
      setTimeout(() => {
        try {
          if (Math.abs(video.currentTime - t) > 0.75) {
            video.currentTime = t;
          }
        } catch (e) {}
      }, ms);
    });
  }

  function applyToVideo(video) {
    if (!video || !currentFilters.length) return;

    const t = video.currentTime;
    if (!Number.isFinite(t)) return;

    let inMute = false;
    let inBlur = false;

    for (let i = 0; i < currentFilters.length; i++) {
      const f = currentFilters[i];
      const start = Number(f.start);
      const end = Number(f.end);
      if (!Number.isFinite(start) || !Number.isFinite(end)) continue;

      if (t >= start && t < end) {
        if (f.action === 'skip') {
          const key = i + ':' + start + ':' + end;
          const now = Date.now();
          // Avoid seek spam while still retrying if the player snaps back.
          if (key !== lastSkipKey || now - lastSkipAt > 2000) {
            lastSkipKey = key;
            lastSkipAt = now;
            console.log('CleanPrime: skip', { from: t, to: end, label: f.label });
            showNotice('Skipping to ' + formatTime(end) +
              (f.label ? ' — ' + f.label : ''));
          }
          seekVideo(video, end + 0.05);
          return;
        }
        if (f.action === 'mute') inMute = true;
        if (f.action === 'blur') inBlur = true;
      }
    }

    if (inMute) {
      if (!video.__cleanPrimeMuteLatched) {
        video.__cleanPrimePrevMuted = video.muted;
        video.__cleanPrimeMuteLatched = true;
      }
      video.muted = true;
    } else if (video.__cleanPrimeMuteLatched) {
      video.muted = !!video.__cleanPrimePrevMuted;
      video.__cleanPrimeMuteLatched = false;
    }

    video.style.filter = inBlur ? 'blur(18px)' : '';
  }

  function tick() {
    const video = pickMainVideo();
    if (!video) return;
    if (!video.__cleanPrimeHooked) {
      video.__cleanPrimeHooked = true;
      video.addEventListener('timeupdate', () => applyToVideo(video));
      video.addEventListener('seeking', () => applyToVideo(video));
      video.addEventListener('play', () => applyToVideo(video));
      console.log('CleanPrime: hooked video', {
        duration: video.duration,
        src: (video.currentSrc || '').slice(0, 120)
      });
    }
    applyToVideo(video);
  }

  function start() {
    applyFilters();
    tick();
    // timeupdate alone is too sparse / unreliable on Prime; poll hard.
    setInterval(tick, 200);

    let lastUrl = location.href;
    setInterval(() => {
      if (location.href !== lastUrl) {
        lastUrl = location.href;
        lastAsin = null;
        applyFilters();
      }
    }, 1000);
  }
})();
