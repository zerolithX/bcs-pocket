#!/bin/bash
# Build BCS Pocket APK. Requires JDK 17 + Android SDK build-tools 34.
# Env: JAVA_HOME, ANDROID_SDK (or SDK), KEYSTORE (debug keystore path; never commit it)
set -e
SDK=${ANDROID_SDK:-$HOME/Android/Sdk}; BT=$SDK/build-tools/34.0.0; JAR=$SDK/platforms/android-34/android.jar
PROJ=$(cd "$(dirname "$0")" && pwd); OUT=$PROJ/build; rm -rf $OUT; mkdir -p $OUT/classes $OUT/dex
$BT/aapt2 compile --dir $PROJ/app/src/main/res -o $OUT/res.zip
$BT/aapt2 link -o $OUT/base.apk -I $JAR --manifest $PROJ/app/src/main/AndroidManifest.xml -A $PROJ/app/src/main/assets $OUT/res.zip --min-sdk-version 21 --target-sdk-version 33 --version-code 23 --version-name 2.3
$JAVA_HOME/bin/javac -encoding UTF-8 -source 8 -target 8 -cp $JAR -d $OUT/classes $(find $PROJ/app/src/main/java -name '*.java')
$BT/d8 --lib $JAR --min-api 21 --output $OUT/dex $(find $OUT/classes -name '*.class')
cd $OUT && cp base.apk unsigned.apk && zip -q -0 unsigned.apk -j dex/classes.dex
$BT/zipalign -f -p 4 unsigned.apk aligned.apk
$BT/apksigner sign --min-sdk-version 21 --ks ${KEYSTORE:?set KEYSTORE to your debug keystore} --ks-pass pass:android --v1-signing-enabled true --v2-signing-enabled true --v3-signing-enabled true --out $PROJ/BCS-Pocket-v2.3.apk aligned.apk
ls -lh $PROJ/BCS-Pocket-v2.3.apk
