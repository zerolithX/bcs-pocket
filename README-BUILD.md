# BCS Pocket v2.5.1 — source & build instructions

Offline MCQ practice app for Bangladesh government job exams.
**5 segments, 32,963 questions**: BCS 5,306 · Bank 6,910 ·
Govt Grade 9–11 12,793 · Govt Grade 12–13 2,083 (Grade 12: 319,
Grade 13: 1,764) · Govt Grade 14–20 5,871.
Subject-wise practice, exam sets, bracket exam tag on every MCQ,
wrong-notebook, history, search, dark/light. Zero permissions,
fully offline — all question data is compiled into the JS bundle
(zero runtime fetch; fetching a large file:// asset hangs in
Android WebView).

- Package: `com.zerolithx.bcspocket3`
- Version: **2.5.1** (versionCode **26**), minSdk 21, targetSdk 33
- Included APK `BCS-Pocket-v2.5.1.apk` SHA-256:
  `8121d056d15df82a30cff7880801c02911de383c0f150415ebaeac25542c880e`
- Security scan: see `BCS-Pocket-v2.5.1-security-scan.md`
  (zero permissions, no native libs, no trackers, debuggable=false).

## What's in this zip

```
android/            Android WebView shell (Java, no Gradle needed)
  app/src/main/     MainActivity.java, AndroidManifest.xml, launcher icons,
                    assets/ = prebuilt web bundle (index.html + assets/)
  build-apk.sh      exact APK build script (aapt2 + javac + d8 + apksigner)
web/                Web app source (React + TypeScript)
  src/              App.tsx, api.ts (offline data/logic), main.tsx, CSS
  questions.json    all 32,963 questions (tuple rows, compiled into bundle)
  fonts/            Hind Siliguri + fallback fonts
  build.mjs         Bun bundler script
  package.json      dependencies
data/               question-count statistics
audit251.mjs        offline audit script (39 checks, headless Chromium)
screenshots/        audit captures + promo screenshots
BCS-Pocket-v2.5.1.apk            ready-to-install APK
BCS-Pocket-v2.5.1-security-scan.md
```

## Prerequisites

- **JDK 17** (javac/keytool)
- **Android SDK** with build-tools **34.0.0** and platform **android-34**
  (via Android Studio or command-line tools; accept licences)
- **Bun** (https://bun.sh) — only needed if you change `web/` source.
  The prebuilt bundle in `android/app/src/main/assets/` is already the
  exact v2.5.1 bundle, so you can build the APK without Bun.
- `zip` command-line tool

## Build the APK (fastest path, prebuilt web bundle)

```bash
export JAVA_HOME=/path/to/jdk-17
export ANDROID_SDK_ROOT=/path/to/android-sdk
export KEYSTORE=/path/to/your.keystore
export KEYSTORE_PASS='your-keystore-password'
bash android/build-apk.sh
# -> ./BCS-Pocket-v2.5.1.apk  (written next to android/)
```

## Rebuild the web bundle (only if you changed web/ source or data)

```bash
cd web
bun install
bun run build.mjs          # outputs web/dist/
cd ..
rm -rf android/app/src/main/assets
cp -r web/dist android/app/src/main/assets
bash android/build-apk.sh  # with the env vars above
```

Question data lives in `web/questions.json` as tuple rows:
`[id, segment, subject, chapter, question, options[4], answerIndex,
hint, tag, exam, post, year|null, grade|null]`.
Segments: `bcs`, `bank`, `grade` (9–11), `grade1213`, `grade1420`.
Answers are third-party compiled, not official answer keys.

## ⚠️ Signing — read this before building

This zip deliberately contains **no keystore, no private key, no
passwords**. Keep your own keystore file somewhere safe and private,
back it up, and **never commit it to git** (`.gitignore` here already
excludes `*.keystore`, `*.jks`, `.env`, etc.).

- Android only installs an update over an existing app if the new APK
  is signed with the **same certificate** as the installed one.
- The included `BCS-Pocket-v2.5.1.apk` was signed with the original
  debug/unknown-developer certificate. **Without that original signing
  key, an APK you build yourself will NOT install over the current
  app** — Android will refuse it as a signature mismatch. Users would
  have to uninstall first (losing local history/wrong-notebook data),
  then install your build.
- If you create a new release keystore, treat that as your permanent
  signing identity from then on: every future update must use it.
  Generate one with:
  `keytool -genkeypair -v -keystore release.keystore -alias bcs-pocket -keyalg RSA -keysize 2048 -validity 10000`
- Because the app is sideloaded and not on Google Play, Play Protect
  may show an "unsafe app / unknown developer" warning on install.
  That is about the install source/signing, not a virus found in the
  app (see the security scan report).

## Audit (optional)

```bash
bun add playwright-core   # plus a Chromium/Chrome binary
bun audit251.mjs          # 39 offline checks against the packaged bundle
```

## Version bump for your next release

Edit `--version-code` / `--version-name` in `android/build-apk.sh`
(versionCode must increase every release), rebuild, and sign with the
same keystore as the version your users have installed.
