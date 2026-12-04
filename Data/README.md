# CleanPrime Data

Central repository for CleanPrime filter files. One JSON file per title (ASIN); variants live inside that file.

## Structure
- `manifest.json` — Index of titles (one entry per ASIN)
- `filters/` — One JSON file per title, with a `variants` array

## Manifest format
```json
{
  "filters": [
    {
      "asin": "B0GY8M4F2T",
      "title": "John Wick: Chapter 2",
      "file": "filters/B0GY8M4F2T-JohnWickChapter2.json",
      "variants": [
        {
          "name": "Skip Gianna Disrobe",
          "version": "1.0",
          "updated": "2026-12-04",
          "severity": "moderate",
          "categories": ["sex"]
        }
      ]
    }
  ]
}
```

`file` is resolved relative to the manifest URL. Clients prefer absolute `url` when present.

Point Edge / Fire at the raw Data manifest, not `Edge/manifest.json`:

`https://raw.githubusercontent.com/Maestro232/CleanPrime/main/Data/manifest.json`

## Filter file format
```json
{
  "asin": "B0GY8M4F2T",
  "title": "John Wick: Chapter 2",
  "variants": [
    {
      "name": "Skip Gianna Disrobe",
      "description": "Skip Gianna disrobing and entry into bath",
      "author": "jhession",
      "version": "1.0",
      "updated": "2026-12-04",
      "severity": "moderate",
      "categories": ["sex"],
      "notes": "…",
      "filters": [
        { "action": "skip", "start": 3015, "end": 3110, "label": "…" }
      ]
    }
  ]
}
```

Supported actions: `mute`, `skip`, `blur`.  
Times are in seconds.

## Clients
- **Edge/** — Microsoft Edge extension (picker when a title has multiple variants)
- **Fire/** — Fire Stick / Android WebView wrapper
