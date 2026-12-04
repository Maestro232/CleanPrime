package com.hession.cleanprime.ui

import android.annotation.SuppressLint
import android.os.Bundle
import android.webkit.WebChromeClient
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.appcompat.app.AppCompatActivity
import androidx.preference.PreferenceManager
import com.hession.cleanprime.databinding.ActivityWatchBinding
import org.json.JSONObject

class WatchActivity : AppCompatActivity() {
    private lateinit var binding: ActivityWatchBinding

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        binding = ActivityWatchBinding.inflate(layoutInflater)
        setContentView(binding.root)

        val prefs = PreferenceManager.getDefaultSharedPreferences(this)
        val defaultUrl = getString(com.hession.cleanprime.R.string.default_manifest_url)
        var manifestUrl = prefs.getString("manifest_url", null)?.trim().orEmpty()
        if (manifestUrl.isEmpty()) {
            manifestUrl = defaultUrl
            prefs.edit().putString("manifest_url", defaultUrl).apply()
        }

        setupWebView(manifestUrl)
        binding.webView.loadUrl("https://www.primevideo.com")
    }

    private fun setupWebView(manifestUrl: String) {
        binding.webView.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            mediaPlaybackRequiresUserGesture = false
        }
        binding.webView.webChromeClient = WebChromeClient()
        binding.webView.webViewClient = object : WebViewClient() {
            override fun onPageFinished(view: WebView?, url: String?) {
                super.onPageFinished(view, url)
                injectScript(manifestUrl)
            }
        }
    }

    private fun injectScript(manifestUrl: String) {
        val encoded = JSONObject.quote(manifestUrl)
        val js = """
            (function () {
              if (window.__cleanPrimeInjected) return;
              window.__cleanPrimeInjected = true;

              var manifestUrl = $encoded;
              var currentFilters = [];
              var lastAsin = null;

              function showNotice(msg) {
                var existing = document.getElementById('__cleanPrimeNotice');
                if (existing) existing.remove();
                var div = document.createElement('div');
                div.id = '__cleanPrimeNotice';
                div.textContent = msg;
                div.style.cssText = 'position:fixed;top:20px;left:50%;transform:translateX(-50%);background:rgba(0,0,0,0.85);color:#fff;padding:12px 24px;border-radius:8px;z-index:2147483647;font-size:16px;font-family:system-ui,sans-serif;pointer-events:none;';
                document.body.appendChild(div);
                setTimeout(function () { div.remove(); }, 4000);
              }

              function showPicker(variants, onSelect) {
                var existing = document.getElementById('__cleanPrimePicker');
                if (existing) existing.remove();
                var container = document.createElement('div');
                container.id = '__cleanPrimePicker';
                container.style.cssText = 'position:fixed;top:80px;left:50%;transform:translateX(-50%);background:#1a1a1a;color:#fff;padding:16px;border-radius:10px;z-index:2147483647;font-family:system-ui,sans-serif;min-width:280px;box-shadow:0 8px 24px rgba(0,0,0,0.4);';
                var title = document.createElement('div');
                title.textContent = 'Choose filter';
                title.style.cssText = 'font-weight:600;margin-bottom:12px;';
                container.appendChild(title);
                variants.forEach(function (v, i) {
                  var btn = document.createElement('button');
                  var label = v.name || v.description || ('Variant ' + (i + 1));
                  btn.textContent = v.severity ? (label + ' (' + v.severity + ')') : label;
                  btn.style.cssText = 'display:block;width:100%;margin:6px 0;padding:10px;background:#333;color:#fff;border:none;border-radius:6px;cursor:pointer;text-align:left;';
                  btn.onclick = function () {
                    container.remove();
                    onSelect(v);
                  };
                  container.appendChild(btn);
                });
                document.body.appendChild(container);
              }

              function resolveFileUrl(entry) {
                if (entry.url && /^https?:\/\//i.test(entry.url)) return entry.url;
                var filePath = entry.file;
                if (!manifestUrl || !filePath) return null;
                if (/^https?:\/\//i.test(filePath)) return filePath;
                try {
                  return new URL(filePath, manifestUrl).href;
                } catch (e) {
                  var base = manifestUrl.replace(/\/[^/]*${'$'}/, '/');
                  return base + String(filePath).replace(/^\//, '');
                }
              }

              function loadManifest() {
                if (!manifestUrl) return Promise.resolve([]);
                return fetch(manifestUrl).then(function (res) {
                  if (!res.ok) throw new Error(res.status);
                  return res.json();
                }).then(function (data) {
                  if (Array.isArray(data)) return data;
                  if (data && Array.isArray(data.filters)) return data.filters;
                  return [];
                }).catch(function (e) {
                  console.warn('CleanPrime: manifest load failed', e);
                  return [];
                });
              }

              function extractAsin() {
                var href = location.href;
                var m = href.match(/\/detail\/([A-Z0-9]{10})/i) || href.match(/\/gp\/video\/detail\/([A-Z0-9]{10})/i);
                if (m) return m[1].toUpperCase();
                var og = document.querySelector('meta[property="og:url"]');
                if (og) {
                  m = og.content.match(/([A-Z0-9]{10})/i);
                  if (m) return m[1].toUpperCase();
                }
                return null;
              }

              function activateVariant(variant) {
                currentFilters = Array.isArray(variant.filters) ? variant.filters : [];
                showNotice('Active: ' + (variant.name || variant.description || 'filter'));
              }

              function loadTitleFile(entry) {
                var fileUrl = resolveFileUrl(entry);
                if (!fileUrl) {
                  showNotice('Missing filter file/url for ' + (entry.asin || 'title'));
                  currentFilters = [];
                  return Promise.resolve();
                }
                showNotice('Loading: ' + (entry.title || entry.asin || 'filter'));
                return fetch(fileUrl).then(function (res) {
                  if (!res.ok) throw new Error('HTTP ' + res.status + ' @ ' + fileUrl);
                  return res.json();
                }).then(function (data) {
                  var variants = Array.isArray(data.variants) ? data.variants : [];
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
                  if (variants.length === 1) activateVariant(variants[0]);
                  else showPicker(variants, activateVariant);
                }).catch(function (e) {
                  showNotice('Filter failed: ' + (e && e.message ? e.message : e));
                  currentFilters = [];
                });
              }

              function applyFilters() {
                var asin = extractAsin();
                if (!asin || asin === lastAsin) return;
                lastAsin = asin;
                loadManifest().then(function (manifest) {
                  var entry = null;
                  for (var i = 0; i < manifest.length; i++) {
                    if (String(manifest[i].asin || '').toUpperCase() === asin) {
                      entry = manifest[i];
                      break;
                    }
                  }
                  if (!entry) {
                    showNotice('No filter for this title');
                    currentFilters = [];
                    return;
                  }
                  return loadTitleFile(entry);
                });
              }

              var lastSkipKey = null;
              var lastSkipAt = 0;

              function formatTime(sec) {
                var s = Math.max(0, Math.floor(Number(sec) || 0));
                var m = Math.floor(s / 60);
                var r = s % 60;
                return m + ':' + String(r).padStart(2, '0');
              }

              function pickMainVideo() {
                var videos = Array.prototype.slice.call(document.querySelectorAll('video'));
                if (!videos.length) return null;
                var best = null;
                var bestScore = -1;
                for (var i = 0; i < videos.length; i++) {
                  var v = videos[i];
                  var rect = v.getBoundingClientRect();
                  var area = Math.max(0, rect.width) * Math.max(0, rect.height);
                  var dur = (isFinite(v.duration) && v.duration > 0) ? v.duration : 0;
                  var playing = (!v.paused && !v.ended && v.readyState >= 2) ? 1 : 0;
                  var score = playing * 1e12 + dur * 1e3 + area;
                  if (score > bestScore) {
                    bestScore = score;
                    best = v;
                  }
                }
                return best;
              }

              function seekVideo(video, target) {
                var t = Math.max(0, Number(target) || 0);
                try { video.currentTime = t; } catch (e) {}
                [50, 150, 350, 700].forEach(function (ms) {
                  setTimeout(function () {
                    try {
                      if (Math.abs(video.currentTime - t) > 0.75) video.currentTime = t;
                    } catch (e) {}
                  }, ms);
                });
              }

              function applyToVideo(video) {
                if (!video || !currentFilters.length) return;
                var t = video.currentTime;
                if (!isFinite(t)) return;
                var inMute = false;
                var inBlur = false;
                for (var i = 0; i < currentFilters.length; i++) {
                  var f = currentFilters[i];
                  var start = Number(f.start);
                  var end = Number(f.end);
                  if (!isFinite(start) || !isFinite(end)) continue;
                  if (t >= start && t < end) {
                    if (f.action === 'skip') {
                      var key = i + ':' + start + ':' + end;
                      var now = Date.now();
                      if (key !== lastSkipKey || now - lastSkipAt > 2000) {
                        lastSkipKey = key;
                        lastSkipAt = now;
                        showNotice('Skipping to ' + formatTime(end));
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
                var video = pickMainVideo();
                if (!video) return;
                if (!video.__cleanPrimeHooked) {
                  video.__cleanPrimeHooked = true;
                  video.addEventListener('timeupdate', function () { applyToVideo(video); });
                  video.addEventListener('seeking', function () { applyToVideo(video); });
                  video.addEventListener('play', function () { applyToVideo(video); });
                }
                applyToVideo(video);
              }

              if (manifestUrl) {
                applyFilters();
                tick();
                setInterval(tick, 200);
                var lastUrl = location.href;
                setInterval(function () {
                  if (location.href !== lastUrl) {
                    lastUrl = location.href;
                    lastAsin = null;
                    currentFilters = [];
                    applyFilters();
                  }
                }, 1000);
              } else {
                console.log('CleanPrime Fire: no manifest URL configured');
              }
            })();
        """.trimIndent()
        binding.webView.evaluateJavascript(js, null)
    }

    @Deprecated("Deprecated in Java")
    override fun onBackPressed() {
        if (binding.webView.canGoBack()) binding.webView.goBack()
        else super.onBackPressed()
    }
}
