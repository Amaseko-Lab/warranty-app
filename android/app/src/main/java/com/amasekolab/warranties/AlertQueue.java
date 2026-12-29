package com.amasekolab.warranties;

import java.util.ArrayList;
import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** Which alerts to show now, which to keep, and when to wake next. No Android in here, so plain unit tests cover it. */
final class AlertQueue {
    /** One alert, as planned by src/domain/alerts.ts. */
    static final class Entry {
        final String id;
        final String itemId;
        final long at;
        /** From this moment the alert's words are no longer true. */
        final long until;
        final String title;
        final String body;

        Entry(String id, String itemId, long at, long until, String title, String body) {
            this.id = id;
            this.itemId = itemId;
            this.at = at;
            this.until = until;
            this.title = title;
            this.body = body;
        }
    }

    private AlertQueue() {}

    /** Well-formed entries only; a bad one is skipped, never fatal. */
    static List<Entry> parse(String json) {
        List<Entry> out = new ArrayList<>();
        JSONArray raw;
        try {
            raw = new JSONArray(json);
        } catch (JSONException | NullPointerException e) {
            return out;
        }
        for (int i = 0; i < raw.length(); i++) {
            JSONObject o = raw.optJSONObject(i);
            if (o == null) continue;
            Entry e = new Entry(o.optString("id"), o.optString("itemId"), o.optLong("at"), o.optLong("until"), o.optString("title"), o.optString("body"));
            if (!e.id.isEmpty() && !e.itemId.isEmpty() && !e.title.isEmpty() && e.at > 0 && e.until > e.at) out.add(e);
        }
        return out;
    }

    static String write(Collection<Entry> entries) {
        JSONArray out = new JSONArray();
        for (Entry e : entries) {
            try {
                out.put(new JSONObject().put("id", e.id).put("itemId", e.itemId).put("at", e.at).put("until", e.until).put("title", e.title).put("body", e.body));
            } catch (JSONException ignored) {
                // Only strings and whole numbers go in.
            }
        }
        return out.toString();
    }

    /** Alerts whose time has come and that are still true: the latest for each item, so a phone that was off shows one, not three. */
    static List<Entry> due(List<Entry> entries, long now) {
        Map<String, Entry> latest = new LinkedHashMap<>();
        for (Entry e : entries) {
            if (e.at > now || e.until <= now) continue;
            Entry other = latest.get(e.itemId);
            if (other == null || other.at < e.at) latest.put(e.itemId, e);
        }
        return new ArrayList<>(latest.values());
    }

    static List<Entry> pending(List<Entry> entries, long now) {
        List<Entry> out = new ArrayList<>();
        for (Entry e : entries) if (e.at > now) out.add(e);
        return out;
    }

    /** When to wake next, or 0 when nothing is left. */
    static long nextAt(List<Entry> pending) {
        long next = 0;
        for (Entry e : pending) if (next == 0 || e.at < next) next = e.at;
        return next;
    }

    /** One notification per item: a newer alert for the same thing replaces the older one. Never 1, the test alert's. */
    static int notificationId(String itemId) {
        return 1_000 + (itemId.hashCode() & 0x3FFF_FFFF);
    }
}
