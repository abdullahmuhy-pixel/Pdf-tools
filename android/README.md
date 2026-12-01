# Penwise for Android (Google Play)

The Android app is a **Trusted Web Activity**: a small Android app that opens Penwise full-screen from
`https://abdullahmuhy-pixel.github.io/Pdf-tools/`. Changes to the website reach the app immediately;
you only upload a new app file when the Android settings change (name, icon, version).

- Package name: `com.abdullahmuhy.penwise` (permanent once uploaded to Play)
- Upload key fingerprint (SHA-256): `E7:9D:C1:57:68:69:EC:E8:B9:87:6E:37:58:2C:44:39:21:60:E8:A8:C7:15:95:2B:9F:39:FD:86:9A:70:3F:C2`

## One-time setup

### 1. Add the signing key to GitHub (2 secrets)
GitHub → this repository → **Settings → Secrets and variables → Actions → New repository secret**:

| Name | Value |
| --- | --- |
| `PENWISE_KEYSTORE_BASE64` | the whole contents of `keystore-base64.txt` (sent to you privately, never committed) |
| `PENWISE_KEYSTORE_PASSWORD` | the password from `penwise-signing-key-README.txt` |

Keep the key files somewhere safe as well (e.g. a password manager). Never put them in this repository; it is public.

### 2. Put the verification file at the root of your web address
Android only opens the app full-screen (without a browser address bar) if this file is reachable at
`https://abdullahmuhy-pixel.github.io/.well-known/assetlinks.json`.
That is the root of the domain, so it cannot live in this repository (which is served from `/Pdf-tools/`).

1. On GitHub, create a new **public** repository named exactly `abdullahmuhy-pixel.github.io`.
2. Add these two files to it (Claude can do this once the repository exists):
   - `.well-known/assetlinks.json` with the contents of [`assetlinks.json`](assetlinks.json)
   - `.nojekyll` (an empty file, so GitHub Pages publishes the `.well-known` folder)
3. In that repository: **Settings → Pages → Deploy from branch → main / root**.

If you later move to your own domain (e.g. penwise.app), change `host`, `startUrl` and the URLs in
`twa-manifest.json`, and host `assetlinks.json` on the new domain.

## Build the app file
1. GitHub → **Actions → Build Android app (Play Store) → Run workflow**.
2. Enter a version name (e.g. `1.0.0`) and a version code (`1` for the first upload; every later upload needs a higher number).
3. When it finishes (about 5–10 minutes), open the run and download **penwise-android-…**. It contains:
   - `app-release-bundle.aab`: upload this to Google Play
   - `app-release-signed.apk`: install it on your own phone to try it

## Upload to Google Play
1. Play Console → **Create app** → name *Penwise: Docs & Books*, app, free.
2. Fill in the store listing from [`../store/listing.md`](../store/listing.md) and upload the images in `../store/`.
3. **App content**: privacy policy `https://abdullahmuhy-pixel.github.io/Pdf-tools/privacy.html`;
   account deletion `https://abdullahmuhy-pixel.github.io/Pdf-tools/delete-account.html`;
   data safety answers in [`../store/data-safety.md`](../store/data-safety.md).
4. **Testing → Closed testing**: create a track, upload `app-release-bundle.aab`, add at least 12 testers
   (aim for 15–20 in case some drop out) and keep them opted in for 14 days in a row. Then apply for production access.
5. Accept **Play App Signing** when asked. Then go to **Test and release → App integrity → App signing**, copy the
   *App signing key certificate* SHA-256 fingerprint, and add it to `assetlinks.json` (both here and in the
   `abdullahmuhy-pixel.github.io` repository) next to the upload key fingerprint. Without it, the app installed
   from Play shows a browser bar.

## If the build fails
Open the failed step in the Actions log. The usual causes are missing secrets (step "Restore the signing key")
or the website not being reachable (step "Create the Android project" downloads the icon and manifest from the live site).
As a fallback, the same `.aab` can be made in a browser at pwabuilder.com (Android → use the package name and key above).
