const urlInput = document.getElementById('manifestUrl');
const saveBtn = document.getElementById('save');
const status = document.getElementById('status');

chrome.storage.local.get(['manifestUrl'], (result) => {
  if (result.manifestUrl) urlInput.value = result.manifestUrl;
});

saveBtn.addEventListener('click', () => {
  const url = urlInput.value.trim();
  chrome.storage.local.set({ manifestUrl: url }, () => {
    status.textContent = 'Saved';
    setTimeout(() => status.textContent = '', 2000);
  });
});
