package com.travelitinerarybuilder.app;

import android.content.Context;
import android.webkit.MimeTypeMap;
import android.webkit.WebResourceResponse;

import androidx.webkit.WebViewAssetLoader;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileNotFoundException;
import java.io.InputStream;
import java.util.HashMap;
import java.util.Map;

/**
 * Serves files that arrived from another app (opened or shared with this app) so
 * the web layer can read them with a normal fetch() from the app's secure origin.
 * Only the private cache folder "incoming" is exposed.
 */
public class IncomingFileHandler implements WebViewAssetLoader.PathHandler {

    private final Context context;

    IncomingFileHandler(Context context) {
        this.context = context;
    }

    @Override
    public WebResourceResponse handle(String path) {
        if (path == null || path.contains("..") || path.contains("/")) {
            return notFound();
        }
        File file = new File(new File(context.getCacheDir(), "incoming"), path);
        if (!file.exists()) return notFound();

        String extension = MimeTypeMap.getFileExtensionFromUrl(file.getName());
        String mime = MimeTypeMap.getSingleton().getMimeTypeFromExtension(extension);
        if (mime == null) {
            if ("json".equalsIgnoreCase(extension)) mime = "application/json";
            else if ("zip".equalsIgnoreCase(extension)) mime = "application/zip";
            else if ("xml".equalsIgnoreCase(extension)) mime = "application/xml";
            else if ("csv".equalsIgnoreCase(extension)) mime = "text/csv";
            else if ("ics".equalsIgnoreCase(extension)) mime = "text/calendar";
            else mime = "application/octet-stream";
        }
        Map<String, String> headers = new HashMap<>();
        headers.put("Access-Control-Allow-Origin", "*");
        headers.put("Cache-Control", "no-store");
        try {
            InputStream in = new FileInputStream(file);
            return new WebResourceResponse(mime, null, 200, "OK", headers, in);
        } catch (FileNotFoundException e) {
            return notFound();
        }
    }

    private WebResourceResponse notFound() {
        return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found",
                new HashMap<>(), null);
    }
}
