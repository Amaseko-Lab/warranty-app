package com.amasekolab.warranties;

import android.Manifest;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

/** The page's side of the alerts (see src/native/phone.ts). */
@CapacitorPlugin(name = "Alerts", permissions = { @Permission(alias = "alerts", strings = { Manifest.permission.POST_NOTIFICATIONS }) })
public class AlertsPlugin extends Plugin {
    @Override
    public void load() {
        Alerts.createChannel(getContext());
        openItem(getActivity().getIntent());
    }

    @Override
    protected void handleOnNewIntent(Intent intent) {
        openItem(intent);
    }

    /** An alert was tapped. Kept until the page is ready to listen. */
    private void openItem(Intent intent) {
        String itemId = intent == null ? null : intent.getStringExtra(Alerts.OPEN_ITEM);
        if (itemId == null) return;
        intent.removeExtra(Alerts.OPEN_ITEM);
        notifyListeners("tap", new JSObject().put("itemId", itemId), true);
    }

    @PluginMethod
    public void sync(PluginCall call) {
        JSArray alerts = call.getArray("alerts");
        if (alerts == null) {
            call.reject("No alerts given.");
            return;
        }
        Alerts.replace(getContext(), alerts.toString());
        call.resolve();
    }

    @PluginMethod
    public void status(PluginCall call) {
        answer(call);
    }

    @PluginMethod
    public void request(PluginCall call) {
        if (Alerts.allowed(getContext())) {
            answer(call);
        } else if (Build.VERSION.SDK_INT >= 33 && getPermissionState("alerts") != PermissionState.GRANTED && getPermissionState("alerts") != PermissionState.DENIED) {
            requestPermissionForAlias("alerts", call, "asked");
        } else {
            // Refused before, or switched off: only Android's own page can turn it back on.
            open(new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, getContext().getPackageName()));
            answer(call);
        }
    }

    @PermissionCallback
    private void asked(PluginCall call) {
        answer(call);
    }

    @PluginMethod
    public void test(PluginCall call) {
        Alerts.test(getContext());
        call.resolve();
    }

    /** The app's own page in Android's settings, where every phone maker keeps its battery choices. */
    @PluginMethod
    public void battery(PluginCall call) {
        if (open(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", getContext().getPackageName(), null)))) call.resolve();
        else call.reject("Settings can't be opened.");
    }

    private boolean open(Intent intent) {
        try {
            getActivity().startActivity(intent);
            return true;
        } catch (ActivityNotFoundException e) {
            return false;
        }
    }

    private void answer(PluginCall call) {
        call.resolve(new JSObject().put("granted", Alerts.allowed(getContext())));
    }
}
