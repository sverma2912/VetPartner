/**
 * A small custom config plugin.
 *
 * Why it exists: the appointment screen has a "Call clinic" button that opens
 * a tel: link. Android 11+ and iOS both require an app to declare which URL
 * schemes it wants to ask about before Linking.canOpenURL() will answer.
 * That declaration lives in native files (AndroidManifest.xml and Info.plist),
 * which this project does not keep in Git: `npx expo prebuild` generates them.
 * A config plugin is how you change generated native files repeatably.
 *
 * It runs during prebuild (and so during every EAS build). To see its effect:
 *   npx expo prebuild --clean
 *   then look for <queries> in android/app/src/main/AndroidManifest.xml
 *   and LSApplicationQueriesSchemes in ios/<app>/Info.plist
 */
const { withAndroidManifest, withInfoPlist } = require('expo/config-plugins');

const SCHEME = 'tel';

function withAndroidTelQuery(config) {
  return withAndroidManifest(config, (mod) => {
    const manifest = mod.modResults.manifest;
    manifest.queries ??= [];

    const alreadyDeclared = manifest.queries.some((query) =>
      (query.intent ?? []).some((intent) =>
        (intent.data ?? []).some((data) => data.$?.['android:scheme'] === SCHEME),
      ),
    );
    // Plugins can run more than once, so they must be safe to re-run.
    if (!alreadyDeclared) {
      manifest.queries.push({
        intent: [
          {
            action: [{ $: { 'android:name': 'android.intent.action.DIAL' } }],
            data: [{ $: { 'android:scheme': SCHEME } }],
          },
        ],
      });
    }
    return mod;
  });
}

function withIosTelQuery(config) {
  return withInfoPlist(config, (mod) => {
    const schemes = new Set(mod.modResults.LSApplicationQueriesSchemes ?? []);
    schemes.add(SCHEME);
    mod.modResults.LSApplicationQueriesSchemes = [...schemes];
    return mod;
  });
}

module.exports = function withPhoneCallQueries(config) {
  return withIosTelQuery(withAndroidTelQuery(config));
};
