#!/bin/sh
# 在任意目录执行都能定位网页。允许把数据和构建目录放到项目之外。
set -eu
umask 077
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
port=${PORT:-8765}
build=${BUILD_DIR:-"$here/.build"}
db=${DB_PATH:-"$here/data/smartroute.sqlite3"}
mkdir -p "$build" "$(dirname -- "$db")"
"${CC:-cc}" -std=c11 -Wall -Wextra -Wpedantic -O2 "$here/server.c" -o "$build/smartroute-$$" -pthread -lsqlite3
mv -f "$build/smartroute-$$" "$build/smartroute"
exec "$build/smartroute" "$port" "$db" "$here/../web"
