<div align="center">

<img src="docs/icon.png" width="128" alt="BCS Pocket icon">

# BCS Pocket

**BCS + Bank + Govt Grade 9–11 previous-year MCQs in your pocket — real exam pressure, one timed page.**

25,009 previous-year questions in 3 segments. Every MCQ shows the exam it came
from in brackets — `[24th BCS]`, `[Agrani Bank Senior Officer 2017]`,
`[NSI Assistant Director 2025]`. Pick 10–50 questions, face them all on one
page against the clock, submit when you are ready, and get answers and an
honest analysis of your weak topics. Fully offline, no account, no ads.

[![Release](https://img.shields.io/github/v/release/zerolithX/bcs-pocket?label=release&color=7c5cff)](https://github.com/zerolithX/bcs-pocket/releases)
[![Android](https://img.shields.io/badge/Android-5.0%2B-3ddc84?logo=android&logoColor=white)](#download)
[![Questions](https://img.shields.io/badge/questions-25%2C009-f5b301)](#question-bank)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

<p align="center">
<img src="docs/promo-1-home.png" width="170" alt="Home — 3 segments: BCS, Bank, Other Grade 9/10">
<img src="docs/promo-2-subjects.png" width="170" alt="Subjects — topic-wise practice">
<img src="docs/promo-3-quiz.png" width="170" alt="Quiz — bracket exam tag on every MCQ">
<img src="docs/promo-4-result.png" width="170" alt="Result — score and analysis">
<img src="docs/promo-5-grade.png" width="170" alt="Govt Grade 9/10/11 exam sets">
</p>

</div>

---

## Download

Grab the latest APK from [**Releases**](https://github.com/zerolithX/bcs-pocket/releases/latest)
(currently **v2.3**), allow *Install unknown apps* for your file manager, and install.
Works offline — the full question bank is embedded in the app. Android 5.0 (API 21) or newer.

> The APK is debug-signed for direct installation; it is not on the Play Store yet.

Website: **https://bcspocket.github.io/**

## 🛡 Safety declaration

**Why does Android / Play Protect warn?** BCS Pocket is debug-signed and not on
the Play Store yet, so Android may show an “unknown developer / install unknown
apps” warning when you sideload it. That is a sideload warning — it does not
mean a virus was found.

- **Permissions: none.** No internet, contacts, files, camera, microphone or
  location permission. Fully offline — no account, no ads, no tracking.
- **Open source:** full source is in this repo. Inside the APK there are only
  the app screens and question data — no native (`.so`) libraries.
- **Verify the exact file (v2.3 APK SHA-256):**
  `fd867e87b6556ba759b76e34cd152b5a454b6935089b88f4ed544ee60e447c54`
  Check this hash yourself on
  [VirusTotal](https://www.virustotal.com/gui/file/fd867e87b6556ba759b76e34cd152b5a454b6935089b88f4ed544ee60e447c54)
  before installing.

![Safety check](docs/safety-check.png)

> Honest note: no software can be guaranteed 100% risk-free. We publish the
> hash and source so you can verify instead of trusting a claim.


## 3 segments

| Segment | Questions | What is inside |
|---|---:|---|
| **BCS** | 5,306 | 10th–50th BCS Preliminary, subject → chapter practice + year-wise full sets |
| **Bank** | 6,910 | Bangladesh Bank, combined/state-owned banks and private banks — subject practice + exam sets |
| **Other Grade 9/10** | 12,793 | Govt & autonomous posts, with a Grade 9 / 10 / 11 filter inside (8,121 / 3,747 / 925) |
| **Total** | **25,009** | Every MCQ tagged with its source exam in brackets |

## Features

| | |
|---|---|
| 🏷️ **Bracket exam tag** | Every MCQ shows where it came from — `[24th BCS]`, `[Uttara Bank Probationary Officer 2021]`, `[Petrobangla Assistant Manager 2024]` |
| 🗂️ **Subject practice per segment** | বাংলা, English, গাণিতিক যুক্তি, GK, ICT, Analytical and more, inside each segment |
| 📅 **Exam-wise full sets** | Sit a real past paper: a BCS year, a bank exam, or a Grade 9/10/11 post |
| ⏱️ **One-page timed exam** | 10 / 15 / 20 / 30 / 50 questions on a single page, 36 seconds per question |
| ✍️ **First answer stays** | Your first tap is final, like marking the OMR sheet |
| 📊 **Result & analysis** | Score with −0.50 per wrong answer, subject breakdown, weak topics |
| 📝 **Wrong notebook** | Every mistake saved automatically for targeted revision |
| 🔍 **Search** | Find any question across all 25,009, by topic, post or exam name |
| 🔥 **History & streak** | Past results, accuracy and a daily streak, saved on your phone |
| 🌗 **Dark + light** | Both themes, remembered |
| 🔤 **Hind Siliguri** | Bangla and English set in Hind Siliguri, bundled offline |
| 📴 **Fully offline** | No account, no ads, no network needed |

## How a quiz works

1. **Choose a segment** — BCS, Bank, or Other Grade 9/10.
2. **Pick** a subject, a chapter, or a full exam set, then the size:
   10, 15, 20, 30 or 50 questions (6:00 to 30:00 on the clock).
3. **Answer on one page.** Your first tap is final.
4. **Submit anytime.** If time runs out, the paper submits automatically.
5. **Review** — score, correct answers, weak topics, wrong notebook.

## Question bank

Questions are previous-year MCQs collected from publicly accessible sources.
Coverage is large but **not literally every bank and Grade 9/10/11 exam held
since 2005** — some papers exist only in paid books or login-only apps, and
some Grade-segment questions come from post-labelled sources without a year
(those show the post name only; no year is invented).

Answers are third-party compiled, **not official answer keys** from BPSC,
Bangladesh Bank or any recruiting authority. A few old current-affairs
answers were correct only for their exam year.

## Build from source

The app is a React + TypeScript web UI (`web/`) bundled into a small Android
WebView shell (`android/`). The question bank is compiled into the JS bundle,
so the app needs no network and no runtime file fetch.

```bash
# 1. Web bundle (Bun)
cd web
bun add bun-plugin-tailwind react react-dom lucide-react
bun run build.mjs          # outputs web/dist

# 2. Copy the bundle into the Android assets
cp -r dist/* ../android/app/src/main/assets/

# 3. APK (JDK 17 + Android SDK build-tools 34)
cd ../android
export JAVA_HOME=/path/to/jdk17
export ANDROID_SDK=$HOME/Android/Sdk
export KEYSTORE=/path/to/your/debug.keystore   # never commit a keystore
./build-apk.sh             # outputs android/BCS-Pocket-v2.3.apk
```

## Changelog

### v2.3
- 3 segments: BCS (5,306) + Bank (6,910) + Other Grade 9/10 with Grade 9/10/11
  filter (12,793) = **25,009 MCQs**
- Bracket exam tag on every MCQ
- Hind Siliguri font, bundled offline
- Fixed the v2.1 infinite "Loading questions" bug (question bank now compiled
  into the app bundle, zero runtime fetch)
- Full bug audit: 9 bugs fixed (mid-exam save, search ranking, duplicate
  questions in a set, setup count cap, Android back button, and more)

### v1.4 (history)
- BCS-only release: 5,342 questions, 10th–50th BCS.

## License

[MIT](LICENSE). Question content belongs to the respective exam authorities
and third-party compilers; it is included for study purposes.
