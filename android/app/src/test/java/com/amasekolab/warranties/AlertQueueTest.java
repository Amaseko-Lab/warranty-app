package com.amasekolab.warranties;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNotEquals;
import static org.junit.Assert.assertTrue;

import com.amasekolab.warranties.AlertQueue.Entry;
import java.util.ArrayList;
import java.util.List;
import org.junit.Test;

public class AlertQueueTest {
    private static Entry entry(String id, String item, long at, long until) {
        return new Entry(id, item, at, until, item + " ends", "Check it");
    }

    private static String ids(List<Entry> entries) {
        List<String> ids = new ArrayList<>();
        for (Entry e : entries) ids.add(e.id);
        return String.join(",", ids);
    }

    private final List<Entry> three = List.of(entry("a:30", "a", 100, 1000), entry("a:7", "a", 700, 1000), entry("a:1", "a", 900, 1000), entry("b:7", "b", 650, 950));

    @Test
    public void survivesBeingStored() {
        List<Entry> back = AlertQueue.parse(AlertQueue.write(three));
        assertEquals("a:30,a:7,a:1,b:7", ids(back));
        assertEquals("a ends", back.get(0).title);
        assertEquals(1000, back.get(0).until);
    }

    @Test
    public void skipsDamagedEntries() {
        assertTrue(AlertQueue.parse(null).isEmpty());
        assertTrue(AlertQueue.parse("nope").isEmpty());
        assertEquals("ok", ids(AlertQueue.parse("[1,{},{\"id\":\"x\",\"itemId\":\"x\",\"title\":\"t\",\"at\":5,\"until\":5},{\"id\":\"ok\",\"itemId\":\"x\",\"title\":\"t\",\"at\":5,\"until\":6}]")));
    }

    @Test
    public void showsOnlyTheLatestMissedAlertPerItem() {
        assertEquals("a:7,b:7", ids(AlertQueue.due(three, 800)));
        assertEquals("a:1,b:7", ids(AlertQueue.due(three, 900)));
    }

    @Test
    public void dropsAlertsThatAreNoLongerTrue() {
        assertEquals("a:1", ids(AlertQueue.due(three, 960)));
        assertEquals("", ids(AlertQueue.due(three, 1000)));
    }

    @Test
    public void wakesForTheSoonestLeft() {
        assertEquals(100, AlertQueue.nextAt(AlertQueue.pending(three, 99)));
        assertEquals(650, AlertQueue.nextAt(AlertQueue.pending(three, 100)));
        assertEquals(0, AlertQueue.nextAt(AlertQueue.pending(three, 900)));
    }

    @Test
    public void neverUsesTheTestAlertsNumber() {
        assertTrue(AlertQueue.notificationId("a") >= 1000);
        assertNotEquals(AlertQueue.notificationId("a"), AlertQueue.notificationId("b"));
    }
}
