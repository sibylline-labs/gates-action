#!/usr/bin/env bash
# Resolve execution mode for gates-action (v1 hosted eris gate ci vs v2 zero-SaaS engine).
#
# Inputs (environment):
#   GATES_MODE       auto | v1 | v2 | plan (v2 engine, preflight only)
#   GATES_PACK       optional v2 check pack ref or path
#   GATES_POLICY     optional v2 policy path (e.g. gates.yaml)
#   GATES_WORKDIR    working directory (default: .)
#   ERIS_YAKS_TOKEN  optional v1 Gates service token
#   GITHUB_OUTPUT    path to append `mode=<v1|v2>`
set -euo pipefail

mode="${GATES_MODE:-auto}"
pack="${GATES_PACK:-}"
policy="${GATES_POLICY:-}"
workdir="${GATES_WORKDIR:-.}"
token="${ERIS_YAKS_TOKEN:-}"

case "$mode" in
  v1|v2)
    resolved="$mode"
    ;;
  plan)
    resolved="v2"
    ;;
  auto|"")
    if [ -n "$pack" ] || [ -n "$policy" ]; then
      resolved="v2"
    elif [ -n "$token" ]; then
      resolved="v1"
    elif [ -f "$workdir/gates.yaml" ]; then
      resolved="v2"
    else
      resolved="v1"
    fi
    ;;
  *)
    echo "::error::invalid mode '$mode'; expected auto, v1, v2, or plan"
    exit 1
    ;;
esac

if [ "$resolved" = "v1" ] && [ -z "$token" ]; then
  echo "::error::v1 mode requires the 'token' input, or set 'pack' / 'policy' (e.g. pack: launch-readiness@1) for zero-SaaS v2 mode"
  exit 1
fi

if [ -n "${GITHUB_OUTPUT:-}" ]; then
  printf 'mode=%s\n' "$resolved" >> "$GITHUB_OUTPUT"
else
  printf 'mode=%s\n' "$resolved"
fi
