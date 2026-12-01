# Penwise for iPhone and iPad (App Store)

The iPhone app is a native shell (Capacitor) with the Penwise web app bundled inside, so it opens instantly and works
offline. Native parts:

- **In-app purchases** with StoreKit 2: `native/PenwiseIAPPlugin.swift` (Pro and Business subscriptions, restore,
  manage). The server checks every purchase with Apple (`penwise-billing` → `apple_verify`).
- **Saving and sharing files** through the iOS share sheet (Save to Files, AirDrop, Mail, WhatsApp…).
- Camera for the scanner, the iPhone's own voices for Read Aloud, and the notch and home bar handled on every screen.
- No third-party ads on iPhone: Free users see a small Penwise Pro card instead.

You do **not** need a Mac. GitHub builds the app on a Mac in the cloud and uploads it to App Store Connect.

## One-time setup
1. **Apple Developer Program** ($99/year): developer.apple.com/programs → enrol as an individual or organisation.
   Note your **Team ID** (Membership details).
2. **App Store Connect → Apps → +** → New App with bundle ID `com.abdullahmuhy.penwise`
   (if it is not in the list yet, the first build registers it; you can also add it at
   developer.apple.com → Identifiers). Fill in the listing from `store/app-store/listing.md`.
3. **API key for building:** App Store Connect → Users and Access → **Integrations → App Store Connect API → +**,
   access **App Manager**. Download the `.p8` file (only once) and note the **Key ID** and **Issuer ID**.
4. GitHub → repo **Settings → Secrets and variables → Actions → New repository secret**:

   | Secret | Value |
   | --- | --- |
   | `APPLE_TEAM_ID` | your Team ID |
   | `APPSTORE_KEY_ID` | the API key's Key ID |
   | `APPSTORE_ISSUER_ID` | the Issuer ID |
   | `APPSTORE_API_KEY_P8` | the whole text of the `.p8` file |

5. **Subscriptions:** create the four products from `store/app-store/listing.md` (same IDs as Google Play).
6. **Let the server check Apple purchases:** App Store Connect → Users and Access → Integrations →
   **In-App Purchase → Generate key**. Download the `.p8`, then in Supabase (project Ace) → Edge Functions → Secrets add:
   `APPLE_ISSUER_ID` (same Issuer ID), `APPLE_KEY_ID` (this key's ID), `APPLE_PRIVATE_KEY` (the `.p8` text),
   `APPLE_BUNDLE_ID` = `com.abdullahmuhy.penwise`.

## Build and upload
GitHub → **Actions → Build iPhone app → Run workflow** → version `1.0.0`, build `1`, upload ✓.
After about 15–25 minutes the build appears in App Store Connect → TestFlight. Install it on your iPhone with the
TestFlight app, try a purchase with a **Sandbox** account (Users and Access → Sandbox), then submit for review.
Each new upload needs a higher build number.

## Updating
Changes to the web app (PDFTools.html, books.html, penwise.js…) reach the iPhone app with the next build. Run the
workflow again with a new build number and submit the update.

## Known limits on iPhone
- Speaking a bookkeeping entry depends on speech recognition inside the app; if the microphone button is not
  available, users can type the same command (the *type a command* button).
