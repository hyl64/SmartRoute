#!/bin/sh
set -eu
cd "$(dirname "$0")"
build=$(mktemp -d)
trap 'rm -f "$build/graph" "$build/dispatch"; rmdir "$build"' EXIT
flags="-std=c11 -O2 -Wall -Wextra -Werror -Wpedantic"
"${CC:-cc}" $flags smartroute.c test_core.c -lm -o "$build/graph"
"$build/graph"
"${CC:-cc}" $flags smartroute.c campus.c dispatch.c simulation.c test_dispatch.c -lm -o "$build/dispatch"
"$build/dispatch"
