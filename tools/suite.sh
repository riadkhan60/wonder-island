#!/bin/bash
# The whole test suite in three parts at the same time, for a machine with four cores: about half the time of one run.
#
#   bash tools/suite.sh <a new folder for the logs>
#
# Each part leaves its log (part-1.log…); the exit status is 0 only if all three passed.
cd "$(dirname "$0")/.." || exit 1
out=${1:?"usage: bash tools/suite.sh <a new folder for the logs>"}
mkdir -p "$out"
parts=()
for n in 1 2 3; do
  npx vitest run --shard=$n/3 --maxWorkers=1 > "$out/part-$n.log" 2>&1 &
  parts+=($!)
done
failed=0
for part in "${parts[@]}"; do wait "$part" || failed=1; done
grep -h -E "^ *(Test Files|Tests|FAIL) " "$out"/part-*.log
exit $failed
