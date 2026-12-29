#!/usr/bin/env bash
# Builds an installable debug APK without Gradle, using only Android SDK build tools.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

SDK="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-/usr/local/lib/android/sdk}}"
if [ ! -d "$SDK" ]; then
  echo "Android SDK not found at $SDK" >&2
  exit 1
fi

BT="$(ls -d "$SDK"/build-tools/* 2>/dev/null | sort -V | tail -1)"
PLATFORM="$(ls -d "$SDK"/platforms/android-* 2>/dev/null | sort -V | tail -1)"
if [ -z "$BT" ] || [ -z "$PLATFORM" ]; then
  echo "Missing build-tools or platform in $SDK" >&2
  ls "$SDK" >&2 || true
  exit 1
fi
ANDROID_JAR="$PLATFORM/android.jar"
echo "SDK: $SDK"
echo "Build tools: $BT"
echo "Platform: $PLATFORM"

OUT="$ROOT/android/build"
rm -rf "$OUT"
mkdir -p "$OUT/classes" "$OUT/gen" "$OUT/dex"

# 1. Compile Java
javac -source 8 -target 8 -Xlint:-options -bootclasspath "$ANDROID_JAR" \
  -d "$OUT/classes" android/MainActivity.java

# 2. Dex
"$BT/d8" --release --lib "$ANDROID_JAR" --min-api 24 \
  --output "$OUT/dex" $(find "$OUT/classes" -name '*.class')

# 3. Link resources + assets
"$BT/aapt2" link -o "$OUT/base.apk" \
  -I "$ANDROID_JAR" \
  --manifest android/AndroidManifest.xml \
  -A android/assets \
  --java "$OUT/gen" \
  --min-sdk-version 24 --target-sdk-version 34

# 4. Put classes.dex in the APK
cp "$OUT/dex/classes.dex" "$OUT/classes.dex"
(cd "$OUT" && zip -q -j base.apk classes.dex)

# 5. Align
"$BT/zipalign" -f 4 "$OUT/base.apk" "$OUT/aligned.apk"

# 6. Sign with a local debug key
if [ ! -f "$OUT/zombi.keystore" ]; then
  keytool -genkeypair -keystore "$OUT/zombi.keystore" -alias zombi \
    -keyalg RSA -keysize 2048 -validity 10000 \
    -storepass android -keypass android \
    -dname "CN=Zombi, O=Minima, C=AZ" >/dev/null 2>&1
fi
"$BT/apksigner" sign --ks "$OUT/zombi.keystore" --ks-key-alias zombi \
  --ks-pass pass:android --key-pass pass:android \
  --out "$OUT/ZombiSagQalma.apk" "$OUT/aligned.apk"

"$BT/apksigner" verify --verbose "$OUT/ZombiSagQalma.apk" | head -5
ls -lh "$OUT/ZombiSagQalma.apk"
echo "APK OK: $OUT/ZombiSagQalma.apk"
