package com.amasekolab.warranties;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Woken by the app's own alarm, and by Android after a restart or an app update. */
public class AlertReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        String action = intent.getAction();
        if (Alerts.TEST.equals(action)) Alerts.showTest(context);
        else if (Alerts.FIRE.equals(action) || Intent.ACTION_BOOT_COMPLETED.equals(action) || Intent.ACTION_MY_PACKAGE_REPLACED.equals(action)) Alerts.wake(context);
    }
}
