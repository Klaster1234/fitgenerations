# Store releases (Google Play, App Store)

Both apps open https://fgst.zieloneslaskie.pl, so a web deploy updates them too. A new store
build is needed only when `android/`, `ios/`, `native-shell/`, `capacitor.config.ts` or a
Capacitor package changes.

| | Android | iPhone |
|---|---|---|
| Technology | Trusted Web Activity (`android/`) | Capacitor (`ios/`, `capacitor.config.ts`) |
| App ID | `pl.zieloneslaskie.fgst` | `pl.zieloneslaskie.fgst` |
| Native features | none, runs in the phone's browser engine | daily reminder, today's plan offline |
| Build | `Mobile apps` workflow, job `android` | `Mobile apps` workflow, job `ios` |

The app ID cannot be changed after the first upload.

## Before the first deploy of this branch

Run `supabase/migrations/0038_ai_consent_and_video_review.sql` and `0039_exercises_uk_names.sql`
in the Supabase SQL editor **before** merging. Without 0038 the plan page cannot read the
profile and the first questions cannot be saved. The version that is live now keeps working
after the migrations.

Everyone who already uses the app gets the plan without AI until they answer the new question
on the plan page.

## Videos in #SmartMoveChallenge

A public video waits until somebody from the project approves it. In Supabase open the table
`challenge_videos`, watch the link, and set `approved_at` to the current time. To take a video
down, clear `approved_at` or delete the row. Nobody is notified about new videos, so check the
table regularly. Reports arrive at kontakt@zieloneslaskie.pl with the video number in the
subject; the stores expect a reaction within 24 hours.

## Android: what is left once the Play Console account exists

1. Create the upload key and keep it outside the repository, with a backup. The command asks for a password:
   `keytool -genkeypair -v -keystore upload.jks -alias upload -keyalg RSA -keysize 2048 -validity 10000`
2. Download `android-aab-unsigned` from the workflow run and sign it:
   `jarsigner -keystore upload.jks app-release.aab upload`
3. Upload it to Play Console with Play App Signing on.
4. In Play Console open the app signing page and copy the SHA-256 of the **app signing key**, not
   of the upload key. Put it in `public/.well-known/assetlinks.json` instead of
   `REPLACE_WITH_SHA256_FROM_PLAY_CONSOLE_APP_SIGNING` and deploy.
   Until then the app works but shows the browser's address bar.
5. Raise `versionCode` in `android/app/build.gradle` before every further upload.

## iPhone: what is left once the Apple Developer account exists

1. Register the app ID `pl.zieloneslaskie.fgst` and create the app in App Store Connect.
2. Create an App Store Connect API key and store it as GitHub Actions secrets.
3. Add an archive and upload step to the `ios` job (`xcodebuild archive`, then `-exportArchive`
   with the API key). It is not there yet because it cannot be tested without the account.
4. Raise `CURRENT_PROJECT_VERSION` before every further upload.

The web code of this branch must be live before the App Store review: the reminder and the
offline copy are drawn by the website, and the installed app only provides the native side.

## Users under 16

The stores get no 13+ limit; the app accepts ages from 6. Until somebody gives an age of 16 or more,
AI, training notes and videos are off (`src/lib/age.ts`), because the app does not verify a parent's
consent (GDPR, Article 8) and Google Play does not allow sending children's data to a service that
is not approved for them. The age question must stay neutral: no preset value and no hint that a
certain age unlocks something.

Risk in Google Play: with children in the target audience the Families policy applies, and Google
has rejected apps built like `android/` (Trusted Web Activity) under it
(https://github.com/GoogleChromeLabs/svgomg-twa/issues/67). Submit early enough for a second review.

## How the offline plan works

`/plan` hands the visible plan to `src/lib/native.ts`, which stores it on the phone. When the
website cannot be loaded, Capacitor opens `native-shell/index.html`, which draws that copy.
Logging out or deleting the account removes the copy and the reminder.
