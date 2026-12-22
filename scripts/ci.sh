#!/usr/bin/env bash
# Every check in .github/workflows/ci.yml, run on this machine against a clean copy of the
# last commit, so nothing uncommitted can make it pass. The three parts run side by side.
set -uo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
copy="$(mktemp -d)"
trap 'rm -rf "$copy"' EXIT
git clone -q "$root" "$copy/repo" || exit 1
cd "$copy/repo" || exit 1
echo "Checking $(git log -1 --format='%h %s')"
[ -z "$(git -C "$root" status --porcelain)" ] || echo "Note: you have uncommitted changes. They are not checked."

web() { pnpm install --frozen-lockfile && pnpm lint && pnpm typecheck && pnpm test && pnpm build; }
contracts() {
  cd contracts || return 1
  export CARGO_TARGET_DIR="$root/contracts/target"
  cargo fmt --check && cargo clippy --all-targets --locked -- -D warnings && cargo test --locked
}
secrets() { gitleaks git --redact --no-banner; }

parts=(web contracts secrets)
pids=()
for part in "${parts[@]}"; do ("$part") >"$copy/$part.log" 2>&1 & pids+=($!); done
failed=0
for i in "${!parts[@]}"; do
  if wait "${pids[$i]}"; then echo "pass  ${parts[$i]}"; else
    failed=1
    echo "FAIL  ${parts[$i]}"
    tail -40 "$copy/${parts[$i]}.log"
  fi
done
grep -hE "Tests +|test result: ok\. [1-9]" "$copy"/*.log
exit $failed
