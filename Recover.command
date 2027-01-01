#!/bin/bash
# Download the v1.0.2 Windows release as data only. Do not run the EXE.
set -euo pipefail
umask 077
cd "$(dirname "$0")"
export PATH="$PATH:/opt/homebrew/bin:/usr/local/bin"
base='https://github.com/Yomisana/LBS-Desktop/releases/download/v1.0.2'
name='Little-Big-Snake-of-Yomisana-Installer.exe'
mkdir -p recovered
dir=$(mktemp -d "$PWD/recovered/v1.0.2-XXXXXX")
printf '輸出資料夾 %s\n' "$dir"

download() {
  curl --fail --silent --show-error --location --proto '=https' --proto-redir '=https' \
    --retry 2 --connect-timeout 15 --max-time 240 --output "$2" "$base/$1"
}

echo '正在取得發行檔校驗值…'
download latest.yml "$dir/latest.yml"
expected=$(awk '/^sha512:[[:space:]]/ {print $2; exit}' "$dir/latest.yml" | tr -d "\r'\"")
if [[ -z "$expected" ]]; then
  echo 'latest.yml 缺少 SHA-512，停止下載。' >&2
  exit 1
fi

echo '正在下載 LBS Desktop v1.0.2…'
download "$name" "$dir/download.part"
size=$(wc -c < "$dir/download.part")
actual=$(openssl dgst -sha512 -binary "$dir/download.part" | openssl base64 -A)
if [[ "$size" -ne 64351528 || "$actual" != "$expected" ]]; then
  echo '檔案大小或 SHA-512 不符，已停止。請勿使用 download.part。' >&2
  exit 1
fi
mv "$dir/download.part" "$dir/$name"
printf '大小與 SHA-512 驗證通過。已儲存 %s\n' "$dir/$name"
if [[ "$(uname -s)" == Darwin ]]; then
  open -R "$dir/$name" || true
fi

if [[ -f tools/recover.cjs ]] && ([[ -n "${LBS_7ZIP:-}" ]] || command -v 7zz || command -v 7z) >/dev/null &&
    command -v node >/dev/null && node -e 'const [a,b]=process.versions.node.split(".").map(Number); process.exit(+(a<22 || (a===22 && b<12)))'; then
  node tools/recover.cjs "$dir/$name"
else
  echo '下載已完成。解包需要專案內的 tools/recover.cjs、Node.js 22.12 以上和 7-Zip。'
fi
