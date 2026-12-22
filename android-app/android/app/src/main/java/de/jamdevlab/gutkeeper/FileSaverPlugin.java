package de.jamdevlab.gutkeeper;

import android.app.Activity;
import android.content.ContentResolver;
import android.content.Intent;
import android.net.Uri;
import android.provider.DocumentsContract;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileInputStream;
import java.io.InputStream;
import java.io.OutputStream;

// Speichert eine Datei aus dem Zwischenspeicher der App dort, wo der Nutzer es im Android-Dialog „Speichern unter“ wählt (ohne Berechtigung).
// Übergeben wird nur der Dateiname: Android sichert die Parameter beim Wechsel in den Dialog mit, große Inhalte würden die App abstürzen lassen.
@CapacitorPlugin(name = "FileSaver")
public class FileSaverPlugin extends Plugin {
    private File cached(PluginCall call) {
        String name = call.getString("name", "");
        if (name.isEmpty() || name.contains("/") || name.startsWith(".")) return null;
        File f = new File(getContext().getCacheDir(), name);
        return f.isFile() ? f : null;
    }

    @PluginMethod
    public void save(PluginCall call) {
        File f = cached(call);
        if (f == null) { call.reject("file missing"); return; }
        Intent i = new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
            .setType(call.getString("type", "application/octet-stream")).putExtra(Intent.EXTRA_TITLE, f.getName());
        try { startActivityForResult(call, i, "picked"); } catch (RuntimeException e) { call.reject("no save dialog", e); }
    }

    @ActivityCallback
    private void picked(PluginCall call, ActivityResult result) {
        if (call == null) return;
        Uri uri = result.getResultCode() == Activity.RESULT_OK && result.getData() != null ? result.getData().getData() : null;
        File f = cached(call);
        if (uri == null) { if (f != null) f.delete(); call.resolve(new JSObject().put("saved", false)); return; }
        new Thread(() -> {
            ContentResolver cr = getContext().getContentResolver();
            try {
                if (f == null) throw new IllegalStateException("file missing");
                try (InputStream in = new FileInputStream(f); OutputStream out = cr.openOutputStream(uri, "wt")) {
                    if (out == null) throw new IllegalStateException("no stream");
                    byte[] buf = new byte[65536];
                    for (int n; (n = in.read(buf)) > 0; ) out.write(buf, 0, n);
                }
                f.delete();
                call.resolve(new JSObject().put("saved", true));
            } catch (Exception e) {
                try { DocumentsContract.deleteDocument(cr, uri); } catch (Exception ignored) { /* leere Datei bleibt dann liegen */ }
                call.reject("save failed: " + e.getMessage(), e);
            }
        }).start();
    }
}
