# Set up Afterframe on TestFlight

Do these steps in order. You can do them from your iPhone in Safari. Keep the downloaded Apple key private.

## 1. Create Afterframe in App Store Connect

1. Open [App Store Connect](https://appstoreconnect.apple.com/) and sign in.
2. Open **Apps**, tap **+**, then **New App**.
3. Choose **iOS** and enter:
   - **Name:** Afterframe
   - **Bundle ID:** `com.qmako4.afterframe`
   - **SKU:** `afterframe-ios-001`
   - **Primary language:** English (UK)
4. Tap **Create**.

If the bundle ID is not in the list, first register it at [Apple Developer](https://developer.apple.com/account/) under **Certificates, Identifiers & Profiles → Identifiers → +**. Use the explicit App ID `com.qmako4.afterframe`, then return to App Store Connect. If Apple says the name is already in use, let me know and we can choose another.

## 2. Make an App Store Connect API key

1. In App Store Connect, open **Users and Access → Integrations → App Store Connect API → Team Keys**.
2. Tap **+ / Generate API Key**. Name it `Afterframe GitHub Actions`.
3. Choose the **Admin** role so Xcode can create signing profiles and Fastlane can upload builds. Team keys apply across your App Store Connect apps.
4. Generate the key. Save the **Key ID** and **Issuer ID**, then download the `.p8` key. Apple only lets you download it once.

## 3. Add four GitHub secrets

1. Open [Afterframe GitHub Actions secrets](https://github.com/qmako4/afterframe-2/settings/secrets/actions).
2. Tap **New repository secret** and add each item below. The names must match exactly.

| Secret name | Value |
| --- | --- |
| `APP_STORE_CONNECT_KEY_ID` | The Key ID from step 2 |
| `APP_STORE_CONNECT_ISSUER_ID` | The Issuer ID from step 2 |
| `APP_STORE_CONNECT_API_KEY_P8` | The full text from the downloaded `.p8` file, including the BEGIN and END lines |
| `APPLE_TEAM_ID` | Your Team ID from Apple Developer account membership details |

For the `.p8` secret, open the saved file in a text viewer and copy all of its text into the secret value. Keep this key out of chat and out of the repository.

## 4. Merge the app changes

Open the [Afterframe pull requests](https://github.com/qmako4/afterframe-2/pulls) and merge PRs **#1 through #8 in number order**. Each one builds on the one before it. If the Apple secrets are already added, the final merge automatically starts the signed TestFlight upload. If not, the app still builds and you can start the upload after step 5.

## 5. Install the iPhone preview

1. Install **TestFlight** from the App Store on your iPhone.
2. If the secrets were added after merging, open the repository’s **Actions** tab, choose **TestFlight build**, tap **Run workflow**, select the `main` branch, then tap **Run workflow** again.
3. In App Store Connect, open Afterframe → **TestFlight → Internal Testing**. Create a group if needed and add your Apple Account as a tester. If you do not appear in the tester list, add your account under **Users and Access** first.
4. Wait for Apple to finish processing the uploaded build. Open the TestFlight invitation on your iPhone and tap **Install**.

After install, try a template, turn on the camera, record a short clip, save it to Photos, and check the live FPS readout in AI cutout mode. Send me the render and cutout FPS numbers you see; the 24 fps target needs a real iPhone measurement.
