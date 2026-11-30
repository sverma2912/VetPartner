# Builds and store releases with EAS

None of this has been run for PawPortal. It needs an Expo account, plus an Apple Developer
account and a Google Play Console account for the store steps. These are the steps you
would follow.

## 1. Link the project

```powershell
npx eas-cli@latest login
npx eas-cli@latest init
```

`init` creates an EAS project and writes its id into the app config
(`extra.eas.projectId`). Push registration needs this id.

Before the first store build, set your own ids in `app.json`. The placeholders are:

- `ios.bundleIdentifier`: `com.example.pawportal`
- `android.package`: `com.example.pawportal`

## 2. Build profiles (`eas.json`)

| Profile | Use |
| --- | --- |
| `development` | A dev client: your own Expo Go that includes this app's native modules. Install it once, then `npx expo start` loads your JS into it. |
| `development-simulator` | Same, but built for the iOS simulator. |
| `preview` | An internal test build (an APK on Android) to share with QA. |
| `production` | Store build. `autoIncrement` bumps the build number each time. |

```powershell
npx eas-cli@latest build --profile development --platform android
```

## 3. Prebuild and config plugins

This project doesn't commit `ios/` or `android/`. They're generated from `app.json`
plus config plugins:

```powershell
npx expo prebuild --clean
```

`plugins/with-phone-call-queries.js` is a custom plugin that adds the `tel:` query to
`AndroidManifest.xml` and `Info.plist`. Run prebuild and look for it in the output.
EAS runs prebuild for you on every build.

## 4. iOS signing

The first time you run `eas build --platform ios`, EAS can create and store the
distribution certificate and provisioning profile for you. Answer yes to let it manage
them. To check or replace them later:

```powershell
npx eas-cli@latest credentials
```

For push you also need an **APNs key**. Create one in the Apple Developer portal, or let
`eas credentials` create one.

## 5. Android push (FCM)

1. Create a Firebase project and add an Android app with your package name.
2. Download `google-services.json` and set `android.googleServicesFile` in `app.json`.
3. Upload an FCM v1 service-account key with `eas credentials`.

## 6. Submit to the stores

```powershell
npx eas-cli@latest build --profile production --platform all
npx eas-cli@latest submit --platform ios
npx eas-cli@latest submit --platform android
```

iOS builds go to TestFlight first. Android builds go to the track you choose (start with
internal testing). The first Android upload to a new Play app has to be done by hand in
the Play Console.

## 7. Over-the-air updates

JavaScript and asset changes can ship without a store review. One-time setup, after
`eas init`:

```powershell
npx eas-cli@latest update:configure
```

This adds the update URL to the app config. Then, to publish:

```powershell
npm run update:preview -- --message "Fix booking time zone"
```

How it's set up:

- **Channels:** each build profile in `eas.json` has its own channel (`development`,
  `preview`, `production`), so an update sent to preview never reaches store users.
- **Compatibility:** `runtimeVersion` uses the `fingerprint` policy, a hash of the native
  project. Change native code (a new native package, or `modules/power-mode`) and the
  fingerprint changes, so old builds don't receive JS that needs the new native code. That
  change needs a new store build.
- **In the app:** `src/updates/update-banner.tsx` checks when the app comes to the foreground
  (at most every 30 minutes) and downloads in the background. It offers **Restart** rather
  than reloading by itself, and the update applies on the next launch anyway.
- **Rolling back:** `npx eas-cli@latest update:rollback` re-publishes the previous update.

## Release checklist

- [ ] `npm run typecheck`, `npm run lint` and `npm test` pass
- [ ] Version bumped in `app.json` (the build number is automatic)
- [ ] Tested a `preview` build on a real iPhone and a real Android phone
- [ ] Deep links and notification taps checked on both
- [ ] Release notes written
