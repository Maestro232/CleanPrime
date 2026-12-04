# CleanPrime

Golden-source repository for the CleanPrime project.

## Layout
```
CleanPrime/
├── Data/          # Manifest + filter files (one JSON file per ASIN; variants inside)
├── Edge/          # Microsoft Edge extension
└── Fire/          # Fire Stick / Android WebView wrapper
```

## Golden source
This Origin repo is the working golden source. Public raw URLs are served from the GitHub mirror.

## Clients
- **Edge/** — loads the manifest, opens a picker when a title has multiple variants, applies mute/skip/blur.
- **Fire/** — Android/Fire Stick wrapper with the same filter logic injected into a WebView.

## Quick start
1. Clone this repo (Origin or GitHub).
2. Point Edge options / Fire config at:
   `https://raw.githubusercontent.com/Maestro232/CleanPrime/main/Data/manifest.json`
