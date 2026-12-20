#!/bin/bash

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
ENV_FILE="$ROOT_DIR/.env.local"
ANDROID_GRADLE_FILE="$ROOT_DIR/android/app/build.gradle"
ANDROID_OUTPUT_METADATA="$ROOT_DIR/android/app/build/outputs/apk/release/output-metadata.json"
SOURCE_APK="$ROOT_DIR/android/app/build/outputs/apk/release/app-release.apk"

usage() {
  cat <<'EOF'
用法：
  NEXT_PUBLIC_SERVER_BASE=https://your-replica.example ./scripts/build_apk.sh <version>

示例：
  NEXT_PUBLIC_SERVER_BASE=https://your-replica.example ./scripts/build_apk.sh 1.4.0

说明：
  - NEXT_PUBLIC_VERSION 是发包单一版本源
  - APK 内 API 地址必须由 NEXT_PUBLIC_SERVER_BASE 指定，指向本副本自己的服务
  - 不能把原作者站点打进安装包
  - Android versionName 会同步为同一版本号
  - Android versionCode 由语义化版本推导：major * 10000 + minor * 100 + patch
EOF
}

if [ $# -ne 1 ]; then
  usage
  exit 1
fi

VERSION="$1"
if [[ ! "$VERSION" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]]; then
  echo "❌ 非法版本号：$VERSION"
  echo "   版本号必须是 x.y.z 格式，例如 1.4.0"
  exit 1
fi

SERVER_BASE="${NEXT_PUBLIC_SERVER_BASE:-}"
if [ -z "$SERVER_BASE" ]; then
  echo "❌ 需要设置 NEXT_PUBLIC_SERVER_BASE，指向本副本自己的服务地址"
  exit 1
fi

case "$SERVER_BASE" in
  *two-moons.site*)
    echo "❌ 不能把原作者站点打进安装包"
    exit 1
    ;;
esac

IFS="." read -r MAJOR MINOR PATCH <<<"$VERSION"
VERSION_CODE=$((MAJOR * 10000 + MINOR * 100 + PATCH))

if [ "$VERSION_CODE" -le 0 ]; then
  echo "❌ 生成的 versionCode 非法：$VERSION_CODE"
  exit 1
fi

echo "🚀 开始 Android 发包流程"
echo "📌 版本号：$VERSION"
echo "📌 versionCode：$VERSION_CODE"
echo "📌 API：$SERVER_BASE"

if [ -f "$ENV_FILE" ]; then
  node - "$ENV_FILE" "$VERSION" <<'NODE'
const fs = require("fs");

const [envFile, version] = process.argv.slice(2);
const content = fs.readFileSync(envFile, "utf8");
const nextLine = `NEXT_PUBLIC_VERSION=${version}`;
const updated = content.match(/^NEXT_PUBLIC_VERSION=.*/m)
  ? content.replace(/^NEXT_PUBLIC_VERSION=.*/m, nextLine)
  : `${content.trimEnd()}\n\n${nextLine}\n`;

fs.writeFileSync(envFile, updated);
NODE
fi

node - "$ANDROID_GRADLE_FILE" "$VERSION" "$VERSION_CODE" <<'NODE'
const fs = require("fs");

const [gradleFile, versionName, versionCode] = process.argv.slice(2);
const content = fs.readFileSync(gradleFile, "utf8");

const next = content
  .replace(/versionCode\s+\d+/, `versionCode ${versionCode}`)
  .replace(/versionName\s+"[^"]+"/, `versionName "${versionName}"`);

if (next === content) {
  throw new Error("未找到可更新的 Android 版本号字段");
}

fs.writeFileSync(gradleFile, next);
NODE

echo "📝 已同步版本源："
echo "   - $ANDROID_GRADLE_FILE"

echo "📦 执行静态导出..."
cd "$ROOT_DIR"
NEXT_PUBLIC_SERVER_BASE="$SERVER_BASE" yarn export

echo "🔄 同步 Capacitor Android 资源..."
npx cap sync android

echo "🏗️  构建 release APK..."
cd "$ROOT_DIR/android"
./gradlew assembleRelease

if [ ! -f "$SOURCE_APK" ]; then
  echo "❌ 未找到 APK：$SOURCE_APK"
  exit 1
fi

echo "🔍 校验产物..."
node - "$ANDROID_OUTPUT_METADATA" "$VERSION" "$VERSION_CODE" <<'NODE'
const fs = require("fs");

const [metadataFile, expectedVersion, expectedCode] = process.argv.slice(2);
const data = JSON.parse(fs.readFileSync(metadataFile, "utf8"));
const element = data?.elements?.[0];

if (!element) {
  throw new Error("output-metadata.json 缺少 elements[0]");
}

if (String(element.versionName) !== expectedVersion) {
  throw new Error(
    `versionName 不一致：${element.versionName} !== ${expectedVersion}`
  );
}

if (String(element.versionCode) !== String(expectedCode)) {
  throw new Error(
    `versionCode 不一致：${element.versionCode} !== ${expectedCode}`
  );
}
NODE

echo "✅ 发包完成"
echo "📦 APK：$SOURCE_APK"
echo "🌐 APK 内 API：$SERVER_BASE"
echo "📌 前端版本：$VERSION"
echo "📌 Android versionName：$VERSION"
echo "📌 Android versionCode：$VERSION_CODE"
