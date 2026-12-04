# CleanPrime Edge

Microsoft Edge extension for CleanPrime multi-variant filters.

## Install
1. Unzip
2. `edge://extensions` → Developer mode → Load unpacked
3. Select this folder
4. Open options and paste the raw URL of your `Data/manifest.json`

## Behavior
- Detects ASIN on Prime Video
- Loads the title’s single filter file from the manifest
- If one variant exists → applies it automatically
- If multiple variants exist → shows a picker
- Applies mute / skip / blur from the selected variant
