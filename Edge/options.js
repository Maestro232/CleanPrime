const DEFAULT_MANIFEST_URL =
  (typeof CLEANPRIME_DEFAULT_MANIFEST_URL !== 'undefined' && CLEANPRIME_DEFAULT_MANIFEST_URL) ||
  'https://raw.githubusercontent.com/Maestro232/CleanPrime/main/Data/manifest.json';

const urlInput = document.getElementById('manifestUrl');
const saveBtn = document.getElementById('save');
const useDefaultBtn = document.getElementById('useDefault');
const status = document.getElementById('status');

chrome.storage.local.get(['manifestUrl'], (result) => {
  const stored = (result.manifestUrl || '').trim();
  if (stored) {
    urlInput.value = stored;
  } else {
    // First open: seed storage so config shows the project default.
    chrome.storage.local.set({ manifestUrl: DEFAULT_MANIFEST_URL }, () => {
      urlInput.value = DEFAULT_MANIFEST_URL;
    });
  }
});

function save(url) {
  const value = url.trim() || DEFAULT_MANIFEST_URL;
  chrome.storage.local.set({ manifestUrl: value }, () => {
    urlInput.value = value;
    status.textContent = 'Saved';
    setTimeout(() => { status.textContent = ''; }, 2000);
  });
}

saveBtn.addEventListener('click', () => save(urlInput.value));
useDefaultBtn.addEventListener('click', () => save(DEFAULT_MANIFEST_URL));
