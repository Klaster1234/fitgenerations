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

A public video waits until the reviewer approves it at
https://fgst.zieloneslaskie.pl/pl/challenge/review. The page lists only the waiting videos (link,
caption, date) and does not show who sent them. **Approve** publishes the video, **Hide** takes it
off the list for good. The reviewer needs an ordinary account in the app and no access to Supabase.

To set it up, run `supabase/migrations/0040_video_reviewers.sql` in the Supabase SQL editor before
deploying. To add a reviewer, wait until they confirm that they can log in to the app, then run:

```sql
insert into public.video_reviewers
select id from auth.users where email = 'reviewer@example.com'
returning user_id;
```

One row must come back; none means there is no account with that address. To remove a reviewer:

```sql
delete from public.video_reviewers
where user_id = (select id from auth.users where email = 'reviewer@example.com');
```

Nobody is notified about new videos, so check the page regularly. Reports arrive at
kontakt@zieloneslaskie.pl with the video number in the subject; the stores expect a reaction within
24 hours. A published video can be taken down only in Supabase, in `challenge_videos`: clear
`approved_at` and set `is_public` to false, or delete the row. Clearing `approved_at` alone puts the
video back on the reviewer's list.

The database rules have their own test. Run it on a local database: `supabase test db`.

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

## How the offline plan works

`/plan` hands the visible plan to `src/lib/native.ts`, which stores it on the phone. When the
website cannot be loaded, Capacitor opens `native-shell/index.html`, which draws that copy.
Logging out or deleting the account removes the copy and the reminder.
