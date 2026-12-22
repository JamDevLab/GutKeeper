package de.jamdevlab.gutkeeper;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProviderInfo;
import android.content.Intent;
import android.os.Bundle;
import android.widget.Button;
import android.widget.CheckBox;
import android.widget.LinearLayout;
import android.widget.TextView;
import androidx.appcompat.app.AppCompatActivity;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.Map;
import java.util.Set;

// Einstellungen eines Widgets: beim Hinzufügen und später über langes Drücken auf das Widget (ab Android 9)
public class WidgetConfigActivity extends AppCompatActivity {
    private final Map<String, CheckBox> boxes = new LinkedHashMap<>();

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        int id = getIntent().getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, AppWidgetManager.INVALID_APPWIDGET_ID);
        Intent result = new Intent().putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, id);
        setResult(RESULT_CANCELED, result); // „Zurück“ beim Hinzufügen: kein Widget
        AppWidgetManager m = AppWidgetManager.getInstance(this);
        AppWidgetProviderInfo info = m == null ? null : m.getAppWidgetInfo(id);
        if (info == null || !getPackageName().equals(info.provider.getPackageName())) { finish(); return; }
        boolean stats = info.provider.getClassName().equals(StatsWidget.class.getName());

        setTitle(stats ? R.string.stats_name : R.string.quick_name);
        setContentView(R.layout.widget_config);
        ((TextView) findViewById(R.id.config_text)).setText(stats ? R.string.stats_config : R.string.quick_config);
        Set<String> show = WidgetPrefs.get(this, id);
        if (stats) {
            if (show == null) show = StatsWidget.DEFAULT;
            add("today", getString(R.string.stats_opt_today), show);
            add("average", getString(R.string.stats_opt_average), show);
            add("last", getString(R.string.stats_opt_last), show);
            add("consistency", getString(R.string.stats_opt_consistency), show);
            add("chart", getString(R.string.stats_chart), show);
        } else for (QuickAdd.Item i : QuickAdd.items(this)) add(i.mode, i.label, show);

        Button save = findViewById(R.id.config_save);
        save.setOnClickListener((v) -> {
            Set<String> on = new LinkedHashSet<>();
            for (Map.Entry<String, CheckBox> e : boxes.entrySet()) if (e.getValue().isChecked()) on.add(e.getKey());
            WidgetPrefs.set(this, id, on);
            if (stats) StatsWidget.updateAll(this); else QuickAddWidget.updateAll(this);
            setResult(RESULT_OK, result);
            finish();
        });
    }

    private void add(String key, String label, Set<String> show) {
        CheckBox b = new CheckBox(this);
        b.setText(label);
        b.setMinHeight(Math.round(48 * getResources().getDisplayMetrics().density));
        b.setChecked(show == null || show.contains(key));
        b.setOnCheckedChangeListener((v, on) -> { // mindestens eines muss an sein
            boolean any = false;
            for (CheckBox x : boxes.values()) any |= x.isChecked();
            findViewById(R.id.config_save).setEnabled(any);
        });
        boxes.put(key, b);
        ((LinearLayout) findViewById(R.id.config_list)).addView(b);
    }
}
