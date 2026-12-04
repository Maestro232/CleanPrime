(function () {
  if (window.__cleanPrimeInjected) return;
  window.__cleanPrimeInjected = true;

  let manifestUrl = null;
  let currentFilters = [];
  let lastAsin = null;

  chrome.storage.local.get(['manifestUrl'], (result) => {
    manifestUrl = result.manifestUrl || null;
    if (manifestUrl) start();
  });

  chrome.storage.onChanged.addListener((changes) => {
    if (changes.manifestUrl) {
      manifestUrl = changes.manifestUrl.newValue || null;
      currentFilters = [];
      lastAsin = null;
      if (manifestUrl) applyFilters();
    }
  });

  function showNotice(msg) {
    const existing = document.getElementById('__cleanPrimeNotice');
    if (existing) existing.remove();
    const div = document.createElement('div');
    div.id = '__cleanPrimeNotice';
    div.textContent = msg;
    div.style.cssText = 'position:fixed;top:20px;left:50%;transform:translateX(-50%);background:rgba(0,0,0,0.85);color:#fff;padding:12px 24px;border-radius:8px;z-index:2147483647;font-size:16px;font-family:system-ui,sans-serif;pointer-events:none;';
    document.body.appendChild(div);
    setTimeout(() => div.remove(), 4000);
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

  function resolveFileUrl(filePath) {
    if (!manifestUrl || !filePath) return null;
    if (/^https?:\/\//i.test(filePath)) return filePath;
    try {
      return new URL(filePath, manifestUrl).href;
    } catch (e) {
      const base = manifestUrl.replace(/\/[^/]*$/, '/');
      return base + filePath.replace(/^\//, '');
    }
  }

  async function loadManifest() {
    if (!manifestUrl) return [];
    try {
      const res = await fetch(manifestUrl);
      if (!res.ok) throw new Error(res.status);
      const data = await res.json();
      if (Array.isArray(data)) return data;
      if (data && Array.isArray(data.filters)) return data.filters;
      return [];
    } catch (e) {
      console.warn('CleanPrime: manifest load failed', e);
      return [];
    }
  }

  function extractAsin() {
    const href = location.href;
    let m = href.match(/\/detail\/([A-Z0-9]{10})/i) || href.match(/\/gp\/video\/detail\/([A-Z0-9]{10})/i);
    if (m) return m[1].toUpperCase();
    const og = document.querySelector('meta[property="og:url"]');
    if (og) {
      m = og.content.match(/([A-Z0-9]{10})/i);
      if (m) return m[1].toUpperCase();
    }
    return null;
  }

  async function applyFilters() {
    const asin = extractAsin();
    if (!asin || asin === lastAsin) return;
    lastAsin = asin;

    const manifest = await loadManifest();
    const entry = manifest.find(e => (e.asin || '').toUpperCase() === asin);
    if (!entry) {
      showNotice('No filter for this title');
      currentFilters = [];
      return;
    }

    await loadTitleFile(entry);
  }

  async function loadTitleFile(entry) {
    const fileUrl = resolveFileUrl(entry.file || entry.url);
    if (!fileUrl) {
      showNotice('Missing filter file URL');
      currentFilters = [];
      return;
    }

    showNotice('Loading: ' + (entry.title || entry.asin || 'filter'));
    try {
      const res = await fetch(fileUrl);
      if (!res.ok) throw new Error(res.status);
      const data = await res.json();
      const variants = Array.isArray(data.variants) ? data.variants : [];

      if (variants.length === 0 && Array.isArray(data.filters)) {
        // Legacy single-variant file
        currentFilters = data.filters;
        showNotice('Active: ' + (data.description || entry.title || 'filter'));
        return;
      }

      if (variants.length === 0) {
        showNotice('No variants in filter file');
        currentFilters = [];
        return;
      }

      if (variants.length === 1) {
        activateVariant(variants[0]);
      } else {
        showPicker(variants, activateVariant);
      }
    } catch (e) {
      showNotice('Failed to load filter');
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
