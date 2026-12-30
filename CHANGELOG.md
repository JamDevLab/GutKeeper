# Changelog

**English** · [Deutsch](CHANGELOG.de.md)

## 1.3.2

- **Several tabs:** two open tabs of the app could overwrite each other's entries. They now pass every change on to each other.
- **Changing accounts:** if another account signed in in a second tab, the first tab could send its entries to that account. It now reloads instead.
- **Entries after a slow start:** if the encrypted storage did not respond in time, the app used the browser's normal storage, and those entries were missing at the next start. They are now moved over, and the readable copy is deleted.
- **Deleting all data:** entries could come back if a sync was still running.
- **End-to-end encryption turned off by the server:** this device now asks before it sends readable entries. Until you agree, it does not sync.
- **Slow connections:** the first sync and large syncs have 60 seconds instead of 8.
- **Restoring a server backup:** large backups no longer end with a wrong error message, and errors name the cause. Accounts that contain only food or medication can be restored too.
- **Disconnecting from the server:** "Download everything from the server" is no longer possible in offline mode, because older entries would be missing without notice.
- **Backup reminder:** it also appears when only food or medication has been logged.
- **Import:** dates that do not exist, such as 30 February, are rejected.
- **Recap:** the bars were off by one day after the switch to daylight saving time.
- **Lock screen:** the app behind it can no longer be reached with the Tab key or a screen reader.
- **Server security:** with some reverse proxies, a forged `X-Real-IP` header could get past the private network check. If `X-Real-IP` and `X-Forwarded-For` disagree, the public address now counts. Unencrypted leftovers of interrupted backups are removed at startup.

## 1.3.1

- **Reverse proxy:** with `TRUST_PROXY=1`, a visitor could pretend to be on the home network if the proxy passed on their `X-Real-IP` header, and so get around the network check and the login lock. The address the proxy adds to `X-Forwarded-For` now comes first. If your proxy sets only `X-Real-IP`, make it remove or overwrite `X-Forwarded-For`.
- **Connecting to a server:** entries older than the storage period of the device could be deleted before they were uploaded, for example after disconnecting and connecting again. They are now uploaded first.
- **Device clock running slow:** a change made on a device whose clock was behind another one could be lost. The latest change now always wins.
- **Turning end-to-end encryption on or off:** entries deleted before that stayed visible on other devices. The other devices now load everything again.
- **Automatic backups:** they also run when only food or medication has been logged. Encrypted server backups appear in the list only once they are complete.

## 1.3.0

Update the server and all devices before you turn on medication or settings sync. Older versions show medication as food.

- **Medication** (optional, off by default): log what you took and the dose, with suggestions and pinned entries. It has its own view in the history, appears before a stool entry in the detail view and can go into the PDF report. JSON backups include it, and there is a separate CSV file.
- **Settings sync** (optional, off by default): share tags, pinned entries, view settings, the note for the doctor and the PDF details between the devices of an account. With end-to-end encryption this data is encrypted too. PIN, fingerprint, backup password, appearance and language stay on the device.
- **Android widgets:** "New entry" has buttons for stool, food and medication; you choose per widget which ones it shows. "Statistics" shows today, the average per day, the last bowel movement, the average consistency and the past 7 days as bars, also your choice. These numbers are visible on the home screen even with the app lock on; the widget tells you when you add it. To change a widget later, press and hold it (Android 9 or newer).
- **Icon menu:** press and hold the app icon to start an entry right away, also in the installed web app (where the system supports it).
- **Saving files in the Android app:** exports, PDF reports and server backups can now be saved to a folder of your choice. Before, only the share menu opened. A canceled export no longer counts as a backup for the reminder.
- **Dialogs:** a dialog that opened right after another one could close again immediately.
- **First-run dialog:** a short overview of the app, importing a backup or connecting to a server right away, food and medication in one step, and a progress bar. You can open it again under *Settings → About*.
- **Typing is no longer interrupted:** a background sync could close the keyboard while you were writing a note or searching.
- **Signing out of a server with several accounts** (Android and serverless app): tags, pinned food and the note for the doctor are kept when you disconnect.

## 1.2.1

Security and bug fixes. Updating is recommended if you use GutKeeper over http or with end-to-end encryption.

- **Protection against other web apps on the same host:** over plain http, a page on another port of the same host could send write requests with your sign-in, including "delete all data". The server now also checks the `Origin` header. If your reverse proxy serves GutKeeper over http and saving fails after the update, make it pass on the Host header including the port (nginx: `proxy_set_header Host $http_host;`).
- **Turning end-to-end encryption on or off:** if another device was syncing at that moment, an entry could end up unencrypted in the encrypted account, or a change could be lost. The server now detects both. If something changed in the meantime, the app asks you to try again.
- **Restoring a backup:** the encryption mode is checked again right before the data is replaced.
- **Failed sign-ins:** the list of failed attempts has a size limit, so changing user names cannot fill up the memory.

## 1.2.0

- **History header:** period and view (stool / both / food) are now pills in one row; each opens a picker from the bottom. The magnifier opens the food search in a second row and shows an up arrow while it is open. The time window for bowel movements after a food (12, 24 or 48 h) is chosen in its own picker instead of the system menu.
- **History shows entries only:** the year overview with heatmap is gone from the history; for a whole year the history lists the entries, the analysis lives in Statistics.
- **Statistics:** the average consistency chart labels all seven types on its axis.
- **Recap image "Overview with scale":** dates under the bars, and fewer numbers on the left scale so they do not crowd.
- **Android build tools:** updated Capacitor build dependencies (`tar`, `cross-spawn`, `minimatch`) to versions without known vulnerabilities; the Capacitor CLI is now a development dependency. These tools only run while building the APK and are not part of the app.

## 1.1.0

- **Food search in the history:** a magnifier next to Stool / Both / Food opens a search field. It finds food entries by text and also matches German spellings without umlauts (kaese, strasse). In "Both" it also shows the bowel movements in the 12, 24 or 48 hours after the matching food.
- **Notes for the doctor:** a notes field on the PDF report page for questions to bring to the next appointment. It is saved automatically, encrypted and only on this device, and never exported or synced. When you create the report, you choose whether the notes go on page 1.
- **Auto-backup password** (Android app): "Show password" shows the current password of the automatic backup, after PIN or fingerprint if the app lock is on. Passwords set before this version cannot be shown.
- **Start screen:** the same colors from the splash screen to the app, no white flash.
- **Languages:** unknown browser languages get English. A new language needs only a translation file (see docs/DEVELOPMENT).
- **Server:** clear bilingual messages with a `chown` hint when the data or backup folder is not writable, instead of a stack trace; a failed automatic backup is logged once a day.
- **Test builds:** a debug APK installs next to the release app as "GutKeeper Dev" and keeps its auto-backups in its own folder.

## 1.0.0

First release.

- **Logging** in seconds on one screen: consistency (Bristol scale), urgency, amount, color, pain, blood, mucus, gas and a note with editable tags; optional **food** with meal, suggestions and pinned foods. No entries in the future.
- **History** with filters, **year overview** and **statistics:** key figures compared with the previous period, share of normal stools (type 3–4), an expandable "Notable entries" tile that jumps to the filtered history, stools per day/week, average consistency over time, time of day, weekday and calendar. Tapping the already open History or Statistics tab scrolls to the top. **Share a recap:** an image of the last 7 days, the last month, the last year (52 full weeks; each up to yesterday so only completed days count) or a custom period, in five designs you can swipe through (overview, overview with scale, shapes, time of day, calendar), to share or save as an image. The image leaves out blood, mucus, pain, color, food and notes.
- **PDF report** generated in the browser: the same analyses in every size, entries short (notable ones only), normal or detailed; optional name and date of birth, food, black and white, and password protection (AES-256).
- **Offline first** with sync between several devices; older entries are loaded live from the server when needed.
- **Sign-in and security:** server password with a one-time code during setup, optional multiple accounts (admin, temporary passwords, delete account), app lock with PIN and fingerprint/face, encrypted device storage and optional end-to-end encryption. Protection against DNS rebinding, private networks only, rate limiting against password guessing.
- **Backups:** daily server backups (optionally encrypted), JSON/CSV export and import with preview, export with password, backup reminder; in the Android app an automatic backup to the Documents folder (optionally with password).
- **Works without a server** as a web app or **Android app (APK)**; the app can connect to a server (also over http on the home network). In the Android app you can switch the home screen icon.
- **Eight built-in icons** (`APP_ICON`): Bristol, ring, guard, crest, classic, shield, list and diary, all on Bristol green; guard, crest, shield, list and diary reveal nothing on the home screen. All of them can be switched in the Android app.
- **Guided first-run dialog** (turn off with `ONBOARDING=0`).
- **Settings in `data/settings.json`:** meal times, number of food suggestions, shades of the stool colors, default note tags and pinned foods.
- **English and German**, light/dark mode, adapted layout for tablet and desktop.
- **Operation:** Docker image for amd64 and arm64 on ghcr.io (hardened container), a short `docker-compose.yml` with the main settings and templates in `compose/` (including one with all options), server log and admin CLI in German and English, tools to build the serverless version and the APK, tests for server, encryption and interface.
- **Documentation** in English and German: a short README, details in `docs/` (installation, configuration, data and security, development).
