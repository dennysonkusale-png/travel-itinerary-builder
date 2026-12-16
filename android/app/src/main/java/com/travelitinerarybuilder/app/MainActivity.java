package com.travelitinerarybuilder.app;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.Manifest;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.provider.OpenableColumns;
import android.view.View;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.GeolocationPermissions;
import android.webkit.WebViewClient;
import android.widget.Toast;

import androidx.webkit.WebViewAssetLoader;

import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;

/**
 * Thin host for the web app.
 *
 * The bundle in assets/www is served through WebViewAssetLoader on
 * https://appassets.androidplatform.net so the page runs on a secure origin:
 * IndexedDB, localStorage and the service worker all work, exactly as in a browser.
 *
 * Two Android-only pieces:
 *  - onShowFileChooser: lets <input type="file"> open the system file picker, so a
 *    downloaded .json / .zip backup can be imported from inside the app.
 *  - ACTION_VIEW / ACTION_SEND: opening or sharing a backup with this app copies it
 *    into the cache and hands it to the web layer, which shows the normal Import
 *    preview (nothing is written until the user confirms).
 */
public class MainActivity extends Activity {

    private static final String APP_URL =
            "https://appassets.androidplatform.net/assets/www/index.html";
    private static final String ORIGIN = "https://appassets.androidplatform.net";
    private static final int REQ_FILE_CHOOSER = 1001;
    private static final int REQ_LOCATION = 1002;
    private static final int REQ_AUDIO = 1003;
    private GeolocationPermissions.Callback pendingGeoCallback;
    private String pendingGeoOrigin;
    private static final long MAX_IMPORT_BYTES = 40L * 1024 * 1024;

    private WebView web;
    private VoiceBridge voiceBridge;
    private ValueCallback<Uri[]> filePathCallback;
    private String pendingJs;
    private boolean pageReady;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        final WebViewAssetLoader assetLoader = new WebViewAssetLoader.Builder()
                .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this))
                .addPathHandler("/incoming/", new IncomingFileHandler(this))
                .build();

        web = new WebView(this);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setCacheMode(WebSettings.LOAD_DEFAULT);
        s.setSupportZoom(false);

        web.addJavascriptInterface(new FileBridge(this), "TIBAndroid");
        voiceBridge = new VoiceBridge(this);
        web.addJavascriptInterface(voiceBridge, "TIBNativeVoice");

        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                return assetLoader.shouldInterceptRequest(request.getUrl());
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (uri.getHost() != null && uri.getHost().equals("appassets.androidplatform.net")) {
                    return false;
                }
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, uri));
                } catch (Exception ignored) {
                }
                return true;
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                pageReady = true;
                flushPendingJs();
            }
        });

        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onGeolocationPermissionsShowPrompt(String origin, GeolocationPermissions.Callback callback) {
                // the web layer asks for the device position ("Use my current location");
                // make sure the OS permission exists, then let the page have it
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M &&
                        checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) != PackageManager.PERMISSION_GRANTED) {
                    pendingGeoCallback = callback;
                    pendingGeoOrigin = origin;
                    requestPermissions(new String[]{
                            Manifest.permission.ACCESS_FINE_LOCATION,
                            Manifest.permission.ACCESS_COARSE_LOCATION
                    }, REQ_LOCATION);
                    return;
                }
                callback.invoke(origin, true, false);
            }

            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback,
                                             FileChooserParams params) {
                if (filePathCallback != null) {
                    filePathCallback.onReceiveValue(null);
                }
                filePathCallback = callback;
                Intent intent = new Intent(Intent.ACTION_GET_CONTENT);
                intent.addCategory(Intent.CATEGORY_OPENABLE);
                intent.setType("*/*");
                String[] accept = params != null ? params.getAcceptTypes() : null;
                if (accept != null && accept.length > 0) {
                    intent.putExtra(Intent.EXTRA_MIME_TYPES, new String[]{
                            "application/json", "application/zip", "application/xml", "text/xml",
                            "text/csv", "text/plain", "text/calendar", "application/pdf",
                            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                            "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
                            "application/vnd.openxmlformats-officedocument.presentationml.presentation"
                    });
                }
                try {
                    startActivityForResult(Intent.createChooser(intent, "Select a backup or data file"),
                            REQ_FILE_CHOOSER);
                } catch (ActivityNotFoundException e) {
                    filePathCallback = null;
                    Toast.makeText(MainActivity.this, "No file picker available", Toast.LENGTH_LONG).show();
                    return false;
                }
                return true;
            }
        });

        setContentView(web);
        if (savedInstanceState == null) {
            web.loadUrl(APP_URL);
        } else {
            web.restoreState(savedInstanceState);
        }
        handleIntent(getIntent());
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        if (requestCode == REQ_AUDIO) {
            boolean granted = grantResults.length > 0 && grantResults[0] == PackageManager.PERMISSION_GRANTED;
            if (granted && voiceBridge != null) {
                voiceBridge.start();
            } else {
                emitVoiceError("Microphone permission was denied. Allow it in the app settings, or type instead.");
            }
            return;
        }
        if (requestCode == REQ_LOCATION && pendingGeoCallback != null) {
            boolean granted = grantResults.length > 0 && grantResults[0] == PackageManager.PERMISSION_GRANTED;
            pendingGeoCallback.invoke(pendingGeoOrigin, granted, false);
            pendingGeoCallback = null;
            pendingGeoOrigin = null;
            return;
        }
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handleIntent(intent);
    }

    /* ---------------------------------------------------- file picker result */
    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        if (requestCode == REQ_FILE_CHOOSER) {
            Uri[] result = null;
            if (resultCode == RESULT_OK && data != null) {
                if (data.getClipData() != null) {
                    int count = data.getClipData().getItemCount();
                    result = new Uri[count];
                    for (int i = 0; i < count; i++) {
                        result[i] = data.getClipData().getItemAt(i).getUri();
                    }
                } else if (data.getData() != null) {
                    result = new Uri[]{data.getData()};
                }
            }
            if (filePathCallback != null) {
                filePathCallback.onReceiveValue(result);
                filePathCallback = null;
            }
            return;
        }
        super.onActivityResult(requestCode, resultCode, data);
    }

    /* ------------------------------------------- backup opened from elsewhere */
    private void handleIntent(Intent intent) {
        if (intent == null) return;
        Uri uri = null;
        String action = intent.getAction();
        if (Intent.ACTION_VIEW.equals(action)) {
            uri = intent.getData();
        } else if (Intent.ACTION_SEND.equals(action)) {
            uri = intent.getParcelableExtra(Intent.EXTRA_STREAM);
        }
        if (uri == null) return;

        try (InputStream in = getContentResolver().openInputStream(uri)) {
            if (in == null) return;
            File dir = new File(getCacheDir(), "incoming");
            if (!dir.exists() && !dir.mkdirs()) return;

            String name = displayName(uri);
            String extension = "";
            int dot = name.lastIndexOf('.');
            if (dot >= 0) extension = name.substring(dot).replaceAll("[^A-Za-z0-9.]", "");

            File target = new File(dir, "import-" + System.currentTimeMillis() + extension);
            long total = 0;
            byte[] buffer = new byte[64 * 1024];
            int read;
            try (FileOutputStream out = new FileOutputStream(target)) {
                while ((read = in.read(buffer)) != -1) {
                    total += read;
                    if (total > MAX_IMPORT_BYTES) {
                        out.close();
                        target.delete();
                        Toast.makeText(this, "That file is larger than 40 MB", Toast.LENGTH_LONG).show();
                        return;
                    }
                    out.write(buffer, 0, read);
                }
            }

            String mime = getContentResolver().getType(uri);
            String path = "/incoming/" + target.getName();
            pendingJs = "window.TIBImport && window.TIBImport.receiveFromPath("
                    + jsString(path) + "," + jsString(name) + "," + jsString(mime == null ? "" : mime) + ");";
            flushPendingJs();
        } catch (Exception e) {
            Toast.makeText(this, "Could not open that file: " + e.getMessage(), Toast.LENGTH_LONG).show();
        }
    }

    private void flushPendingJs() {
        if (pendingJs == null || !pageReady || web == null) return;
        final String js = pendingJs;
        pendingJs = null;
        new Handler(Looper.getMainLooper()).postDelayed(() ->
                web.evaluateJavascript(js, null), 600);
    }

    private String displayName(Uri uri) {
        String name = "backup";
        try (android.database.Cursor c = getContentResolver().query(uri, null, null, null, null)) {
            if (c != null && c.moveToFirst()) {
                int idx = c.getColumnIndex(OpenableColumns.DISPLAY_NAME);
                if (idx >= 0) {
                    String value = c.getString(idx);
                    if (value != null && !value.isEmpty()) name = value;
                }
            }
        } catch (Exception ignored) {
        }
        return name;
    }

    static String jsString(String value) {
        if (value == null) return "''";
        return "'" + value.replace("\\", "\\\\").replace("'", "\\'")
                .replace("\n", "\\n").replace("\r", "") + "'";
    }

    /* ------------------------------------------------------------------ voice */
    void requestAudioPermission() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, REQ_AUDIO);
        }
    }

    void emitVoice(String text) {
        if (web == null) return;
        runOnUiThread(() -> web.evaluateJavascript(
                "window.TIBVoiceResult&&window.TIBVoiceResult(" + jsString(text) + ")", null));
    }

    void emitVoiceError(String message) {
        if (web == null) return;
        runOnUiThread(() -> web.evaluateJavascript(
                "window.TIBVoiceError&&window.TIBVoiceError(" + jsString(message) + ")", null));
    }

    /* -------------------------------------------------------------- lifecycle */
    @Override
    protected void onSaveInstanceState(Bundle outState) {
        super.onSaveInstanceState(outState);
        if (web != null) web.saveState(outState);
    }

    @Override
    public void onBackPressed() {
        if (web != null && web.canGoBack()) {
            web.goBack();
        } else {
            super.onBackPressed();
        }
    }

    @Override
    protected void onDestroy() {
        if (voiceBridge != null) voiceBridge.destroy();
        if (web != null) {
            web.setVisibility(View.GONE);
            web.destroy();
            web = null;
        }
        super.onDestroy();
    }
}
