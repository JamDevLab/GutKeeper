package de.jamdevlab.gutkeeper;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.RectF;
import android.os.Bundle;
import android.view.View;
import android.widget.RemoteViews;
import java.text.DateFormatSymbols;
import java.text.SimpleDateFormat;
import java.util.Arrays;
import java.util.Calendar;
import java.util.Date;
import java.util.LinkedHashSet;
import java.util.Locale;
import java.util.Set;

// Statistik-Widget. Es zeigt Gesundheitsdaten offen auf dem Startbildschirm; darauf weist die Einstellung beim Hinzufügen hin (WidgetConfigActivity).
public class StatsWidget extends AppWidgetProvider {
    static final Set<String> DEFAULT = new LinkedHashSet<>(Arrays.asList("today", "average", "last", "chart"));
    private static final String REFRESH = "de.jamdevlab.gutkeeper.STATS_REFRESH";

    @Override
    public void onReceive(Context c, Intent i) {
        if (REFRESH.equals(i.getAction())) updateAll(c); else super.onReceive(c, i);
    }

    @Override
    public void onUpdate(Context c, AppWidgetManager m, int[] ids) { for (int id : ids) update(c, m, id); atMidnight(c); }

    @Override
    public void onAppWidgetOptionsChanged(Context c, AppWidgetManager m, int id, Bundle o) { update(c, m, id); }

    @Override
    public void onDeleted(Context c, int[] ids) { WidgetPrefs.remove(c, ids); }

    @Override
    public void onDisabled(Context c) { StatsData.clear(c); } // letztes Statistik-Widget entfernt: Zahlen löschen

    static int[] ids(Context c) {
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        return m == null ? new int[0] : m.getAppWidgetIds(new ComponentName(c, StatsWidget.class));
    }

    static void updateAll(Context c) {
        int[] ids = ids(c);
        if (ids.length == 0) return;
        for (int id : ids) update(c, AppWidgetManager.getInstance(c), id);
        atMidnight(c);
    }

    // Kurz nach Mitternacht neu zeichnen („heute“ wechselt). RTC ohne Aufwecken: kommt erst, wenn das Gerät ohnehin wach ist.
    private static void atMidnight(Context c) {
        AlarmManager am = c.getSystemService(AlarmManager.class);
        if (am == null) return;
        Calendar t = Calendar.getInstance();
        t.add(Calendar.DAY_OF_MONTH, 1);
        t.set(Calendar.HOUR_OF_DAY, 0); t.set(Calendar.MINUTE, 1); t.set(Calendar.SECOND, 0);
        am.set(AlarmManager.RTC, t.getTimeInMillis(), PendingIntent.getBroadcast(c, 0, new Intent(c, StatsWidget.class).setAction(REFRESH),
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
    }

    static void update(Context c, AppWidgetManager m, int id) {
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget_stats);
        v.setOnClickPendingIntent(R.id.stats_root, PendingIntent.getActivity(c, QuickAdd.MODES.size(), QuickAdd.open(c, QuickAdd.STATS),
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
        Set<String> show = WidgetPrefs.get(c, id);
        if (show == null) show = DEFAULT;
        StatsData d = StatsData.load(c);
        v.setViewVisibility(R.id.stats_empty, d == null ? View.VISIBLE : View.GONE);
        boolean figures = false;
        if (d != null) {
            Locale l = Locale.getDefault();
            Date now = new Date();
            boolean isToday = d.lastDate.equals(StatsData.ymd(now, 0)), isYesterday = d.lastDate.equals(StatsData.ymd(now, -1));
            figures = figure(v, R.id.stats_today, R.id.stats_today_value, show.contains("today"), String.valueOf(d.today()))
                | figure(v, R.id.stats_average, R.id.stats_average_value, show.contains("average"), String.format(l, "%.1f", d.average()))
                | figure(v, R.id.stats_consistency, R.id.stats_consistency_value, show.contains("consistency"), d.total == 0 ? "–" : String.format(l, "%.1f", d.consistency()))
                | figure(v, R.id.stats_last, R.id.stats_last_value, show.contains("last"), d.lastDate.isEmpty() ? "–" : isToday || isYesterday ? d.lastTime : shortDate(d.lastDate, l));
            v.setTextViewText(R.id.stats_last_label, c.getString(isToday ? R.string.stats_last_today : isYesterday ? R.string.stats_last_yesterday : R.string.stats_last));
        }
        v.setViewVisibility(R.id.stats_figures, figures ? View.VISIBLE : View.GONE);
        boolean chart = d != null && show.contains("chart");
        v.setViewVisibility(R.id.stats_chart, chart ? View.VISIBLE : View.GONE);
        if (chart) {
            Bundle o = m.getAppWidgetOptions(id);
            int w = o.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 250) - 24, h = o.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, 110) - (figures ? 66 : 20);
            v.setImageViewBitmap(R.id.stats_chart, chart(c, d, Math.max(80, Math.min(w, 500)), Math.max(36, Math.min(h, 240))));
            v.setContentDescription(R.id.stats_chart, c.getString(R.string.stats_chart) + ": " + Arrays.toString(d.perDay));
        }
        m.updateAppWidget(id, v);
    }

    private static boolean figure(RemoteViews v, int box, int value, boolean on, String text) {
        v.setViewVisibility(box, on ? View.VISIBLE : View.GONE);
        v.setTextViewText(value, text);
        return on;
    }

    private static String shortDate(String ymd, Locale l) {
        try {
            return new SimpleDateFormat(android.text.format.DateFormat.getBestDateTimePattern(l, "dMM"), l).format(new SimpleDateFormat("yyyy-MM-dd", Locale.ROOT).parse(ymd));
        } catch (java.text.ParseException e) { return "–"; }
    }

    // Balken einfarbig weiß; die Farbe kommt aus dem Layout (tint) und folgt so Hell/Dunkel ohne Neuzeichnen
    private static Bitmap chart(Context c, StatsData d, int wDp, int hDp) {
        float px = Math.min(c.getResources().getDisplayMetrics().density, 3f), w = wDp * px, h = hDp * px, text = 11 * px, col = w / StatsData.DAYS;
        Bitmap b = Bitmap.createBitmap(Math.round(w), Math.round(h), Bitmap.Config.ARGB_8888);
        Canvas g = new Canvas(b);
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        p.setColor(Color.WHITE); p.setTextAlign(Paint.Align.CENTER); p.setTextSize(text);
        int max = 1;
        for (int n : d.perDay) max = Math.max(max, n);
        String[] names = DateFormatSymbols.getInstance().getShortWeekdays();
        Calendar day = Calendar.getInstance();
        day.add(Calendar.DAY_OF_MONTH, 1 - StatsData.DAYS);
        float base = h - text * 1.5f, room = base - text * 1.4f, bar = Math.min(col * .6f, 26 * px);
        for (int i = 0; i < StatsData.DAYS; i++, day.add(Calendar.DAY_OF_MONTH, 1)) {
            int n = d.perDay[i];
            float x = col * (i + .5f), top = base - (n == 0 ? 2 * px : room * n / max);
            p.setAlpha(n == 0 ? 90 : 255);
            g.drawRoundRect(new RectF(x - bar / 2, top, x + bar / 2, base), 3 * px, 3 * px, p);
            if (n > 0) g.drawText(String.valueOf(n), x, top - 3 * px, p);
            p.setAlpha(i == StatsData.DAYS - 1 ? 255 : 170);
            String name = names[day.get(Calendar.DAY_OF_WEEK)];
            g.drawText(name.substring(0, Math.min(2, name.length())), x, h - text * .25f, p);
        }
        return b;
    }
}
