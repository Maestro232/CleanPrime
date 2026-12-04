// Shared default for this CleanPrime project’s public Data manifest.
const CLEANPRIME_DEFAULT_MANIFEST_URL =
  'https://raw.githubusercontent.com/Maestro232/CleanPrime/main/Data/manifest.json';

// Service worker / classic script both need a global binding.
if (typeof globalThis !== 'undefined') {
  globalThis.CLEANPRIME_DEFAULT_MANIFEST_URL = CLEANPRIME_DEFAULT_MANIFEST_URL;
}
