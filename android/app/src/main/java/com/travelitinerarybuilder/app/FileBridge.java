package com.travelitinerarybuilder.app;

import android.content.ContentResolver;
import android.content.ContentValues;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.widget.Toast;

import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;

/**
 * Receives exported files from the web app. WebView cannot download blob: URLs,
 * so the page posts the bytes here and they are written into Downloads.
 */
public class FileBridge {

    private final MainActivity activity;

    FileBridge(MainActivity activity) {
        this.activity = activity;
    }

    @JavascriptInterface
    public String saveFile(String name, String mime, String base64) {
        try {
            byte[] bytes = Base64.decode(base64, Base64.DEFAULT);
            String safe = (name == null || name.trim().isEmpty()) ? "export" : name;
            safe = safe.replaceAll("[^A-Za-z0-9._-]", "_");
            String type = (mime == null || mime.isEmpty()) ? "application/octet-stream" : mime;

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                ContentValues values = new ContentValues();
                values.put(MediaStore.Downloads.DISPLAY_NAME, safe);
                values.put(MediaStore.Downloads.MIME_TYPE, type);
                values.put(MediaStore.Downloads.IS_PENDING, 1);
                ContentResolver resolver = activity.getContentResolver();
                Uri uri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
                if (uri == null) return "could not create the file in Downloads";
                try (OutputStream out = resolver.openOutputStream(uri)) {
                    if (out == null) return "could not open the file for writing";
                    out.write(bytes);
                }
                values.clear();
                values.put(MediaStore.Downloads.IS_PENDING, 0);
                resolver.update(uri, values, null, null);
            } else {
                File dir = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS);
                if (!dir.exists() && !dir.mkdirs()) return "Downloads folder is not available";
                File target = new File(dir, safe);
                try (FileOutputStream fos = new FileOutputStream(target)) {
                    fos.write(bytes);
                }
            }
            final String shown = safe;
            activity.runOnUiThread(() ->
                    Toast.makeText(activity, "Saved to Downloads: " + shown, Toast.LENGTH_LONG).show());
            return "ok";
        } catch (Exception e) {
            return e.getMessage() == null ? e.toString() : e.getMessage();
        }
    }
}
