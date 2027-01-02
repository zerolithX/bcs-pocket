# BCS Pocket v2.5.1 — clean rebuild & security scan (2 Jan 2027)

APK: BCS-Pocket-v2.5.1.apk, 3,413,661 bytes, versionCode 26,
SHA-256 8121d056d15df82a30cff7880801c02911de383c0f150415ebaeac25542c880e
Package com.zerolithx.bcspocket3, same signing cert as v2.5
(72fb08f9…b6bc7) — installs over v2.5, data kept.
5 segments, 32,963 questions (BCS 5,306 / Bank 6,910 / Grade 9-11
12,793 / Grade 12-13 2,083 / Grade 14-20 5,871). Audit 39/39 offline.

## Scan results
- Permissions: none (zero uses-permission)
- Native libraries (.so): none; single classes.dex (WebView shell)
- Tracker/analytics SDKs: none found. String hits for
  amplitude/sentry/doubleclick were exam-question text (wave amplitude,
  Dysentry spelling options) and React onDoubleClick event names.
- Embedded URLs: only w3.org (XML namespaces), react.dev (React error
  links), and vianet.com inside an exam question about e-mail addresses.
  No network endpoint is contacted; app is fully offline.
- Secrets: no API keys, tokens, passwords, private keys, JWTs found
  in bundle patterns.
- DEX: no sockets/URLConnection, no addJavascriptInterface, no
  Runtime/exec, no DexClassLoader, no SMS/device-id APIs.
- debuggable=false, usesCleartextTraffic=false, allowBackup=false
  (changed from true in v2.5).
- Exported components: only the launcher MainActivity (required).
  No receivers/services/providers.
- WebView hardened: universal file-URL access OFF (was ON in v2.5),
  content access OFF, external navigation blocked (only
  file:///android_asset/ may load), media autoplay requires gesture.
  File-access-from-file-URLs stays ON because the packaged module
  bundle needs it; data is compiled in, zero runtime fetch.

## Honest note on the Play Protect warning
No virus/malware evidence was found in v2.5 or v2.5.1. The warning
appears because the app is sideloaded (not from Play Store) and signed
with a debug/unknown-developer certificate. This clean rebuild does
NOT guarantee the warning disappears. Real fixes: (1) sign with a
proper release keystore — but a different cert cannot install over the
current app, users must uninstall first and lose local history;
(2) publish on Google Play (developer account + review), after which
Play Protect treats it as a known Play app.
