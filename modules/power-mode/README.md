# power-mode (local Expo module)

A small native module written with the Expo Modules API. It tells JavaScript whether
the phone is saving battery (iOS Low Power Mode or Android Battery Saver), and fires
an event when that changes.

| File | Language | What it does |
| --- | --- | --- |
| `ios/PowerModeModule.swift` | Swift | Reads `ProcessInfo.isLowPowerModeEnabled`; observes `NSProcessInfoPowerStateDidChange` |
| `android/.../PowerModeModule.kt` | Kotlin | Reads `PowerManager.isPowerSaveMode`; registers a receiver for `ACTION_POWER_SAVE_MODE_CHANGED` |
| `index.ts` | TypeScript | Typed API; falls back to `false` where the module isn't compiled in |
| `expo-module.config.json` | — | Tells autolinking which native classes to register |

Modules in the project's `modules/` folder are linked automatically on the next
`npx expo prebuild` / `npx expo run:android` / EAS build. Expo Go can't load custom
native code, so there the module reports `isAvailable: false`.

## How the app uses it

`src/api/query-client.ts` reads it to save battery: while power saving is on, React
Query stops refetching when the app returns to the foreground, and queries stay fresh
for longer. The Profile screen shows the current state.

## Try it

1. `npx expo run:android` (or `run:ios` on a Mac)
2. Turn Battery Saver / Low Power Mode on in the phone's settings
3. Profile → Device shows "Power saving: on" straight away
