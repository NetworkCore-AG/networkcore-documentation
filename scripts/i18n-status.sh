#!/usr/bin/env bash
# Reports translations that are missing or behind their English source.
# i18n-sources.txt records, per translated page, the hash of the English file it was translated from.
# After updating a translation:  scripts/i18n-status.sh --stamp es/sandbox.md   (or --stamp all)
# Run from anywhere. Exit 1 if any translation is missing or stale.
set -u
cd "$(dirname "$0")/.."
pages="README.md cpo/onboarding.md dp-api/reference.md sandbox.md service-levels.md"
if [ "${1:-}" = "--stamp" ]; then
  target="${2:-all}"; tmp=$(mktemp)
  for dir in es zh; do for p in $pages; do
    t="$dir/$p"
    if [ "$target" = all ] || [ "$target" = "$t" ]; then echo "$t $(git hash-object "$p")"
    else grep "^$t " i18n-sources.txt || true; fi
  done; done > "$tmp"
  mv "$tmp" i18n-sources.txt; echo "Stamped $target."; exit 0
fi
bad=0
for dir in es zh; do for p in $pages; do
  t="$dir/$p"; want=$(git hash-object "$p")
  if [ ! -f "$t" ]; then echo "MISSING  $t"; bad=1; continue; fi
  have=$(grep "^$t " i18n-sources.txt | cut -d' ' -f2)
  [ "$have" = "$want" ] || { echo "STALE    $t (English source changed)"; bad=1; }
done; done
[ $bad = 0 ] && echo "All translations are current."
exit $bad
