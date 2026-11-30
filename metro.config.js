// Expo's Metro config, extended by Sentry so each bundle gets a debug ID.
// The debug ID is what lets Sentry match an uploaded source map to a crash.
const { getSentryExpoConfig } = require('@sentry/react-native/metro');

module.exports = getSentryExpoConfig(__dirname);
