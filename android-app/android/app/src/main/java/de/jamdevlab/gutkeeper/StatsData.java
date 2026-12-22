package de.jamdevlab.gutkeeper;

import android.content.Context;
import android.content.SharedPreferences;
import java.text.SimpleDateFormat;
import java.util.Calendar;
import java.util.Date;
import java.util.HashMap;
import java.util.Iterator;
import java.util.Locale;
import java.util.Map;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

// Zahlen für das Statistik-Widget. Die App liefert Tageswerte, „heute“ und die letzten 7 Tage bestimmt erst das Widget:
// So stimmen sie auch, wenn die App am nächsten Tag noch nicht geöffnet war.
final class StatsData {
    static final int DAYS = 7;
    final int[] perDay = new int[DAYS]; // ältester Tag zuerst, der letzte ist heute
    int total, consistencySum;
    String lastDate = "", lastTime = "";

    int today() { return perDay[DAYS - 1]; }
    double average() { return (double) total / DAYS; }
    double consistency() { return total == 0 ? 0 : (double) consistencySum / total; }

    // days: Datum → { Anzahl, Summe der Bristol-Typen }
    static StatsData of(Map<String, int[]> days, String last, Date now) {
        StatsData r = new StatsData();
        for (int i = 0; i < DAYS; i++) {
            int[] d = days.get(ymd(now, i - DAYS + 1));
            if (d == null) continue;
            r.perDay[i] = d[0]; r.total += d[0]; r.consistencySum += d[1];
        }
        String[] p = last.split(" ");
        if (p.length == 2) { r.lastDate = p[0]; r.lastTime = p[1]; }
        return r;
    }

    static String ymd(Date now, int offset) {
        Calendar c = Calendar.getInstance();
        c.setTime(now); c.add(Calendar.DAY_OF_MONTH, offset);
        return new SimpleDateFormat("yyyy-MM-dd", Locale.ROOT).format(c.getTime());
    }

    private static SharedPreferences prefs(Context c) { return c.getSharedPreferences("stats", Context.MODE_PRIVATE); }
    static void save(Context c, String json) { prefs(c).edit().putString("data", json).apply(); }
    static void clear(Context c) { prefs(c).edit().clear().apply(); }

    // null = die App hat noch nichts geliefert
    static StatsData load(Context c) {
        String json = prefs(c).getString("data", null);
        if (json == null) return null;
        try {
            JSONObject o = new JSONObject(json), days = o.getJSONObject("days");
            Map<String, int[]> m = new HashMap<>();
            for (Iterator<String> it = days.keys(); it.hasNext(); ) {
                String k = it.next();
                JSONArray a = days.getJSONArray(k);
                m.put(k, new int[] { a.getInt(0), a.getInt(1) });
            }
            return of(m, o.optString("last"), new Date());
        } catch (JSONException e) { return null; }
    }
}
