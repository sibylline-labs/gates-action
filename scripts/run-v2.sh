#!/usr/bin/env bash
# Run zero-SaaS Composable Gates v2 evaluation inside GitHub Actions using the
# bundled Node ESM CLI (dist/gates.mjs). Zero external account or eris install required.
set -euo pipefail

: "${GITHUB_ACTION_PATH:?GITHUB_ACTION_PATH is not set}"

gates_bin="$GITHUB_ACTION_PATH/dist/gates.mjs"
if [ ! -f "$gates_bin" ]; then
  echo "::error::bundled v2 engine missing at $gates_bin"
  exit 1
fi

command="eval"
args=(eval --format github)
if [ "${GATES_MODE:-}" = "plan" ]; then
  command="plan"
  args=(plan --format github-matrix --explain)
fi

if [ -n "${GATES_WORKDIR:-}" ]; then
  args+=(--cwd "$GATES_WORKDIR")
fi

if [ -n "${GATES_PACK:-}" ]; then
  IFS=',' read -r -a pack_items <<< "$GATES_PACK"
  for item in "${pack_items[@]}"; do
    trimmed="$(printf '%s' "$item" | xargs)"
    if [ -n "$trimmed" ]; then
      args+=(--pack "$trimmed")
    fi
  done
fi

if [ -n "${GATES_CHECK:-}" ]; then
  IFS=',' read -r -a check_items <<< "$GATES_CHECK"
  for item in "${check_items[@]}"; do
    trimmed="$(printf '%s' "$item" | xargs)"
    if [ -n "$trimmed" ]; then
      args+=(--check "$trimmed")
    fi
  done
fi

if [ -n "${GATES_POLICY:-}" ]; then
  args+=(--policy "$GATES_POLICY")
fi

if [ -n "${GATES_BASE_REF:-}" ]; then
  args+=(--base "$GATES_BASE_REF")
fi

if [ -n "${GATES_LABELS:-}" ]; then
  args+=(--label "$GATES_LABELS")
fi

if [ -n "${GATES_SURFACE:-}" ]; then
  args+=(--surface "$GATES_SURFACE")
fi

if [ -n "${GATES_ATTESTATIONS_IN:-}" ]; then
  args+=(--skip-attested "$GATES_ATTESTATIONS_IN")
fi

# The hosted cache needs both inputs; a token alone still serves hosted receipts.
if [ -n "${GATES_CACHE_URL:-}" ] && [ -n "${GATES_RECEIPT_TOKEN:-}" ]; then
  args+=(--api-url "$GATES_CACHE_URL" --token-env GATES_RECEIPT_TOKEN)
fi

if [ "${GATES_REQUIRE_CACHE:-}" = "true" ]; then
  args+=(--require-cache)
fi

if [ "$command" = "eval" ]; then
  if [ -n "${GATES_ONBOARDING_URL:-}" ]; then
    args+=(--onboarding-url "$GATES_ONBOARDING_URL")
  fi

  if [ -n "${GATES_MANDATE_PROOF:-}" ]; then
    args+=(--mandate-proof "$GATES_MANDATE_PROOF")
  fi

  if [ -n "${GATES_WAIVER_PROOF:-}" ]; then
    args+=(--waiver-proof "$GATES_WAIVER_PROOF")
  fi

  if [ -n "${GATES_ISSUE:-}" ]; then
    args+=(--issue "$GATES_ISSUE")
  fi

  if [ -n "${GATES_RECEIPTS:-}" ]; then
    args+=(--receipts "$GATES_RECEIPTS")
  elif [ -n "${GATES_RECEIPT_TOKEN:-}" ] && [ -n "${GATES_API_URL:-}" ] && [ -z "${GATES_RECEIPT_STORE_URL:-}" ]; then
    export GATES_RECEIPT_STORE_URL="$GATES_API_URL"
  fi

  out_path="${GATES_ATTESTATIONS_OUT:-}"
  if [ -z "$out_path" ] && [ -n "${RUNNER_TEMP:-}" ]; then
    out_path="$RUNNER_TEMP/gate-attestations.json"
  fi
  if [ -n "$out_path" ]; then
    args+=(--out "$out_path")
  fi

  if [ -n "${GATES_PR_COMMENT_OUT:-}" ]; then
    args+=(--pr-comment "$GATES_PR_COMMENT_OUT")
  fi

  if [ -n "${GATES_AGENT:-}" ]; then
    args+=(--agent "$GATES_AGENT" --linear-extension)
  fi

  if [ -n "${GATES_MODEL:-}" ]; then
    args+=(--model "$GATES_MODEL")
  fi

  if [ -n "${GATES_SIGN_KEY:-}" ]; then
    args+=(--sign-key "$GATES_SIGN_KEY")
  fi
fi

if [ -n "${GITHUB_STEP_SUMMARY:-}" ]; then
  args+=(--github-step-summary "$GITHUB_STEP_SUMMARY")
fi

if [ -n "${GITHUB_OUTPUT:-}" ]; then
  args+=(--github-output "$GITHUB_OUTPUT")
fi

node "$gates_bin" "${args[@]}"
