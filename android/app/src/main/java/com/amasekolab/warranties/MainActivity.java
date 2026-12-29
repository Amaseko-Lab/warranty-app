package com.amasekolab.warranties;

import android.os.Bundle;
import android.os.Environment;
import android.view.View;
import android.webkit.WebView;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;
import java.io.File;

public class MainActivity extends BridgeActivity {
    /** The page answers true when it used the press: it closed a screen or asked about unsaved changes (src/App.tsx). */
    private static final String ASK_PAGE = "(function(){try{return !!(window.__coveredBack&&window.__coveredBack())}catch(e){return false}})()";

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(AlertsPlugin.class);
        registerPlugin(FilesPlugin.class);
        super.onCreate(savedInstanceState);
        if (savedInstanceState == null) clearCameraLeftovers();

        WebView page = getBridge().getWebView();
        page.setOverScrollMode(View.OVER_SCROLL_NEVER);
        page.setVerticalScrollBarEnabled(false);
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                page.evaluateJavascript(ASK_PAGE, used -> {
                    if (!"true".equals(used)) moveTaskToBack(true);
                });
            }
        });
    }

    /** The camera saves full-size photos here before the page shrinks and keeps its own copy. */
    private void clearCameraLeftovers() {
        File folder = getExternalFilesDir(Environment.DIRECTORY_PICTURES);
        File[] photos = folder == null ? null : folder.listFiles();
        if (photos != null) for (File photo : photos) photo.delete();
    }
}
