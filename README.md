<div align="center">

<img src="docs/icon.png" width="128" alt="BCS Pocket icon">

# BCS Pocket

**All previous-year BCS Preliminary questions in your pocket — real exam pressure, one timed page.**

5,342 questions from the 10th–50th BCS, organised by subject, topic and year.
Pick 10–50 questions, face them all on one page against the clock, submit when
you are ready, and get answers, explanations and an honest analysis of your
weak topics.

[![Release](https://img.shields.io/github/v/release/zerolithX/bcs-pocket?label=release&color=7c5cff)](https://github.com/zerolithX/bcs-pocket/releases)
[![Android](https://img.shields.io/badge/Android-5.0%2B-3ddc84?logo=android&logoColor=white)](#download)
[![Questions](https://img.shields.io/badge/questions-5%2C342-f5b301)](#question-bank)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Made with Java](https://img.shields.io/badge/made%20with-Java%20%7C%20no%20frameworks-orange)](#tech-stack)

<p align="center">
<img src="docs/promo-1-home.png" width="180" alt="Home — all BCS questions in one app">
<img src="docs/promo-2-subjects.png" width="180" alt="Subjects — topic-wise practice">
<img src="docs/promo-3-quiz.png" width="180" alt="Quiz — real exam timer">
<img src="docs/promo-4-result.png" width="180" alt="Result — score and weak topics">
<img src="docs/promo-5-history.png" width="180" alt="History and search">
</p>

</div>

---

## Download

Grab the latest APK from [**Releases**](https://github.com/zerolithX/bcs-pocket/releases/latest)
(currently **v1.4**), allow *Install unknown apps* for your file manager, and install.
Works offline — the full question bank is embedded in the app. Android 5.0 (API 21) or newer.

> The APK is debug-signed for direct installation; it is not on the Play Store yet.

## Why BCS Pocket?

Most MCQ apps drip-feed one question at a time, which creates no exam pressure
and hides how you actually manage time. BCS Pocket works like the real
Preliminary paper: **the whole set is in front of you, the clock is running,
your first answer stands, and nothing is revealed until you submit.**

## Features

| | |
|---|---|
| 📚 **5,342 previous-year questions** | 10th–50th BCS Preliminary, embedded for full offline use |
| 🗂️ **Subject → topic practice** | 10 subjects, ~60 topics — e.g. গণিত → শতকরা, বাংলাদেশ → সংবিধান |
| 📅 **Year-wise full sets** | Sit a complete 10th, 11th, … 50th BCS preliminary paper |
| 🔀 **Mixed Quiz — 52nd pattern** | বাংলা · English · বাংলাদেশ · আন্তর্জাতিক · গণিত, shuffled like the upcoming exam |
| 🏆 **Weekly model test** | 50 mixed questions in 30:00, 52nd-pattern style |
| ⏱️ **One-page timed exam** | 10 / 15 / 20 / 30 / 50 questions, all on a single scrollable page |
| 🧭 **Question palette** | Answered / unanswered at a glance, tap any number to jump |
| 📝 **Wrong notebook** | Every mistake is saved automatically for targeted revision |
| 📊 **Result analysis** | Score, subject breakdown, weak / needs-practice topics |
| 🔍 **Smart search** | Find any question across the whole bank instantly |
| 🔥 **Streak & history** | Daily streak, accuracy, and a reviewable record of every attempt |
| 🌗 **Dark + light themes** | Pixel-style dark UI with a remembered light-mode toggle |
| 🔤 **Baloo Da 2 Bangla** | Bangla text set in Baloo Da 2; English in Noto Sans |

## How a quiz works

1. **Choose** a subject topic, a year-wise set, the Mixed Quiz, or the weekly model test.
2. **Pick the size** — 10, 15, 20, 30 or 50 questions. Time is set at **36 seconds per question**,
   the real Preliminary pace:

   | Questions | 10 | 15 | 20 | 30 | 50 |
   |---|---|---|---|---|---|
   | Time | 6:00 | 9:00 | 12:00 | 18:00 | 30:00 |

3. **Answer on one page.** Questions are shuffled from the previous-year bank.
   Your **first tap is final** — like marking the OMR sheet, an answer cannot be changed.
4. **Submit whenever you are done** — after 30 seconds or at the last second.
   If time runs out, the paper is submitted automatically, exactly once.
5. **Get the full result:** score with **−0.50 per wrong answer** (skips cost nothing),
   the correct answer, an explanation/hint and the source exam for every question,
   plus a breakdown of which topics need practice. Mistakes go to your wrong notebook.

## Question bank

| Subject | Questions |
|---|---:|
| বাংলা ভাষা ও সাহিত্য | 1,008 |
| English Language & Literature | 977 |
| বাংলাদেশ বিষয়াবলি | 829 |
| আন্তর্জাতিক বিষয়াবলি | 743 |
| গাণিতিক যুক্তি | 564 |
| সাধারণ বিজ্ঞান | 517 |
| মানসিক দক্ষতা | 212 |
| কম্পিউটার ও তথ্যপ্রযুক্তি | 201 |
| ভূগোল, পরিবেশ ও দুর্যোগ ব্যবস্থাপনা | 165 |
| নৈতিকতা, মূল্যবোধ ও সুশাসন | 126 |
| **Total** | **5,342** |

> ⚠️ **Data note:** questions are compiled from previous-year BCS Preliminary papers.
> Answers and hints come from third-party sources, **not** an official BPSC answer key,
> so an occasional answer may differ from the official one. Some source papers are
> incomplete (e.g. the 19th BCS set is partial) and old current-affairs answers are
> bound to their exam year. Found a wrong answer? Please open an issue.

## Build from source

Requirements: JDK 17 and the Android SDK (compile SDK 34), or Android Studio.

```bash
git clone https://github.com/zerolithX/bcs-pocket.git
cd bcs-pocket
./build-apk.sh        # produces the debug APK
```

Or open the project in **Android Studio** and press ▶ Run.
The debug signing config expects a `debug.keystore` in the project root
(git-ignored); Android Studio generates one automatically, or create it with:

```bash
keytool -genkeypair -v -keystore debug.keystore -alias debug \
  -keyalg RSA -keysize 2048 -validity 10000 \
  -storepass android -keypass android -dname "CN=BCS Pocket"
```

## Tech stack

- **Pure Java** (Java 8), single-activity app — no UI framework, no third-party libraries
- Programmatic Android Views with a custom Pixel-style design system
- Question bank as embedded JSON (`app/src/main/assets/questions.json`), fully offline
- Progress, history and wrong notebook stored locally in `SharedPreferences`
- Fonts: [Baloo Da 2](https://fonts.google.com/specimen/Baloo+Da+2) (Bangla, OFL) + Noto Sans (English)
- `minSdk 21` · `targetSdk 33` · `compileSdk 34` · package `com.zerolithx.bcspocket3`

## Project structure

```
bcs-pocket/
├── app/src/main/
│   ├── java/com/zerolithx/bcspocket3/MainActivity.java   # the whole app
│   ├── assets/questions.json                            # 5,342 questions
│   ├── assets/fonts/                                    # Baloo Da 2 + Noto Sans
│   └── res/                                             # launcher icons
├── docs/                                                # README icon + screenshot
├── build-apk.sh                                         # one-command APK build
└── LICENSE                                              # MIT
```

## Contributing

Contributions are welcome — especially **answer corrections** with a source,
missing questions from incomplete years, and UI polish.

1. Fork the repo and create a branch.
2. Make your change (for data fixes, edit `questions.json` and note the exam + question).
3. Open a pull request describing what changed and why.

## License

[MIT](LICENSE) © zerolithX. Question content belongs to its respective sources;
this project is for personal study and is not affiliated with BPSC.
