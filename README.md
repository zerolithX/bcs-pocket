# BCS Pocket v2.5.1

**Offline MCQ practice app for Bangladesh government job exams** — BCS, Bank, and Govt Grade 9–20.

[Version](https://www.google.com/search?q=https%3A%2F%2Fgithub.com%2FzerolithX%2Fbcs-pocket%2Freleases%2Ftag%2Fv2.5.1)



[License: MIT](https://www.google.com/search?q=LICENSE)

> [**Download BCS-Pocket-v2.5.1.apk (3.4 MB)**](https://www.google.com/search?q=https%3A%2F%2Fgithub.com%2FzerolithX%2Fbcs-pocket%2Freleases%2Fdownload%2Fv2.5.1%2FBCS-Pocket-v2.5.1.apk) · [**Release Notes**](https://www.google.com/search?q=https%3A%2F%2Fgithub.com%2FzerolithX%2Fbcs-pocket%2Freleases%2Ftag%2Fv2.5.1) · [**Website**](https://www.google.com/search?q=https%3A%2F%2Fbcspocket.github.io)

## Screenshots

<p align="center">
<img src="screenshots/promo/promo-1-home.png" alt="Home screen — 5 Segments, 32,963 MCQs" width="18%" />
<img src="screenshots/promo/promo-2-grade1213.png" alt="Govt Grade 12-13 subjects" width="18%" />
<img src="screenshots/promo/promo-3-practice.png" alt="Practice mode with bracket exam tag" width="18%" />
<img src="screenshots/promo/promo-4-examsets.png" alt="Separate Exam Sets" width="18%" />
<img src="screenshots/promo/promo-5-dark.png" alt="Dark and Light Mode" width="18%" />
</p>

## 5 Segments · 32,963 Questions

| Segment | Questions | Coverage | 
| ----- | ----- | ----- | 
| **BCS** | 5,306 | 10th–50th BCS Preliminary (41 exam sets) | 
| **Bank** | 6,910 | Bangladesh Bank, combined, and private banks (97 exam sets) | 
| **Govt Grade 9–11** | 12,793 | Govt & autonomous posts — Grade 9, 10, 11 (194 exam sets) | 
| **Govt Grade 12–13** | 2,083 | Grade 12: 319 · Grade 13: 1,764 (deduplicated from 2,167) | 
| **Govt Grade 14–20** | 5,871 | Govt Grade 14–20 previous-year exams | 
| **Total** | **32,963** | **All 5 segments · fully offline** | 

*v2.5.1 adds the new Govt Grade 12–13 segment (2,083 unique questions after removing 84 duplicates from 2,167 new entries), bringing the bank from 30,880 to 32,963 MCQs.*

## Key Features

* **Bracket exam tag on every MCQ** — see the exact exam source inline, e.g. `[24th BCS]`, `[Agrani Bank ...]`, `[NSI ...]`.

* **Subject-wise practice & full Exam Sets** — pick 10–50 shuffled questions per session or take full single-exam sets.

* **Real exam pacing & scoring** — timed page at 36 sec/question with `+1` correct, `−0.50` wrong, `0` skipped, plus answers and analysis after submitting.

* **Wrong notebook, history & search** — track your streak, accuracy, coverage (`Covered / 32,963`), and review missed questions anytime.

* **Hind Siliguri Bangla typography** — clean Bangla and English rendering with bundled local fonts.

* **Dark & Light mode** — switch themes instantly from the home screen.

* **100% offline** — all question data is compiled directly into the app bundle with zero runtime network fetches.

## Release Details

* **Package:** `com.zerolithx.bcspocket3`

* **Version:** `2.5.1` (`versionCode 26`)

* **Android compatibility:** `minSdk 21` (Android 5.0+) · `targetSdk 33`

* **APK size:** 3,413,661 bytes (\~3.4 MB)

* **APK SHA-256:** `8121d056d15df82a30cff7880801c02911de383c0f150415ebaeac25542c880e`

* **Offline audit:** 39/39 checks passed (`audit251.mjs`)

Updates directly over v2.5 (same signing certificate `72fb08f9…b6bc7`, local history and wrong-notebook data preserved).

## Security & Safety Declaration

Full report: [BCS-Pocket-v2.5.1-security-scan.md](https://www.google.com/search?q=BCS-Pocket-v2.5.1-security-scan.md)

* **Zero permissions** — no `uses-permission` entries in `AndroidManifest.xml`.

* **No native libraries (`.so`)** — single `classes.dex` WebView shell only.

* **No trackers, ads, or analytics SDKs** — zero network endpoints contacted.

* **No embedded secrets** — no API keys, tokens, passwords, private keys, or JWTs.

* **Hardened flags & WebView** — `debuggable=false`, `usesCleartextTraffic=false`, `allowBackup=false`, only the launcher `MainActivity` is exported, universal file-URL access and content access are disabled, and external navigation is blocked.

> **About Play Protect warnings:** No malware or virus was found in v2.5 or v2.5.1. Because the APK is sideloaded outside the Google Play Store and signed with a self-managed/debug certificate, Google Play Protect may display an "unknown developer / unsafe app" warning based on install source and signing status.

## Building from Source

See [`README-BUILD.md`](https://www.google.com/search?q=README-BUILD.md) for full JDK 17, Android SDK, and Bun build instructions. Never commit keystores or secrets (already excluded via `.gitignore`).

## Data & License

Question answers are third-party compiled for study and practice purposes (not official answer keys).

Released under the [MIT License](https://www.google.com/search?q=LICENSE).