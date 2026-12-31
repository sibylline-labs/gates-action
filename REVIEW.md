# Reviewing gates-action

Check a change against these.

## Trust and secrets

- A bearer token goes only to the host it was configured for. The receipt store request refuses every redirect, and a probe drops credential headers when a redirect changes origin.
- Plain `http://` is refused unless the host is loopback or the check opts in.
- No error, summary or attestation echoes a token or a matched secret value.
- Untrusted input (YAML, JSON, server replies, event files) is `unknown` until validated, and every read is bounded in size and time.
- Subprocesses run argv-only, with no shell.

## Fail closed

- A check that cannot observe what it asserts fails. A missing source, an unread body or a timeout is never a pass.
- A policy change in a pull request must not be able to weaken the gate that judges it.

## Structure

- `src/core/` imports no Node built-in and no higher plane.
- Every file under `src/` stays at or below 300 lines.
- Every error code is in the catalog and has a heading in `docs/ERRORS.md`.
- Outbound HTTP uses `HeraHttp`, not a new `fetch()` call.
- What the package owns is declared in `pragma.ts` (`bun run lint:pragma`).

## Releases and hygiene

- `dist/gates.mjs` is rebuilt and committed with any change under `src/` or `bin/`, and runs on Node 20 with no install.
- Actions in workflows are pinned by commit.
- No private tracker key, internal name or private link in the tree, commits or pull requests.
