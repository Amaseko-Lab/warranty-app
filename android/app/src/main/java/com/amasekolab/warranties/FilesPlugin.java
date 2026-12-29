package com.amasekolab.warranties;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;

/**
 * Saves the backup where the person picks, through Android's own "Save to" screen.
 * The page sends the text in pieces to a private temporary file first: with photos it is too
 * large to keep in one pending call, which Android would write into the activity's saved state.
 */
@CapacitorPlugin(name = "Files")
public class FilesPlugin extends Plugin {
    private File draft() {
        return new File(getContext().getCacheDir(), "backup.json");
    }

    @PluginMethod
    public void begin(PluginCall call) {
        write(call, "", false);
    }

    @PluginMethod
    public void append(PluginCall call) {
        write(call, call.getString("text", ""), true);
    }

    private void write(PluginCall call, String text, boolean add) {
        try (OutputStream out = new FileOutputStream(draft(), add)) {
            out.write(text.getBytes(StandardCharsets.UTF_8));
        } catch (IOException e) {
            call.reject("The backup couldn't be prepared.");
            return;
        }
        call.resolve();
    }

    @PluginMethod
    public void save(PluginCall call) {
        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("application/json").putExtra(Intent.EXTRA_TITLE, call.getString("name", "covered-backup.json"));
        try {
            startActivityForResult(call, intent, "picked");
        } catch (ActivityNotFoundException e) {
            call.reject("This phone has no place to save files.");
        }
    }

    @ActivityCallback
    private void picked(PluginCall call, ActivityResult result) {
        if (call == null) return;
        Uri uri = result.getResultCode() == Activity.RESULT_OK && result.getData() != null ? result.getData().getData() : null;
        if (uri == null) {
            draft().delete();
            call.resolve(new JSObject().put("saved", false));
            return;
        }
        new Thread(() -> {
            // "wt" empties the file first, so saving over a longer one leaves nothing behind.
            try (OutputStream out = getContext().getContentResolver().openOutputStream(uri, "wt")) {
                if (out == null) throw new IOException("no stream");
                Files.copy(draft().toPath(), out);
                out.flush();
                call.resolve(new JSObject().put("saved", true));
            } catch (IOException | RuntimeException e) {
                call.reject("The backup couldn't be saved.");
            } finally {
                draft().delete();
            }
        }).start();
    }
}
