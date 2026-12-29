package com.amasekolab.warranties;

import android.Manifest;
import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.os.Build;
import java.util.List;

/**
 * Phone alerts that work with the app closed.
 *
 * The page hands over every alert still to come. They are kept in app-private storage with one
 * system alarm set for the soonest; when it goes off, what is due is shown and the next is set.
 * Android drops alarms on a restart and on an app update, so AlertReceiver sets it again then,
 * and shows anything missed while the phone was off. No server and no network.
 *
 * The alarm is inexact (setAndAllowWhileIdle): Android may hold it back, usually by minutes and
 * at most about an hour. That suits a warranty and needs no extra permission.
 */
final class Alerts {
    static final String CHANNEL = "warranty_alerts";
    static final String FIRE = "com.amasekolab.warranties.ALERT";
    static final String TEST = "com.amasekolab.warranties.TEST_ALERT";
    static final String OPEN_ITEM = "com.amasekolab.warranties.OPEN_ITEM";
    private static final int TEST_ID = 1;
    private static final String PREFS = "alerts";
    private static final String KEY = "queue";

    private Alerts() {}

    private static SharedPreferences prefs(Context context) {
        return context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    static void createChannel(Context context) {
        NotificationChannel channel = new NotificationChannel(CHANNEL, "Warranty alerts", NotificationManager.IMPORTANCE_HIGH);
        channel.setDescription("Before a warranty ends");
        context.getSystemService(NotificationManager.class).createNotificationChannel(channel);
    }

    /** Whether an alert would be seen: Android's permission, the app's switch and the channel's own. */
    static boolean allowed(Context context) {
        if (Build.VERSION.SDK_INT >= 33 && context.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) return false;
        NotificationManager manager = context.getSystemService(NotificationManager.class);
        NotificationChannel channel = manager.getNotificationChannel(CHANNEL);
        return manager.areNotificationsEnabled() && (channel == null || channel.getImportance() != NotificationManager.IMPORTANCE_NONE);
    }

    /** Takes the page's full list. Anything already due but not shown yet (a held-back alarm) is shown first. */
    static synchronized void replace(Context context, String json) {
        wake(context);
        keep(context, AlertQueue.pending(AlertQueue.parse(json), System.currentTimeMillis()));
    }

    /** The alarm went off, or the phone restarted, or the app was updated. */
    static synchronized void wake(Context context) {
        long now = System.currentTimeMillis();
        List<AlertQueue.Entry> stored = AlertQueue.parse(prefs(context).getString(KEY, "[]"));
        for (AlertQueue.Entry e : AlertQueue.due(stored, now)) show(context, AlertQueue.notificationId(e.itemId), e.title, e.body, e.itemId);
        keep(context, AlertQueue.pending(stored, now));
    }

    private static void keep(Context context, List<AlertQueue.Entry> pending) {
        // Written before the alarm is set: the receiver's process can end right after this.
        prefs(context).edit().putString(KEY, AlertQueue.write(pending)).commit();
        AlarmManager alarms = context.getSystemService(AlarmManager.class);
        PendingIntent alarm = broadcast(context, FIRE);
        long next = AlertQueue.nextAt(pending);
        if (next == 0) alarms.cancel(alarm);
        else alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, next, alarm);
    }

    static void test(Context context) {
        context.getSystemService(AlarmManager.class).setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, System.currentTimeMillis() + 10_000, broadcast(context, TEST));
    }

    static void showTest(Context context) {
        show(context, TEST_ID, "Test alert", "Alerts work, even with Covered closed.", null);
    }

    private static PendingIntent broadcast(Context context, String action) {
        return PendingIntent.getBroadcast(context, 0, new Intent(context, AlertReceiver.class).setAction(action), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private static void show(Context context, int id, String title, String body, String itemId) {
        createChannel(context);
        if (!allowed(context)) return;
        Intent open = new Intent(context, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        if (itemId != null) open.putExtra(OPEN_ITEM, itemId);
        Notification notification = new Notification.Builder(context, CHANNEL)
            .setSmallIcon(R.drawable.ic_alert)
            .setColor(context.getColor(R.color.mint))
            .setContentTitle(title)
            .setContentText(body)
            .setStyle(new Notification.BigTextStyle().bigText(body))
            .setContentIntent(PendingIntent.getActivity(context, id, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE))
            .setAutoCancel(true)
            .build();
        context.getSystemService(NotificationManager.class).notify(id, notification);
    }
}
