#!/usr/bin/env bash
# Builds a signed release APK (arm64-v8a + x86_64).
# Usage: EXPO_PUBLIC_PROXY_URL=https://your-proxy.onrender.com \
#        SCANFIRST_KEYSTORE=/path/release.jks SCANFIRST_KEYSTORE_PASSWORD=... \
#        SCANFIRST_KEY_ALIAS=scanfirst SCANFIRST_KEY_PASSWORD=... ./scripts/build-apk.sh
set -eo pipefail
cd "$(dirname "$0")/.."
[ -n "$EXPO_PUBLIC_PROXY_URL" ] || { echo "Set EXPO_PUBLIC_PROXY_URL to the proxy base URL"; exit 1; }
[ -f "$SCANFIRST_KEYSTORE" ] || { echo "Set SCANFIRST_KEYSTORE to your release keystore"; exit 1; }
[ -n "$JAVA_HOME" ] || export JAVA_HOME=/opt/jdk-17
[ -n "$ANDROID_HOME" ] || export ANDROID_HOME=/opt/android-sdk
export NODE_ENV=production
# CLEAN=1 regenerates android/ from scratch; otherwise prebuild updates it in place so native builds stay incremental.
if [ "$CLEAN" = "1" ]; then npx expo prebuild -p android --clean --no-install; else npx expo prebuild -p android --no-install; fi
grep -q scanfirstRelease android/app/build.gradle || cat >> android/app/build.gradle <<'GRADLE'

// ScanFirst release signing (values come from the environment, never from the repo)
android {
    signingConfigs {
        scanfirstRelease {
            storeFile file(System.getenv("SCANFIRST_KEYSTORE"))
            storePassword System.getenv("SCANFIRST_KEYSTORE_PASSWORD")
            keyAlias System.getenv("SCANFIRST_KEY_ALIAS")
            keyPassword System.getenv("SCANFIRST_KEY_PASSWORD")
        }
    }
    buildTypes { release { signingConfig signingConfigs.scanfirstRelease } }
}
GRADLE
# Keep rules for androidx.startup / WorkManager initializers (used by expo-background-task), in case minify is turned on.
grep -q "androidx.startup.Initializer" android/app/proguard-rules.pro || cat >> android/app/proguard-rules.pro <<'PRO'
-keep class * extends androidx.startup.Initializer { <init>(); }
-keep class androidx.startup.** { *; }
-keep class androidx.work.** { *; }
-keep class * extends androidx.work.ListenableWorker { <init>(...); }
PRO
cd android
# Minify is off for release: R8 stripped the WorkManager initializer constructor and crashed the app on launch.
./gradlew assembleRelease -PreactNativeArchitectures=arm64-v8a,x86_64 -Pandroid.enableMinifyInReleaseBuilds=false -Pandroid.enableShrinkResourcesInReleaseBuilds=false --no-daemon --max-workers=4
mkdir -p ../release
cp app/build/outputs/apk/release/app-release.apk ../release/scanfirst.apk
echo "APK: $(cd .. && pwd)/release/scanfirst.apk"
