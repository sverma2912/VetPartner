# Deep links

PawPortal uses the custom scheme `pawportal://` (set by `"scheme"` in `app.json`).
Expo Router turns every file in `src/app/` into a route, so these links work with no
extra routing code:

| Link | Opens |
| --- | --- |
| `pawportal://appointment/appt-1` | Appointment detail |
| `pawportal://pet/pet-2` | Pet detail |
| `pawportal://book?petId=pet-1` | Booking form, with Biscuit preselected |

On web the same paths are ordinary URLs, such as `http://localhost:8081/pet/pet-2`.

## How each channel uses them

- **Email and SMS:** the message contains the link. In production you'd use an https
  universal link (iOS) or app link (Android) that opens the app if it's installed and a
  web page if not. That needs a domain you control, with an
  `apple-app-site-association` file and an `assetlinks.json` file on it, plus
  `ios.associatedDomains` and `android.intentFilters` in the app config.
- **QR code:** the code just encodes the link. Any QR generator works. Scanning it with
  the phone camera opens the app.
- **Push notification:** the payload carries `data.url`. When the user taps it,
  `useNotificationLinks()` in `src/notifications/index.ts` navigates there.

## Signed-out users

`src/app/+native-intent.tsx` sees every incoming link before navigation happens. If the
user is signed out, the route guard sends them to sign-in, and the link is remembered
(`src/auth/pending-link.ts`). Once they sign in, `src/app/(app)/_layout.tsx` opens it.

## Testing on a device or emulator

These need a development build (`npx expo run:android` / `run:ios`, or an EAS build).

```powershell
# Android emulator
adb shell am start -W -a android.intent.action.VIEW -d "pawportal://appointment/appt-1"
```

```bash
# iOS simulator (macOS)
xcrun simctl openurl booted "pawportal://pet/pet-2"
```

Or use Expo's helper, which works on both:

```powershell
npx uri-scheme open "pawportal://book?petId=pet-1" --android
```
