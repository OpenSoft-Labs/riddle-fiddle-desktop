# Desktop changelog

## v0.3.4
- Same as 0.3.3 (updates now come from the OpenSoft Labs release page), re-published with the macOS installer included.

## v0.3.3
- Updates now come from the new OpenSoft Labs release page (github.com/OpenSoft-Labs/riddle-fiddle-desktop). Nothing else changes.

## v0.3.2
- The daily riddle now has a difficulty badge (Easy, Medium, Hard), and long riddles use a smaller, easier-to-read layout.
- The Archive can be filtered by difficulty and by standard, logic or multiple-choice riddles.
- Accounts: suspended or banned accounts see a restriction page (with an appeal form) on the website and in the app.
- Staff get a new Administration dashboard (users, moderation, riddles, avatars, appeals, audit log) under Account.
- These features come from the live site; this release just keeps the app's version in step.

## v0.3.1
- The View menu now lists the same links, in the same order, as the website's toolbar (Today's challenge, Archive, Submit,
  Leaderboard, About, Account), with Ctrl/Cmd+1-6. It reads them from the live site, so they stay in step automatically.
- Light/dark theme is shared: the theme you pick on the website is also used by the Settings, About and Setup windows.
- Website: long-answer riddles are offered as multiple choice; every page now has the same toolbar and theme.

## v0.3.0
- Fixed: the Daily Challenge riddle could change in the middle of the day when riddles were added, so a riddle you had
  already solved was replaced by a new one that earned no points. The riddle is now chosen once per day on the server.
- Includes the leaderboard score fix from 0.2.10, custom avatars and CEO Cat. (The app shows the live website, so these
  are already live for everyone; this release keeps the app's version in step.)

## v0.2.10
- Fixed: a Daily Challenge solve could be saved to your progress without reaching the leaderboard, and the page then said
  "already solved" without retrying. The leaderboard score is now re-posted when you open the Daily Challenge (the website
  fix is live for everyone; this release just keeps the app's version in step).

## v0.2.9
- The shared website now refreshes avatars, moderation status and leaderboard images automatically while visible and on return.
- Preset saves respect profile permissions. Admin decisions reconcile uncertain responses and the queue avoids duplicate rows.
- Help links use the OpenSoft-Labs repository. The updater and single-instance handling are unchanged.

## v0.2.8
- Matches the website's new profile avatars: the **CEO Cat** preset and custom picture uploads (admin approved) work in the app
  because it shows the live website. Uploading opens the normal system file picker (PNG, JPEG or WebP, up to 2 MB).
- No change to updating or quitting; the single-instance fix from v0.2.7 is unchanged.
- Needs the website update and database migration described in the website README to be live for uploads to work.

## v0.2.7
- Fixed: after an in-app update, many "Riddle Fiddle" processes could pile up and the app would not open. Only one copy
  of the app can run now (a second launch just focuses the open window), and the installer no longer launches the app
  a second time after an update.

## v0.2.6
- Update checks and the Help menu links now use the renamed GitHub repository (`riddle-fiddle`) directly instead of relying
  on GitHub's redirect from the old name.
- The website fix for long sentence-style answers (for example "nowhere") needs no update: the app loads the live site.

## v0.2.5
- Fixed: the Settings, About and Setup windows opened blank in v0.2.3 and v0.2.4. A hardening option
  (`grantFileProtocolExtraPrivileges` off) stopped the app reading its own bundled pages. It is back to the default; all
  other hardening stays (sandbox, context isolation, strict CSP, fuses, IPC sender checks).
- New: an automated test builds the packaged app and checks that those windows render and their scripts run.
- If you are on 0.2.3 or 0.2.4 the in-app update button is unreachable (that is the bug). Install v0.2.5 once by hand.

## v0.2.4
- Renamed to "Riddle Fiddle". The app keeps its existing data folder, so you stay logged in.

## v0.2.3
- Security hardening (Electron 45, sandbox, strict CSP, permission denial, IPC sender checks, https-only external links,
  fuses, isolated session, "Sign out and clear app data").
- Accounts support on the website side. Supersedes v0.2.1.

## v0.2.1
- App icon, guided Windows installer, first-run setup.

## v0.2.0
- In-app updates, Settings and About windows, native menu.
