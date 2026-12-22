package de.jamdevlab.gutkeeper;

import android.content.Context;
import android.content.Intent;
import android.content.pm.ShortcutInfo;
import android.content.pm.ShortcutManager;
import android.graphics.drawable.Icon;
import android.os.Build;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.ArrayList;
import java.util.List;

// Icon-Menü (langer Druck auf das App-Icon) und Widgets. Die Einträge setzt die App selbst (statt fest in shortcuts.xml),
// weil sie von Sprache und eingeschalteten Bereichen abhängen. Gegenstück: public/js/quickadd.js
@CapacitorPlugin(name = "QuickAdd")
public class QuickAddPlugin extends Plugin {
    @PluginMethod
    public void configure(PluginCall call) {
        JSArray items = call.getArray("items");
        if (items == null) { call.reject("items missing"); return; }
        Context c = getContext();
        QuickAdd.save(c, items.toString());
        QuickAddWidget.updateAll(c);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N_MR1) shortcuts(c);
        call.resolve();
    }

    // Zahlen für das Statistik-Widget. Ohne ein solches Widget wird nichts gespeichert.
    @PluginMethod
    public void stats(PluginCall call) {
        Context c = getContext();
        if (StatsWidget.ids(c).length == 0) StatsData.clear(c);
        else { StatsData.save(c, call.getData().toString()); StatsWidget.updateAll(c); }
        call.resolve();
    }

    private void shortcuts(Context c) {
        ShortcutManager sm = c.getSystemService(ShortcutManager.class);
        if (sm == null) return;
        List<ShortcutInfo> list = new ArrayList<>();
        int rank = 0;
        for (QuickAdd.Item i : QuickAdd.items(c)) {
            list.add(new ShortcutInfo.Builder(c, i.mode).setShortLabel(i.label).setRank(rank++)
                .setIcon(Icon.createWithResource(c, QuickAdd.icon(i.mode))).setIntent(QuickAdd.open(c, i.mode)).build());
        }
        // Während das App-Icon gewechselt wird, kennt Android kurz keine Startseite: dann beim nächsten Start
        try { sm.setDynamicShortcuts(list); } catch (IllegalStateException | IllegalArgumentException e) { /* siehe oben */ }
    }

    // App wurde über Menü oder Widget gestartet: welche Eingabe?
    @PluginMethod
    public void take(PluginCall call) {
        JSObject r = new JSObject();
        String mode = QuickAdd.take(getActivity().getIntent());
        if (mode != null) r.put("mode", mode);
        call.resolve(r);
    }

    // App läuft schon
    @Override
    protected void handleOnNewIntent(Intent intent) {
        super.handleOnNewIntent(intent);
        String mode = QuickAdd.take(intent);
        if (mode != null) notifyListeners("add", new JSObject().put("mode", mode), true);
    }
}
