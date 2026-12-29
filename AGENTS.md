# For coding agents

- **Secrets:** never commit, paste or print a key, token, password or signing keystore. They live only in
  GitHub Actions secrets. No real receipts, backups or warranty data either: use made-up items.
- **Dates** are calendar days as `YYYY-MM-DD` strings (`src/domain/dates.ts`). Never build one from a local
  `Date` with `toISOString()`: in Singapore that is a day off before 8 AM.
- **Stored data:** changing the shape of an item, the settings or a backup file needs a migration, a new
  backup `format`, and a test that old data still opens.
- **Alerts** must keep working with the app closed, after a restart and after an update. Their words use
  absolute dates, so a late alert is still right.
- **Look:** tokens at the top of `src/ui/app.css`. High contrast but not stark, no text under 15px, 48px targets.
- Run `npm run typecheck` and `npm test` before every push. A release happens only when the owner asks.
