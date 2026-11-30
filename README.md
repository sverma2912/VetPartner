# PawPortal

A demo pet-owner app for a veterinary clinic group, built to learn and show a modern
React Native stack: Expo, Expo Router, GraphQL with Codegen, TanStack Query with
offline support, React Hook Form with Zod, OAuth 2.0 + PKCE, push notifications, deep
links, and tests with Jest, React Native Testing Library and MSW.

Pet owners can see their pets and appointments, add a pet, see which vaccinations
are due, book, reschedule or cancel a visit (including while offline), and open any
screen from a link or a notification.

See [PLAN.md](PLAN.md) for the design and how each requirement maps to the code.

## Run it

You need Node 20 or later.

```powershell
npm install
npm run dev
```

`npm run dev` starts two things side by side:

- the mock GraphQL API at http://localhost:4000/graphql
- the Expo dev server

Press `w` in that terminal to open the web preview. On the sign-in screen, choose
**Try the demo**.

On a phone or emulator, see the `EXPO_PUBLIC_API_URL` notes in [.env.example](.env.example).
Push notifications, SecureStore and native deep links need a development build
(`npx expo run:android`), not Expo Go.

### Useful scripts

| Script | What it does |
| --- | --- |
| `npm run dev` | API and app together |
| `npm run server` | Mock API only (restarts on change) |
| `npm run web` | App in the browser |
| `npm run codegen` | Regenerate `src/gql/` after changing a query or the schema |
| `npm test` | Jest suite (app) |
| `npm run test:server` | Identity provider tests (Node test runner) |
| `npm run typecheck` | TypeScript |
| `npm run lint` | ESLint |

## Things to try

1. **Offline:** on **Profile**, turn on **Simulate offline**. Cancel an appointment.
   The banner says one change is waiting. Turn it off again and watch the change sync.
2. **Optimistic update:** cancel an appointment while online. The status changes
   before the server answers.
3. **Validation:** open **Book an appointment** and press the button without choosing
   anything.
4. **Deep link:** paste `http://localhost:8081/pet/pet-2` into the address bar. On a
   device, see [docs/deep-links.md](docs/deep-links.md).
5. **Restart with no API:** stop the API and reload. Your data is still there, served
   from the persisted cache.
6. **Vaccinations:** open Miso. The F3 booster is overdue, with a shortcut to book it.
7. **Reschedule into a taken slot:** book one pet at a clinic and time, then try to move
   another booking at the same clinic into that slot. The server refuses, the change rolls
   back, and the reason is shown.
8. **Add a pet:** use the **Add a pet** card on Home. Submit it empty to see the field
   errors.
9. **Pet photo:** open a pet and choose **Choose photo**. The photo is resized to 800px
   before upload and cached after the first download.
10. **Screen crash:** Profile → Diagnostics → **Simulate a screen crash**. The tab bar
    stays usable; **Try again** brings the screen back.
11. **History:** the Appointments tab loads five years of past visits 20 at a time as
    you scroll (or with **Show older appointments**).
12. **Push and app lock** (development build on a phone): Profile → **Turn on
    notifications**, then book a visit to get a push from the server; turn on
    **Lock with Face ID or fingerprint** under Privacy.
13. **Time zones:** book at **Bayview Vet Clinic** (Auckland). Times are chosen and shown in
    Auckland time, labelled NZDT when your device is in another zone.
14. **Find a clinic:** the **Clinics** tab searches by name or suburb, sorts by distance
    if you allow location, and opens calls and directions.
15. **QR check-in:** Profile → Diagnostics → **Reception QR codes**. Scan Harbour Road Vet's
    code with a phone (or press **Open as if scanned**) to check in Clover, whose demo visit
    starts about 20 minutes after the API starts.

## Where to look, concept by concept

A suggested reading order:

| Concept | Start here |
| --- | --- |
| File-based routing, groups, dynamic routes | `src/app/`, `src/app/(app)/pet/[id].tsx` |
| Protected routes | `src/app/_layout.tsx` (`Stack.Protected`) |
| GraphQL operations and generated types | `src/api/documents.ts`, `codegen.ts`, `src/gql/` |
| graphql-request client, auth header, 401s | `src/api/client.ts` |
| Query keys and hooks | `src/api/keys.ts`, `src/api/hooks.ts` |
| Optimistic updates and rollback | `src/api/mutations.ts` |
| Offline: persisted cache, queued mutations | `src/api/query-client.ts`, `src/components/offline-banner.tsx` |
| Forms with Zod | `src/features/booking/schema.ts`, `booking-form.tsx` |
| Text-input forms: string values, parsing, focus order | `src/features/pets/schema.ts`, `pet-form.tsx`, `src/components/text-field.tsx` |
| Optimistic update that moves an item, with rollback of two caches | `rescheduleAppointment` in `src/api/mutations.ts` |
| Waiting for the server when it can refuse; queueing when offline | `src/app/(app)/reschedule/[id].tsx` |
| Static vs dynamic routes (`pet/new` beside `pet/[id]`) | `src/app/(app)/pet/` |
| Closing a screen opened from a deep link | `src/lib/navigation.ts` |
| Date logic that ignores the time of day | `vaccinationStatus` in `src/lib/format.ts` |
| Screen error boundaries (navigation stays usable) | `src/components/error-boundary.tsx`, `unstable_settings` in `src/app/(app)/_layout.tsx` |
| Photos: permissions, picking, resizing, upload | `src/features/pets/photo.ts`, `photo-picker.tsx`; plugin options in `app.json` |
| Image caching | `src/components/pet-avatar.tsx` (expo-image, versioned URLs) |
| Shared GraphQL fragment | `PetFields` in `src/api/documents.ts` |
| Infinite query with cursor pagination | `useAppointmentHistory` in `src/api/hooks.ts`; `appointmentHistory` in `server/index.ts` |
| Merging two queries in one list without duplicates | `toAppointmentRows` in `src/lib/appointment-rows.ts` |
| Server-sent push: tokens, tickets, receipts, cleanup | `server/push.ts`, `src/notifications/server-registration.ts` |
| Time zones: book and show times in the clinic's zone | `src/lib/timezone.ts`, `makeBookingSchema` in `src/features/booking/schema.ts`, `formatDateTime` |
| Location permission, distance sorting, maps links | `src/app/(app)/(tabs)/clinics.tsx`, `src/lib/geo.ts` |
| Throwing away cached data when its shape changes | `buster` in `src/api/query-client.ts` |
| QR codes drawn without native code; check-in deep link | `src/lib/qr.ts`, `src/components/qr-code.tsx`, `src/app/(app)/check-in.tsx`, `src/lib/check-in.ts` |
| Over-the-air updates, channels, runtime fingerprint | `src/updates/update-banner.tsx`, `app.json`, `eas.json`, [docs/release.md](docs/release.md) |
| Biometric app lock and app-switcher privacy | `src/auth/app-lock.tsx`, `src/features/settings/app-lock-setting.tsx` |
| Accessibility: names, roles, hidden decoration, contrast | `Button` in `src/components/kit.tsx`, tab options, `appointment-card.tsx`, `inputBorder` in `src/constants/theme.ts` |
| OAuth 2.0 + PKCE, token storage, refresh | `src/auth/oidc.ts`, `src/auth/auth-context.tsx`, `src/auth/storage.ts` |
| Deep links (and links before sign-in) | `src/app/+native-intent.tsx`, `src/auth/pending-link.ts` |
| Push and local notifications | `src/notifications/index.ts` |
| Config plugin | `plugins/with-phone-call-queries.js` |
| EAS builds and store release | `eas.json`, [docs/release.md](docs/release.md) |
| Tests | `src/api/__tests__/`, `src/features/booking/__tests__/`, `src/test/` |
| Crash and error reporting (Sentry) | `src/monitoring/sentry.ts`, `metro.config.js`, `QueryCache` in `src/api/query-client.ts` |
| Typed analytics events | `src/monitoring/analytics.ts`, `use-screen-tracking.ts` |
| End-to-end tests (Maestro) | `.maestro/` |
| Native module in Swift and Kotlin | `modules/power-mode/` (see its README) |
| Saving battery: fewer refetches in power-saving mode | `applyPowerMode` in `src/api/query-client.ts` |
| Long lists with view recycling | `src/app/(app)/(tabs)/appointments.tsx` (FlashList), `src/lib/appointment-rows.ts` |
| CI on every pull request | `.github/workflows/ci.yml`, `.github/pull_request_template.md` |

## Sign-in (OAuth 2.0 + PKCE)

**Sign in with your clinic account** runs the real authorization-code flow with PKCE
against a demo identity provider built into the mock API (`server/oidc-*.ts`). It
behaves like a real provider:

- a discovery document at `/oidc/.well-known/openid-configuration`
- a sign-in page (one demo account, no password)
- codes that work once, expire after 60 seconds and require the matching PKCE verifier
- access tokens that expire after 5 minutes (`OIDC_ACCESS_TTL=90` to see refreshes sooner)
- refresh tokens that rotate on every use; reusing an old one ends the whole session
- revocation on sign-out

The API rejects missing, made-up and expired tokens with 401. The app refreshes its
token a minute before it expires, sharing one refresh between requests that arrive
together, and signs out if the refresh is refused. **Try the demo** skips all of this
and uses a fixed demo token.

The provider's rules have their own tests: `npm run test:server`.

**Using a real provider instead:** register a public client (no secret) with Auth0,
Okta, Keycloak, Microsoft Entra ID or similar, with the redirect URI
`pawportal://auth/callback` (and `http://localhost:8081/auth/callback` for web). Fill
in `.env` from [.env.example](.env.example), and start the mock API with
`ACCEPT_ANY_TOKEN=1`, because it can't check another provider's tokens.

## Git workflow

Work on feature branches and merge through pull requests. Use
[Conventional Commits](https://www.conventionalcommits.org/):

```
feat(booking): preselect pet from deep link
fix(offline): resume paused mutations after cache restore
test(api): cover optimistic cancel rollback
docs: add release checklist
```

Before opening a PR, run `npm run typecheck`, `npm run lint` and `npm test`.

## Crash reporting (Sentry)

Sentry is off until you set `EXPO_PUBLIC_SENTRY_DSN` in `.env`. Once it's set:

- native crashes and unhandled JS errors are reported
- each screen change is recorded as a performance span
- every failed query or mutation is reported with its key (one hook on the query client)
- analytics events become breadcrumbs, so a report shows what the user did first
- **Profile → Diagnostics → Send a test error** checks the whole setup

Readable stack traces in release builds need source maps uploaded during the EAS
build. Set `SENTRY_ORG`, `SENTRY_PROJECT` and `SENTRY_AUTH_TOKEN` as EAS secrets.
Reports carry only the account id, never a name or email.

## Analytics

Screens call `track('appointment_booked', { ... })`. Event names and their
properties are typed in `src/monitoring/analytics.ts`, so a typo is a compile error.
In development, events are logged to the console. To send them to Segment or
RudderStack, register that client with `setAnalyticsDestinations()`. No screen
code changes.

## End-to-end tests (Maestro)

The flows in `.maestro/` drive the real app on a device or emulator:

| Flow | Checks |
| --- | --- |
| `book-and-cancel.yaml` | Book a visit, open it, cancel it |
| `deep-link.yaml` | `pawportal://pet/pet-2` opens Miso |
| `offline-cancel.yaml` | Cancel offline, see it queued, reconnect, see it sync |
| `sign-out.yaml` | Sign out returns to sign-in |

To run them, install [Maestro](https://maestro.mobile.dev), start the API, install a
development build on an emulator, then:

```powershell
maestro test .maestro
```

## Native module (Swift and Kotlin)

`modules/power-mode/` is a small Expo module that reports iOS Low Power Mode or
Android Battery Saver, and fires an event when it changes. The app uses it to make
fewer network requests while the phone is saving battery. Expo links it into
development and EAS builds automatically. In Expo Go and the web preview it isn't
present, and the app treats power saving as off.

## Performance

- **Lists:** the appointments list uses FlashList, which reuses row views while
  scrolling. Rows are typed (header or appointment) so views are only reused for
  rows of the same kind.
- **Re-renders:** the React Compiler is on (`app.json`), so components are memoised
  automatically. There's no hand-written `React.memo` or `useCallback` to maintain.
- **Network:** queries stay fresh for 30 seconds, clinics for an hour, and the
  appointment detail opens instantly from the list's cached data. In power-saving
  mode the app also stops refetching when it comes back to the foreground.

## Accessibility

Checked against WCAG 2.1 AA:

- **Contrast:** every text colour pair passes 4.5:1 in both themes. Form-field
  outlines use `inputBorder`, which passes 3:1 against the page and the field.
- **Screen readers:** every button and tab has a name, cards read as one sentence
  (pet, reason, time, clinic, status), decorative emoji are hidden, headings use the
  header role, and errors and the offline banner are announced as alerts.
- **Touch targets:** buttons are at least 48pt tall and chips at least 44pt.

Not yet checked: VoiceOver and TalkBack on real devices, and the largest system
text sizes.

## Continuous integration

`.github/workflows/ci.yml` runs on every pull request and every push to `main`:

- a check that `src/gql` matches the schema and queries (run `npm run codegen` if it fails)
- type-check, lint and the Jest suite
- `expo-doctor`, which catches native dependency versions that don't match the SDK

## Not built yet

Braze or Airship in place of plain expo-notifications.
