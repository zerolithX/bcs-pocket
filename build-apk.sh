#!/bin/bash
set -e
export JAVA_HOME=$HOME/workspace/android-build/tools/jdk-17.0.21.1+2; export PATH=$JAVA_HOME/bin:$PATH
SDK=$HOME/workspace/android-build/tools/sdk
BT=$SDK/build-tools/34.0.0
JAR=$SDK/platforms/android-34/android.jar
PROJ=$HOME/workspace/bcs-pocket-android
OUT=$PROJ/build; rm -rf $OUT; mkdir -p $OUT/classes $OUT/dex
$BT/aapt2 compile --dir $PROJ/app/src/main/res -o $OUT/res.zip
$BT/aapt2 link -o $OUT/base.apk -I $JAR --manifest $PROJ/app/src/main/AndroidManifest.xml -A $PROJ/app/src/main/assets $OUT/res.zip --min-sdk-version 24 --target-sdk-version 34 --version-code 2 --version-name 1.1
$JAVA_HOME/bin/javac -encoding UTF-8 -source 17 -target 17 -cp $JAR -d $OUT/classes $(find $PROJ/app/src/main/java -name '*.java')
$BT/d8 --lib $JAR --min-api 24 --output $OUT/dex $(find $OUT/classes -name '*.class')
cd $OUT && cp base.apk unsigned.apk && zip -q unsigned.apk -j dex/classes.dex
$BT/zipalign -f 4 unsigned.apk aligned.apk
[ -f $PROJ/debug.keystore ] || $JAVA_HOME/bin/keytool -genkeypair -keystore $PROJ/debug.keystore -storepass android -keypass android -alias debug -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=BCS Pocket"
$BT/apksigner sign --ks $PROJ/debug.keystore --ks-pass pass:android --out $HOME/workspace/your_files/bcs-pocket-app/BCS-Pocket.apk aligned.apk
$BT/apksigner verify --verbose $HOME/workspace/your_files/bcs-pocket-app/BCS-Pocket.apk
ls -lh $HOME/workspace/your_files/bcs-pocket-app/BCS-Pocket.apk
