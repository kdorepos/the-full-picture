#!/usr/bin/env bash
# Git publication gates. These run only for live publishing (not isolated dry runs).
# Caller supplies fail(), json, and branch. Never reset, clean or stash a dirty checkout.

publish_git_status() {
  git status --porcelain=v1 --untracked-files=all --ignore-submodules=none
}

publish_git_preflight() {
  local lock status current remote
  # Serialize cooperating publishers in this checkout, including manual --no-merge runs.
  # Other git users need not honor this lock, so recheck scope and HEAD before committing.
  lock=$(git rev-parse --git-path tfp-publish.lock) || fail git "cannot locate publish lock"
  exec {publish_lock_fd}>>"$lock" || fail git "cannot open publish lock"
  flock -n "$publish_lock_fd" || fail git "another publisher holds the lock (or flock failed)"

  current=$(git symbolic-ref --quiet --short HEAD) || fail git "publish requires branch main"
  [[ "$current" = main ]] || fail git "publish requires branch main (currently $current)"
  status=$(publish_git_status) || fail git "cannot inspect working tree"
  [[ -z "$status" ]] || fail git "checkout is dirty; preserve and review existing changes before publishing"
  publish_base=$(git rev-parse HEAD) || fail git "cannot identify publish base"
  # A clean but locally ahead/diverged main could also put unrelated commits in the PR.
  # Fetch does not change working files or the index; do not automatically pull or reset.
  git fetch --no-tags origin refs/heads/main || fail git "cannot fetch origin main"
  remote=$(git rev-parse FETCH_HEAD) || fail git "cannot identify remote main"
  [[ "$publish_base" = "$remote" ]] || fail git "local main differs from origin main; reconcile before publishing"
}

publish_git_commit() {
  local status current staged blob parents paths
  current=$(git symbolic-ref --quiet --short HEAD) || fail git "branch changed during publish"
  [[ "$current" = main && "$(git rev-parse HEAD)" = "$publish_base" ]] ||
    fail git "publish base changed during processing; review working files"
  status=$(publish_git_status) || fail git "cannot inspect working tree"
  # A new episode is untracked; a deliberate republish may update its tracked JSON.
  # Everything else, including a staged target, is unexpected and left intact.
  [[ "$status" = "?? $json" || "$status" = " M $json" ]] ||
    fail git "unexpected working tree changes; only $json may change during publish"

  git checkout -b "$branch" || fail git "checkout -b failed"
  git --literal-pathspecs add -- "$json" || fail git "episode add failed"
  staged=$(git diff --cached --name-only --no-renames) || fail git "cannot inspect staged paths"
  [[ "$staged" = "$json" ]] || fail git "staged paths do not match episode $json"
  blob=$(git rev-parse ":$json") || fail git "cannot identify staged episode blob"

  # Read commit message from caller's stdin. --only prevents accidentally including a late
  # unrelated index entry even between the staged-path check and the commit itself.
  git --literal-pathspecs commit -q --only -F - -- "$json" || fail git "commit failed"
  publish_commit=$(git rev-parse HEAD) || fail git "cannot identify episode commit"
  parents=$(git rev-list --parents -n 1 "$publish_commit") || fail git "cannot inspect commit parents"
  paths=$(git diff-tree --no-commit-id --name-only --no-renames -r "$publish_base" "$publish_commit") ||
    fail git "cannot inspect committed paths"
  [[ "$parents" = "$publish_commit $publish_base" && "$paths" = "$json" &&
     "$(git rev-parse "$publish_commit:$json")" = "$blob" ]] ||
    fail git "committed scope differs from one episode on the verified base; nothing pushed"
  status=$(publish_git_status) || fail git "cannot inspect working tree"
  [[ -z "$status" ]] || fail git "unexpected changes after commit; nothing pushed"
}
