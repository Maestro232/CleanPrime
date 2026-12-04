importScripts('defaults.js');

const DEFAULT_MANIFEST_URL = globalThis.CLEANPRIME_DEFAULT_MANIFEST_URL;

function ensureDefaultManifestUrl() {
  chrome.storage.local.get(['manifestUrl'], (result) => {
    if (!(result.manifestUrl || '').trim()) {
      chrome.storage.local.set({ manifestUrl: DEFAULT_MANIFEST_URL });
    }
  });
}

chrome.runtime.onInstalled.addListener(ensureDefaultManifestUrl);
chrome.runtime.onStartup.addListener(ensureDefaultManifestUrl);
ensureDefaultManifestUrl();

chrome.action.onClicked.addListener(() => {
  chrome.runtime.openOptionsPage();
});
