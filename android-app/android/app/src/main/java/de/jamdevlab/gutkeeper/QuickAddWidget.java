package de.jamdevlab.gutkeeper;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.view.View;
import android.widget.RemoteViews;
import java.util.List;

// Widget mit bis zu drei Knöpfen. Es zeigt bewusst keine Einträge: Der Startbildschirm ist für andere sichtbar.
public class QuickAddWidget extends AppWidgetProvider {
    private static final int[] BOX = { R.id.quick1, R.id.quick2, R.id.quick3 };
    private static final int[] ICON = { R.id.quick1_icon, R.id.quick2_icon, R.id.quick3_icon };
    private static final int[] TEXT = { R.id.quick1_text, R.id.quick2_text, R.id.quick3_text };

    @Override
    public void onUpdate(Context c, AppWidgetManager m, int[] ids) { m.updateAppWidget(ids, views(c)); }

    static void updateAll(Context c) {
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        if (m == null) return; // Geräte ohne Widgets
        int[] ids = m.getAppWidgetIds(new ComponentName(c, QuickAddWidget.class));
        if (ids.length > 0) m.updateAppWidget(ids, views(c));
    }

    private static RemoteViews views(Context c) {
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget_quickadd);
        List<QuickAdd.Item> items = QuickAdd.items(c);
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
