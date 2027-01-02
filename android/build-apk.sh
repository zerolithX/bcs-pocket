#!/bin/bash
# BCS Pocket v2.5.1 — build APK from the prebuilt web bundle in
# android/app/src/main/assets (rebuild web first if you changed web/ source,
# see README-BUILD.md, then copy web/dist/* into android/app/src/main/assets/).
set -e
cd "$(dirname "$0")"
: "${JAVA_HOME:?Set JAVA_HOME to a JDK 17 install}"
: "${ANDROID_SDK_ROOT:?Set ANDROID_SDK_ROOT to your Android SDK}"
: "${KEYSTORE:?Set KEYSTORE to the path of YOUR signing keystore (never commit it)}"
: "${KEYSTORE_PASS:?Set KEYSTORE_PASS to your keystore password}"
export PATH="$JAVA_HOME/bin:$PATH"
BT="$ANDROID_SDK_ROOT/build-tools/34.0.0"
JAR="$ANDROID_SDK_ROOT/platforms/android-34/android.jar"
PROJ="$PWD"; OUT="$PROJ/build"
rm -rf "$OUT"; mkdir -p "$OUT/classes" "$OUT/dex"
"$BT/aapt2" compile --dir "$PROJ/app/src/main/res" -o "$OUT/res.zip"
"$BT/aapt2" link -o "$OUT/base.apk" -I "$JAR" \
  --manifest "$PROJ/app/src/main/AndroidManifest.xml" \
  -A "$PROJ/app/src/main/assets" "$OUT/res.zip" \
  --min-sdk-version 21 --target-sdk-version 33 \
  --version-code 26 --version-name 2.5.1
"$JAVA_HOME/bin/javac" -encoding UTF-8 -source 8 -target 8 -cp "$JAR" \
  -d "$OUT/classes" $(find "$PROJ/app/src/main/java" -name '*.java')
"$BT/d8" --lib "$JAR" --min-api 21 --output "$OUT/dex" $(find "$OUT/classes" -name '*.class')
cd "$OUT" && cp base.apk unsigned.apk && zip -q -0 unsigned.apk -j dex/classes.dex
"$BT/zipalign" -f -p 4 unsigned.apk aligned.apk
"$BT/apksigner" sign --min-sdk-version 21 \
  --ks "$KEYSTORE" --ks-pass "pass:$KEYSTORE_PASS" \
  --v1-signing-enabled true --v2-signing-enabled true --v3-signing-enabled true \
  --out "$PROJ/../BCS-Pocket-v2.5.1.apk" aligned.apk
"$BT/apksigner" verify --verbose --print-certs "$PROJ/../BCS-Pocket-v2.5.1.apk" | head -20
"$BT/aapt2" dump badging "$PROJ/../BCS-Pocket-v2.5.1.apk" | head -8
ls -lh "$PROJ/../BCS-Pocket-v2.5.1.apk"
