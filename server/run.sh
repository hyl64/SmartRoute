#!/bin/sh
set -eu
umask 077
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
cd "$here/.."
build=${BUILD_DIR:-"$here/.build"}
db=${DB_PATH:-"$here/data/platform.sqlite3"}
web=${WEB_ROOT:-"$here/../web/dist"}
mkdir -p "$build" "$(dirname -- "$db")"
libs="-lsqlite3 -ljson-c"
if [ -f "$here/.build/include/sqlite3.h" ] && [ -f "$here/.build/include/json-c/json.h" ]; then
  libs="-l:libsqlite3.so.0 -l:libjson-c.so.5"
fi
"${CC:-cc}" -std=c11 -O2 -Wall -Wextra -Wpedantic -Werror -I"$here/.build/include" \
  server/server.c server/service.c server/commands.c server/state.c server/reports.c core/demo.c \
  core/smartroute.c core/campus.c core/dispatch.c core/simulation.c \
  -pthread $libs -lm -o "$build/smartroute-$$"
mv -f "$build/smartroute-$$" "$build/smartroute"
exec "$build/smartroute" "${PORT:-8767}" "$db" "$web"
