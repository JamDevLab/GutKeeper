package de.jamdevlab.gutkeeper;

import android.content.Context;
import android.content.SharedPreferences;
import java.util.Arrays;
import java.util.LinkedHashSet;
import java.util.Set;

// Einstellungen je Widget (was es zeigt), unter seiner Android-Nummer
final class WidgetPrefs {
    private WidgetPrefs() {}

    private static SharedPreferences prefs(Context c) { return c.getSharedPreferences("widgets", Context.MODE_PRIVATE); }

    // null = noch nie eingestellt
    static Set<String> get(Context c, int id) {
        String s = prefs(c).getString("show" + id, null);
        return s == null ? null : new LinkedHashSet<>(Arrays.asList(s.split(",")));
    }

    static void set(Context c, int id, Set<String> show) { prefs(c).edit().putString("show" + id, String.join(",", show)).apply(); }

    static void remove(Context c, int[] ids) {
        SharedPreferences.Editor e = prefs(c).edit();
        for (int id : ids) e.remove("show" + id);
        e.apply();
    }
}
