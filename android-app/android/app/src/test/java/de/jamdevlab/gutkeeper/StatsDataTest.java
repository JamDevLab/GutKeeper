package de.jamdevlab.gutkeeper;

import static org.junit.Assert.assertArrayEquals;
import static org.junit.Assert.assertEquals;

import java.util.Date;
import java.util.GregorianCalendar;
import java.util.HashMap;
import java.util.Map;
import org.junit.Test;

public class StatsDataTest {
    private final Map<String, int[]> days = new HashMap<>();
    { days.put("2026-12-26", new int[] { 1, 4 }); days.put("2026-12-31", new int[] { 2, 9 }); days.put("2027-01-01", new int[] { 3, 12 }); }

    private static Date at(int y, int m, int d) { return new GregorianCalendar(y, m - 1, d, 0, 1).getTime(); }

    @Test
    public void weekAcrossNewYear() {
        StatsData s = StatsData.of(days, "2027-01-01 08:15", at(2027, 1, 1));
        assertArrayEquals(new int[] { 1, 0, 0, 0, 0, 2, 3 }, s.perDay);
        assertEquals(3, s.today());
        assertEquals(6 / 7.0, s.average(), 1e-9);
        assertEquals(25 / 6.0, s.consistency(), 1e-9);
        assertEquals("08:15", s.lastTime);
    }

    @Test
    public void nextDayWithoutOpeningTheApp() {
        StatsData s = StatsData.of(days, "", at(2027, 1, 2));
        assertArrayEquals(new int[] { 0, 0, 0, 0, 2, 3, 0 }, s.perDay);
        assertEquals(0, s.today());
        assertEquals("", s.lastDate);
    }
}
