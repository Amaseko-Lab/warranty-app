# Covered

An Android app that keeps track of warranties and alerts you before each one ends.
Everything stays on the phone: no account, no server, no tracking.

- Add a warranty by typing its name, the day you bought it and how long it lasts.
- See what ends next, and what ends in the coming twelve months.
- Get alerts 30, 7 and 1 days before the end (you choose), with the app closed and after a restart.
- Keep the receipt photo, serial number and how to claim, if you like.
- Save one backup file and open it on your next phone.

## How it is built

React and TypeScript in a [Capacitor](https://capacitorjs.com) shell.

| Where | What |
| --- | --- |
| `src/domain/` | Dates, warranties, alert planning, backup files. No UI, fully tested. |
| `src/store/` | IndexedDB storage, private to the app |
| `src/ui/`, `src/App.tsx` | Screens |
| `src/native/` | What the app asks of Android |
| `src/preview/` | A web preview with made-up items |
| `android/app/src/main/java/` | Alerts, alarms, saving a file |

```bash
npm ci
npm test                 # unit and screen tests
npm run dev              # the preview in a browser
npm run android:sync     # build the page into android/ (then: cd android && ./gradlew assembleDebug)
```

Use Node 24, JDK 21 and Android SDK platform 36.

## Releases

Add a version heading such as `## 1.0.0` to `CHANGELOG.md` and merge it to `main`. The Release
workflow builds, signs and publishes the APK, and Obtainium offers it as an update.

Signing needs one GitHub Actions secret, `SIGNING_SECRET`: a long random password (at least 24
characters) that the owner also keeps in a password manager. The signing key is worked out from it
each time (`scripts/signing_key.py`), so there is no key file to store or lose. Android only accepts
updates signed with the same key, so the secret must never change. `signing-certificate.sha256`, once
it exists, holds the public fingerprint of the right key, and a release that doesn't match it stops.
