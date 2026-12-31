#!/usr/bin/env bash
set -euo pipefail

VERSION_NAME="${1:-$(node -p "require('./package.json').version")}"
BASE_CODE="$(node -p "require('./package.json').versionCode || 1")"
RUN_NUM="${GITHUB_RUN_NUMBER:-0}"
VERSION_CODE="${2:-$(( BASE_CODE > RUN_NUM ? BASE_CODE : RUN_NUM ))}"

echo "Applying native overlay: versionName=$VERSION_NAME versionCode=$VERSION_CODE"

RES=android/app/src/main/res
rm -rf "$RES/mipmap-anydpi-v26"
for d in "$RES"/mipmap-*; do
  [ -d "$d" ] || continue
  for n in ic_launcher ic_launcher_round ic_launcher_foreground; do
    cp icons/icon-512.png "$d/$n.png"
  done
done

# Copy Kotlin updater sources & remove default Java MainActivity to avoid duplicate class
OVERLAY_KT="native-overlay/app/src/main/java/com/vmappsstudio/timelinenotes"
OVERLAY_XML="native-overlay/app/src/main/res/xml/update_file_paths.xml"

if [ ! -d "$OVERLAY_KT" ]; then
  echo "::error::Missing $OVERLAY_KT directory in repository!"
  exit 1
fi
if [ ! -f "$OVERLAY_XML" ]; then
  echo "::error::Missing $OVERLAY_XML file in repository!"
  exit 1
fi

PKG_DIR=android/app/src/main/java/com/vmappsstudio/timelinenotes
mkdir -p "$PKG_DIR"
rm -f "$PKG_DIR/MainActivity.java"
cp "$OVERLAY_KT"/*.kt "$PKG_DIR/"

mkdir -p "$RES/xml"
cp "$OVERLAY_XML" "$RES/xml/"

# Patch AndroidManifest.xml with INTERNET, REQUEST_INSTALL_PACKAGES, and update FileProvider paths
python3 - << 'EOF'
from pathlib import Path
import re

manifest = Path("android/app/src/main/AndroidManifest.xml")
text = manifest.read_text(encoding="utf-8")

for perm in (
    "android.permission.INTERNET",
    "android.permission.REQUEST_INSTALL_PACKAGES",
):
    if perm not in text:
        text = text.replace(
            "<application",
            f'    <uses-permission android:name="{perm}" />\n\n    <application',
            1,
        )

if "android.support.FILE_PROVIDER_PATHS" in text:
    text = re.sub(
        r'android:resource="@xml/file_paths"',
        'android:resource="@xml/update_file_paths"',
        text,
    )
elif "androidx.core.content.FileProvider" not in text:
    provider = """
        <provider
            android:name="androidx.core.content.FileProvider"
            android:authorities="${applicationId}.fileprovider"
            android:exported="false"
            android:grantUriPermissions="true">
            <meta-data
                android:name="android.support.FILE_PROVIDER_PATHS"
                android:resource="@xml/update_file_paths" />
        </provider>
"""
    text = text.replace("</application>", provider + "    </application>", 1)

manifest.write_text(text, encoding="utf-8")
EOF

# Patch android/build.gradle and android/app/build.gradle for Kotlin, versionCode/versionName, and VM_KEYSTORE_* release signing
python3 - "$VERSION_CODE" "$VERSION_NAME" << 'EOF'
from pathlib import Path
import re, sys

vcode, vname = sys.argv[1], sys.argv[2]

root_gradle = Path("android/build.gradle")
rt = root_gradle.read_text(encoding="utf-8")
if "kotlin-gradle-plugin" not in rt:
    rt = re.sub(
        r"(dependencies\s*\{)",
        r'\1\n        classpath "org.jetbrains.kotlin:kotlin-gradle-plugin:2.1.0"',
        rt,
        count=1,
    )
root_gradle.write_text(rt, encoding="utf-8")

app_gradle = Path("android/app/build.gradle")
at = app_gradle.read_text(encoding="utf-8")
if "kotlin-android" not in at and "org.jetbrains.kotlin.android" not in at:
    at = re.sub(
        r"(apply plugin:\s*'com\.android\.application')",
        r"\1\napply plugin: 'org.jetbrains.kotlin.android'",
        at,
        count=1,
    )
at = re.sub(r"versionCode\s+\d+", f"versionCode {vcode}", at, count=1)
at = re.sub(r'versionName\s+"[^"]+"', f'versionName "{vname}"', at, count=1)
if "kotlinOptions" not in at:
    at = re.sub(
        r"(compileOptions\s*\{[^}]*\})",
        r"\1\n    kotlinOptions {\n        jvmTarget = '21'\n    }",
        at,
        count=1,
    )

if "signingConfigs" not in at:
    signing_block = """
    signingConfigs {
        release {
            def ksPath = System.getenv("VM_KEYSTORE_PATH")
            if (ksPath) {
                storeFile file(ksPath)
                storePassword System.getenv("VM_KEYSTORE_PASSWORD")
                keyAlias System.getenv("VM_KEY_ALIAS")
                keyPassword System.getenv("VM_KEY_PASSWORD")
            }
        }
    }
"""
    at = re.sub(
        r"(buildTypes\s*\{[\s\S]*?release\s*\{)",
        r"\1\n            if (System.getenv('VM_KEYSTORE_PATH')) signingConfig signingConfigs.release",
        at,
        count=1,
    )
    at = re.sub(r"(buildTypes\s*\{)", signing_block + r"\n    \1", at, count=1)

app_gradle.write_text(at, encoding="utf-8")
EOF

echo "Native overlay applied successfully."
