package de.jamdevlab.gutkeeper;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.view.View;
import android.widget.RemoteViews;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;

// Widget mit bis zu drei Knöpfen für einen neuen Eintrag; welche, ist je Widget einstellbar (WidgetConfigActivity)
public class QuickAddWidget extends AppWidgetProvider {
    private static final int[] BOX = { R.id.quick1, R.id.quick2, R.id.quick3 };
    private static final int[] ICON = { R.id.quick1_icon, R.id.quick2_icon, R.id.quick3_icon };
    private static final int[] TEXT = { R.id.quick1_text, R.id.quick2_text, R.id.quick3_text };

    @Override
    public void onUpdate(Context c, AppWidgetManager m, int[] ids) { for (int id : ids) m.updateAppWidget(id, views(c, id)); }

    @Override
    public void onDeleted(Context c, int[] ids) { WidgetPrefs.remove(c, ids); }

    static void updateAll(Context c) {
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        if (m == null) return; // Geräte ohne Widgets
        for (int id : m.getAppWidgetIds(new ComponentName(c, QuickAddWidget.class))) m.updateAppWidget(id, views(c, id));
    }

    private static RemoteViews views(Context c, int id) {
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget_quickadd);
        List<QuickAdd.Item> items = QuickAdd.items(c);
        Set<String> show = WidgetPrefs.get(c, id);
        if (show != null) {
            List<QuickAdd.Item> some = new ArrayList<>();
            for (QuickAdd.Item i : items) if (show.contains(i.mode)) some.add(i);
            if (some.isEmpty()) some.add(items.get(0)); // das Gewählte ist in der App inzwischen ausgeschaltet
            items = some;
        }
        for (int i = 0; i < BOX.length; i++) {
            if (i >= items.size()) { v.setViewVisibility(BOX[i], View.GONE); continue; }
            QuickAdd.Item it = items.get(i);
            v.setViewVisibility(BOX[i], View.VISIBLE);
            v.setImageViewResource(ICON[i], QuickAdd.icon(it.mode));
            v.setTextViewText(TEXT[i], it.label);
            // Eigene Nummer je Art: PendingIntents unterscheiden sich nicht durch ihre Extras
            v.setOnClickPendingIntent(BOX[i], PendingIntent.getActivity(c, QuickAdd.MODES.indexOf(it.mode), QuickAdd.open(c, it.mode),
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
        }
        return v;
    }
}
