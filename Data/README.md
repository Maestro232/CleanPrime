# CleanPrime-Data

Central repository for CleanPrime filter files. Supports multiple variants per title.

## Structure
- `manifest.json` — Index of all filter variants
- `filters/` — One JSON file per variant

## Manifest format
Multiple entries may share the same ASIN:
```json
[
  {
    "asin": "B08N5WRWNW",
    "title": "The Batman",
    "description": "Lite",
    "author": "hession",
    "severity": "light",
    "url": "https://raw.githubusercontent.com/YOUR_USERNAME/CleanPrime-Data/main/filters/B08N5WRWNW-Lite.json"
  }
]
```

## Filter file format
```json
{
  "description": "Lite – language and brief violence only",
  "author": "hession",
  "version": "1.0",
  "updated": "2026-12-04",
  "severity": "light",
  "categories": ["language", "violence"],
  "notes": "Leaves most action intact.",
  "filters": [
    {"start": 125.5, "end": 128.0, "action": "mute"},
    {"start": 845.0, "end": 852.3, "action": "skip"}
  ]
}
```

Supported actions: `mute`, `skip`, `blur`.  
Times are in seconds.

## Clients
- **CleanPrime-Edge** — Microsoft Edge extension (shows picker when multiple variants exist)
- **CleanPrime-Fire** — Fire Stick / Android WebView wrapper
