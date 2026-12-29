# For coding agents

- **Secrets:** never commit, paste or print a key, token, password or signing keystore. They live only in
  GitHub Actions secrets. No real receipts, backups or warranty data either: use made-up items.
- **Dates** are calendar days as `YYYY-MM-DD` strings (`src/domain/dates.ts`). Never build one from a local
  `Date` with `toISOString()`: in Singapore that is a day off before 8 AM.
- **Stored data:** changing the shape of an item, the settings or a backup file needs a migration, a new
  backup `format`, and a test that old data still opens.
- **Alerts** must keep working with the app closed, after a restart and after an update. Their words use
  absolute dates, so a late alert is still right.
- **Look:** liquid glass, tokens at the top of `src/ui/app.css`. Only floating controls and the main panel filter their backdrop (`src/ui/glass.tsx`);
  reading surfaces are plain translucent. Text at least 6.5:1 on the light behind it, never pure white; no text under 15px, 48px targets.
  Settings > Lighter glass (`data-glass="light"`) drops every backdrop filter for slow phones; keep it working with any new glass.
  The background picture comes from `src/ui/art/dusk.py`, which caps its brightness for that contrast.
- Run `npm run typecheck` and `npm test` before every push. A release happens only when the owner asks.
