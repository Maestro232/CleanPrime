(function () {
  if (window.__cleanPrimeInjected) return;
  window.__cleanPrimeInjected = true;

  // Keep in sync with Edge/defaults.js (content scripts cannot importScripts).
  const DEFAULT_MANIFEST_URL =
    'https://raw.githubusercontent.com/Maestro232/CleanPrime/main/Data/manifest.json';

  let manifestUrl = null;
  let currentFilters = [];
  let lastAsin = null;

  chrome.storage.local.get(['manifestUrl'], (result) => {
    const stored = (result.manifestUrl || '').trim();
    if (stored) {
      manifestUrl = stored;
      start();
    } else {
      chrome.storage.local.set({ manifestUrl: DEFAULT_MANIFEST_URL }, () => {
        manifestUrl = DEFAULT_MANIFEST_URL;
        start();
      });
    }
  });

  chrome.storage.onChanged.addListener((changes) => {
    if (changes.manifestUrl) {
      manifestUrl = (changes.manifestUrl.newValue || '').trim() || DEFAULT_MANIFEST_URL;
      currentFilters = [];
      lastAsin = null;
      applyFilters();
    }
  });

  function showNotice(msg) {
    const existing = document.getElementById('__cleanPrimeNotice');
    if (existing) existing.remove();
    const div = document.createElement('div');
    div.id = '__cleanPrimeNotice';
    div.textContent = msg;
    div.style.cssText = 'position:fixed;top:20px;left:50%;transform:translateX(-50%);background:rgba(0,0,0,0.85);color:#fff;padding:12px 24px;border-radius:8px;z-index:2147483647;font-size:16px;font-family:system-ui,sans-serif;pointer-events:none;max-width:90vw;';
    document.body.appendChild(div);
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

    document.body.appendChild(container);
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
      href.match(/[?&]asin=([A-Z0-9]{10})(?:&|$)/i),
      href.match(/\/([A-Z0-9]{10})(?:\/|\?|$)/i)
    ];
    for (const m of candidates) {
      if (m) return m[1].toUpperCase();
    }

    const og = document.querySelector('meta[property="og:url"]');
    if (og && og.content) {
      const m = og.content.match(/\/detail\/([A-Z0-9]{10})/i) || og.content.match(/([A-Z0-9]{10})/);
      if (m) return m[1].toUpperCase();
    }

    // Detail page DOM sometimes exposes ASIN when the player URL does not.
    const asinEl = document.querySelector('[data-asin], [data-automation-id*="asin"]');
    if (asinEl) {
      const raw = asinEl.getAttribute('data-asin') || '';
      const m = raw.match(/([A-Z0-9]{10})/i);
      if (m) return m[1].toUpperCase();
    }

    return null;
  }

  async function applyFilters() {
    const asin = extractAsin();
    if (!asin) {
      showNotice('CleanPrime: no ASIN in page URL yet');
      return;
    }
    if (asin === lastAsin) return;
    lastAsin = asin;

    const manifest = await loadManifest();
    if (manifest.length === 0) return;

    const entry = manifest.find(e => (e.asin || '').toUpperCase() === asin);
    if (!entry) {
      showNotice('No filter for ASIN ' + asin);
      currentFilters = [];
      return;
    }

    await loadTitleFile(entry);
  }

  async function loadTitleFile(entry) {
    const fileUrl = resolveFileUrl(entry);
    if (!fileUrl) {
      showNotice('Missing filter file/url for ' + (entry.asin || 'title'));
      currentFilters = [];
      return;
    }

    showNotice('Loading: ' + (entry.title || entry.asin));
    try {
      const res = await fetch(fileUrl, { cache: 'no-store' });
      if (!res.ok) throw new Error('HTTP ' + res.status + ' @ ' + fileUrl);
      const data = await res.json();
      const variants = Array.isArray(data.variants) ? data.variants : [];

      if (variants.length === 0 && Array.isArray(data.filters)) {
        currentFilters = data.filters;
        showNotice('Active: ' + (data.description || entry.title || 'filter'));
        return;
      }

      if (variants.length === 0) {
        showNotice('No variants in ' + fileUrl);
        currentFilters = [];
        return;
      }

      if (variants.length === 1) {
        activateVariant(variants[0]);
      } else {
        showPicker(variants, activateVariant);
      }
    } catch (e) {
      console.warn('CleanPrime: filter load failed', fileUrl, e);
      showNotice('Filter failed: ' + (e && e.message ? e.message : e));
      currentFilters = [];
    }
  }

  function activateVariant(variant) {
    currentFilters = Array.isArray(variant.filters) ? variant.filters : [];
    showNotice('Active: ' + (variant.name || variant.description || 'filter'));
  }

  function monitorVideo() {
    const video = document.querySelector('video');
    if (!video || video.__cleanPrimeMonitored) return;
    video.__cleanPrimeMonitored = true;

    video.addEventListener('timeupdate', () => {
      const t = video.currentTime;
      let inMute = false;
      let inBlur = false;
      for (const f of currentFilters) {
        if (t >= f.start && t < f.end) {
          if (f.action === 'skip') {
            video.currentTime = f.end + 0.05;
            return;
          }
          if (f.action === 'mute') inMute = true;
          if (f.action === 'blur') inBlur = true;
        }
      }
      video.muted = inMute;
      video.style.filter = inBlur ? 'blur(18px)' : '';
    });
  }

  function start() {
    applyFilters();
    monitorVideo();
    setInterval(monitorVideo, 1500);

    let lastUrl = location.href;
    setInterval(() => {
      if (location.href !== lastUrl) {
        lastUrl = location.href;
        lastAsin = null;
        currentFilters = [];
        applyFilters();
      }
    }, 1000);
  }
})();
