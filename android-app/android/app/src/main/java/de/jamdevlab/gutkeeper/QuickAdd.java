package de.jamdevlab.gutkeeper;

import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

// Gemeinsames für Icon-Menü (QuickAddPlugin) und Widget (QuickAddWidget): welche Eingaben es gibt und wie man sie öffnet.
// Hier gespeichert werden nur Art und Beschriftung der Knöpfe, nie Einträge.
final class QuickAdd {
    static final String EXTRA = "de.jamdevlab.gutkeeper.ADD";
    static final List<String> MODES = Arrays.asList("stool", "food", "med");

    static final String STATS = "stats"; // Statistik-Widget: öffnet den Tab Statistik

    static final class Item {
        final String mode, label;
        Item(String mode, String label) { this.mode = mode; this.label = label; }
    }

    private QuickAdd() {}

    private static SharedPreferences prefs(Context c) { return c.getSharedPreferences("quickadd", Context.MODE_PRIVATE); }

    static void save(Context c, String json) { prefs(c).edit().putString("items", json).apply(); }

    // Vor dem ersten Start der App ist noch nichts gespeichert: dann nur „Stuhl“
    static List<Item> items(Context c) {
        List<Item> out = parse(prefs(c).getString("items", "[]"));
        if (out.isEmpty()) out.add(new Item("stool", c.getString(R.string.quick_stool)));
        return out;
    }

    static List<Item> parse(String json) {
        List<Item> out = new ArrayList<>();
        try {
            JSONArray a = new JSONArray(json);
            for (int i = 0; i < a.length() && out.size() < MODES.size(); i++) {
                JSONObject o = a.getJSONObject(i);
                String mode = o.optString("mode"), label = o.optString("label");
                if (MODES.contains(mode) && !label.isEmpty()) out.add(new Item(mode, label));
            }
        } catch (JSONException e) { out.clear(); }
        return out;
    }

    static int icon(String mode) {
        return "food".equals(mode) ? R.drawable.ic_quick_food : "med".equals(mode) ? R.drawable.ic_quick_med : R.drawable.ic_quick_stool;
    }

    static Intent open(Context c, String mode) {
        return new Intent(c, MainActivity.class).setAction(Intent.ACTION_VIEW).putExtra(EXTRA, mode)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
    }

    // Art aus dem Start-Intent lesen und dort entfernen, damit ein Neuladen der Seite sie nicht noch einmal auslöst
    static String take(Intent i) {
        if (i == null || (i.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0) return null;
        String mode = i.getStringExtra(EXTRA);
        i.removeExtra(EXTRA);
        return mode != null && (MODES.contains(mode) || STATS.equals(mode)) ? mode : null;
    }
}
