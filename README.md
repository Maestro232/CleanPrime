# CleanPrime

Golden-source repository for the CleanPrime project.

## Layout
```
CleanPrime/
├── Data/          # Manifest + multi-variant filter files (public distribution target)
├── Edge/          # Microsoft Edge extension
└── Fire/          # Fire Stick / Android WebView wrapper
```

## Golden source
This Origin repo is the working golden source.  
When ready for public raw URLs, push the `Data/` folder (or the whole repo) to a public GitHub repository and point the clients at the raw `manifest.json` URL.

## Clients
- **CleanPrime-Edge** — loads manifest, shows picker when multiple variants exist for an ASIN, applies mute/skip/blur.
- **CleanPrime-Fire** — Android/Fire Stick wrapper with config screen for the same manifest URL.
- **CleanPrime Bot** — helps author new filter files and keep the manifest consistent.

## Quick start
1. Clone this Origin repo.
2. Publish `Data/` to a public GitHub repo (or the whole thing).
3. Update the raw URLs inside `Data/manifest.json`.
4. Point Edge options and Fire config at the raw manifest URL.
