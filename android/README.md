# Android app

A thin WebView host for the same web app — no duplicated code. The web build in
`../app` is copied into the APK as `assets/www` at build time, so the Android app
and the PWA are always the same version.

## How it works

- `MainActivity` serves the bundle through `WebViewAssetLoader` on
  `https://appassets.androidplatform.net/assets/www/index.html`. That is a secure
  origin, so IndexedDB, localStorage and the service worker behave exactly as in a
  browser — trips persist and the app works offline.
- `FileBridge` (`window.TIBAndroid.saveFile`) receives exports from the page and
  writes them to the device's **Downloads** folder. WebView cannot download
  `blob:` URLs, so the web app posts the bytes here instead (see `IO.download` in
  `src/io.js`).
- External links, `mailto:` and `tel:` open in the matching app.
- Back button walks the app's history, then exits.

## Build

Requires JDK 17 and the Android SDK (platform 34, build-tools 34.0.0).

```bash
cd android
gradle assembleDebug
# → app/build/outputs/apk/debug/app-debug.apk
```

Or use Android Studio: **Open** → select the `android/` folder → Run.

CI builds it automatically: see `.github/workflows/android.yml`. Pushing a tag
such as `v3.0.0-android` publishes a GitHub Release with the APK attached.

## Installing the debug build

1. Copy `app-debug.apk` to the phone (or download it from the release).
2. Allow "Install unknown apps" for your browser/file manager when prompted.
3. Open the file and install. Android may warn that the app is from an unknown
   developer — that is expected for a debug-signed build.

## Importing a backup in the app

Two ways, both landing on the normal Import preview (nothing is written until you confirm):

1. **From inside the app** — Import / Export → *Choose file* → pick the `.json` or `.zip`
   backup from **Downloads**. The host implements `WebChromeClient.onShowFileChooser`, so
   the system picker opens (a plain WebView would ignore the tap).
2. **From the Files app or a mail attachment** — tap the `.json` / `.zip` file and choose
   **Travel Planner** (or use *Share → Travel Planner*). The host copies the file into its
   private cache, serves it from `/incoming/` through `WebViewAssetLoader`, and the web
   layer opens it with `TIBImport.receiveFromPath()`. If nobody is signed in yet, the file
   is held and opened right after sign-in.

Supported in this flow: JSON, ZIP backup (including password-protected ones), XML, CSV,
XLSX, ICS. Everything else about importing — preview, duplicate handling, merge/replace/
skip/keep-both — is the same code as the web app.

## Location

The location picker's **My location** button asks the WebView for the device position; the host handles
`onGeolocationPermissionsShowPrompt`, requests `ACCESS_FINE_LOCATION` from the user the first time, and
grants the origin. Without permission the picker still works through the map and the dropdown.

## Voice input

The assistant's microphone uses Android's own `SpeechRecognizer` (`VoiceBridge`), because a WebView has no
Web Speech API. The page calls `TIBNativeVoice.start()`; the result comes back through
`window.TIBVoiceResult(text)`. The app asks for `RECORD_AUDIO` the first time and declares the
`RecognitionService` query needed on Android 11+.

## Notes and limits

- The debug APK is signed with the standard debug key: fine for testing and
  sharing, **not** for the Play Store. For that, create a release keystore and
  configure `signingConfigs` in `app/build.gradle`.
- `minSdk 24` (Android 7) and up. Target/compile SDK 34.
- Internet permission is required for map tiles, weather, currency rates and the
  three CDN libraries (Chart.js, Leaflet, jsPDF). Everything else runs offline.
- Printing is not available inside the app (WebView cannot print a popup) — use
  **Export → PDF** instead; the app says so when you tap Print.
