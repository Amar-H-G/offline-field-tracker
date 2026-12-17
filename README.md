# ShopVisitTracker — "Works Without Signal" Field Visit App

An offline-first React Native (CLI) mobile application built in clean, standard JavaScript (`.js` / `.jsx`) for field sales and operations agents visiting small shops under intermittent or zero cellular connectivity.

Visits are persisted to durable on-device storage **before** any network attempt is made, survive full app force-closes and restarts, and sync reliably to a simulated stub backend with bounded exponential backoff retries and manual recovery controls.

---

## Features

1. **Today's Visits (`src/screens/TodayVisitsScreen.jsx`)**
   - Displays all shop visits logged for the current local calendar day (newest first) with timestamps, shop name, outcome badge, field notes, sync status pill, attempt count, and last error reason.
   - Live summary counters (`Total`, `Synced`, `Pending / Failed`) via `SummaryHeader`.
   - **Offline / Online Mode Simulation Toggle** (persisted across restarts) to test zero-signal vs normal intermittent-network flows on demand.
   - **Sync Now** (syncs all pending & failed visits), **Retry Failed** (retries only failed visits), and per-card **Retry Sync / Sync Item** actions.
   - Pull-to-refresh to reload persisted records from storage.

2. **Log Visit (`src/screens/LogVisitScreen.jsx`)**
   - Fast single-screen form with:
     - **Shop Name** (required, validated inline)
     - **Visit Outcome** (`Order Placed`, `Follow-Up Needed`, `Not Interested`, `Shop Closed`)
     - **Field Note** (optional)
   - Saves immediately to local `AsyncStorage` first (offline-first), then triggers background sync when Online Mode is active, or leaves the visit cleanly queued as `pending` when Offline Mode is active.

3. **Offline Persistence & Crash Recovery (`src/services/storageService.js`)**
   - Stores every visit and its sync metadata (`id`, `shopName`, `outcome`, `note`, `createdAt`, `updatedAt`, `syncStatus`, `retryCount`, `lastSyncError`) in `@react-native-async-storage/async-storage`.
   - Normalizes any visit left in `syncing` (if the app was force-closed mid-request) safely back to `pending` on next launch.

4. **Stub Sync Service & Bounded Retry (`src/services/syncService.js`)**
   - `stubSyncVisit(visit)` simulates realistic latency (`250–650 ms`), offline simulation errors, and transient `503 Service Unavailable` / `504 Request Timeout` failures.
   - `syncVisitWithRetry(visit)` retries transient errors automatically using **bounded exponential backoff with jitter** (up to `MAX_AUTO_RETRIES = 3`, `400 ms` base, capped at `4000 ms`) before marking a visit `failed` for later manual or batch retry.

---

## Project Structure

```text
App.jsx                           # Root entry re-exporting src/App.jsx
index.js                          # React Native AppRegistry entry
src/
├── constants/
│   └── visitConfig.js            # Outcome options, max retries, backoff config, storage keys
├── services/
│   ├── storageService.js         # Persistent local storage (AsyncStorage) read/write/clear
│   └── syncService.js            # Local stub endpoint + retry & backoff orchestration
├── hooks/
│   └── useVisits.js              # Offline-first visit creation, persistence, sync & retry state
├── components/
│   ├── SyncStatusBadge.jsx       # Clear status pill for pending / syncing / synced / failed
│   ├── VisitCard.jsx             # Visit item card showing details, status & retry action
│   └── SummaryHeader.jsx         # Counters for total, synced, and pending/failed visits
├── screens/
│   ├── TodayVisitsScreen.jsx     # Today's visits list, offline toggle, sync/retry controls
│   └── LogVisitScreen.jsx        # Form to log a new visit with validation
├── navigation/
│   └── AppNavigator.jsx          # Native stack navigation between Today's Visits & Log Visit
└── App.jsx                       # Root app component with SafeAreaProvider & ErrorBoundary
__tests__/
├── App.test.jsx                  # Root App render smoke test
├── syncService.test.js           # Unit tests for stub sync success, failure & retry logic
└── storageService.test.js        # Unit tests for saving & restoring visits across reloads
```

---

## Prerequisites

- **Node.js** (v20+ installed locally; React Native 0.89 targets Node 22+ in `engines`, works with npm warnings on Node 20)
- **JDK 17** (for Android Gradle builds)
- **Android Studio / Android SDK + Platform Tools (`adb`)** for Android physical devices or emulators
- **macOS + Xcode + CocoaPods** for iOS physical devices or simulators

Install JS dependencies if not already installed:

```bash
npm install
```

---

## Running on a Connected Physical Phone

### Android (USB Debugging)

1. Enable **Developer Options** and **USB Debugging** on your Android phone, then connect it via USB and accept the RSA debugging prompt on the phone.
2. Verify the device is detected:
   ```bash
   adb devices
   ```
   You should see your device serial listed as `device` (not `unauthorized`).
3. Forward Metro bundler port `8081` over USB (helpful when phone and laptop are on restricted Wi-Fi):
   ```bash
   adb reverse tcp:8081 tcp:8081
   ```
4. Start Metro in one terminal:
   ```bash
   npm start
   ```
5. Build and install the app onto your connected Android phone in a second terminal:
   ```bash
   npm run android
   ```

> **Troubleshooting Android USB runs:**
> - If the red screen says *"Unable to load script"*, re-run `adb reverse tcp:8081 tcp:8081` and reload (`R` twice in Metro terminal or shake device -> Reload).
> - Make sure `ANDROID_HOME` points to your Android SDK (e.g., `D:\Android\Sdk`) and `platform-tools` is on `PATH`.

### iOS (macOS + Xcode)

1. Install Ruby gems and CocoaPods dependencies:
   ```bash
   bundle install
   cd ios && bundle exec pod install && cd ..
   ```
2. Open `ios/ShopVisitTracker.xcworkspace` in Xcode, select your **Signing & Capabilities -> Team**, and select your connected iPhone (with Developer Mode enabled in iOS Settings -> Privacy & Security).
3. Run from CLI or Xcode:
   ```bash
   npm run ios -- --device
   ```

---

## Suggested Manual Verification Flow (On Device)

1. **Test Offline Capture + Persistence Across Force-Close:**
   - Toggle **Offline Mode (Simulated)** ON on **Today's Visits**.
   - Tap **+ Log New Visit**, enter a shop name (or try submitting blank first to verify inline validation), select an outcome, add a note, and tap **Save Visit Offline-First**.
   - Confirm the visit appears as `Pending` and `Pending / Failed` counter increments.
   - **Force-close the app** completely from the phone's Recent Apps switcher, then reopen it.
   - Confirm the visit, note, timestamp, and **Offline Mode** state are intact.
2. **Test Sync, Transient Failures & Retry:**
   - Toggle **Online Mode (Normal)** ON.
   - Tap **Sync Now** (or **Retry Sync** on a card).
   - Observe `Syncing` progress; if the stub triggers a simulated `503` / timeout (`~25%` chance per attempt), it automatically retries with backoff up to 3 times. If all retries exhaust, the card displays `Failed`, the attempt count, and the error reason; tapping **Retry Failed** or **Retry Sync** recovers it to `Synced`.

---

## Verification Commands

Run ESLint, Jest unit tests, and an Android Metro bundle sanity check:

```bash
npm run lint
npm test -- --watchAll=false
npx react-native bundle --platform android --dev false --entry-file index.js --bundle-output ./build/test.bundle
```

---

## Architecture & Key Trade-Offs

- **AsyncStorage vs. SQLite / WatermelonDB / MMKV:**
  - `@react-native-async-storage/async-storage` was chosen for simplicity, zero native schema migrations, and fast setup for a single-day / bounded visit log. If the app grows to thousands of historical visits with complex queries, migrating `storageService.js` behind its existing async interface to SQLite or MMKV is straightforward.
- **Serialized Persistence Queue (`useVisits.js`):**
  - Rapid background sync updates (`syncing` -> retry -> `synced`/`failed`) write through an ordered promise queue (`persistVisitsQueued`) alongside `visitsRef`, preventing out-of-order `AsyncStorage.setItem` overwrites.
- **Crash-Safe `syncing` Normalization:**
  - On startup, `loadVisits()` converts any record stuck in `syncing` (from an abrupt kill mid-request) back to `pending` so no visit is ever stranded.
- **Fast-Fail Offline vs. Bounded Backoff Online:**
  - Simulated offline mode fails fast without burning battery/time in backoff loops, whereas transient online errors (`503`/timeout) perform bounded exponential backoff retries with jitter before surfacing manual retry controls.
