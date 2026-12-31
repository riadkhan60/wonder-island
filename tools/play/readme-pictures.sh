#!/bin/bash
# Takes the pictures of the README (docs/screenshots) again: all of them, or some.
#
#   bash tools/play/readme-pictures.sh                      all of them, a dozen in each browser, one browser after another
#   bash tools/play/readme-pictures.sh 1/3                  a third of them (and 2/3 and 3/3 at the same time, on a machine that can)
#   bash tools/play/readme-pictures.sh forest snow phone-games    these groups
#   ONLY=forest,phone-moon bash tools/play/readme-pictures.sh     just these, whatever window they want
#   RUN=5 bash tools/play/readme-pictures.sh                only the fifth browser of what was asked for (LIST=1 prints them all)
#
# Settings: URL= the game (the production build, npm run build && npm start), OUT= another folder,
#   SLOT="bash slot.sh"  something to put before every browser, when others want the machine as well
#   QUALITY=80           of the JPEGs (more is larger)
#   MOST=480             the seconds after which a browser is stopped
# What could not be taken is tried once more at the end; what is missing then is printed, and the script ends with an error.
# What each picture shows is written down in scenarios/readme-pictures.js.
# All of it is read before it begins, so that it may be changed while it runs.
{
cd "$(dirname "$0")/../.." || exit 1
part=1/1
groups=()
for one in "$@"; do case $one in [0-9]*/[0-9]*) part=$one ;; *) groups+=("$one") ;; esac; done
log=$(mktemp)
trap 'rm -f "$log"' EXIT

# One browser: the width and height of its window, whether it has a touch screen, and the pictures.
take() {
  echo "--- $1 x $2: $4"
  ONLY=$4 TOUCH=$3 DSF=2 $SLOT timeout "${MOST:-480}" node tools/play/play.js tools/play/scenarios/readme-pictures.js "$1" "$2" '?debug' < /dev/null 2>&1 | tee -a "$log" | grep -E "^picture|NOT TAKEN"
}
runs() { GROUPS_WANTED="${groups[*]}" PART=$part node tools/play/scenarios/readme-pictures.js runs; }

if [ -n "$LIST" ]; then runs | cat -n; exit; fi
wanted=$(runs)
[ -n "$RUN" ] && wanted=$(sed -n "${RUN}p" <<< "$wanted")
[ -z "$wanted" ] && { echo "There is no such picture or group. These are all of them:"; node tools/play/scenarios/readme-pictures.js; exit 1; }
while read -r width height touch names; do take "$width" "$height" "$touch" "$names"; done <<< "$wanted"

missing() { sed 's/.* //' <<< "$wanted" | tr ',' '\n' | while read -r name; do grep -q "^picture: $name " "$log" || echo "$name"; done | paste -sd, -; }
again=$(missing)
if [ -n "$again" ]; then
  echo "--- once more: $again"
  while read -r width height touch names; do take "$width" "$height" "$touch" "$names"; done <<< "$(ONLY=$again node tools/play/scenarios/readme-pictures.js runs)"
fi
again=$(missing)
if [ -n "$again" ]; then echo "Not taken: ONLY=$again"; exit 1; fi
echo "All taken: $(sed 's/.* //' <<< "$wanted" | tr ',' '\n' | wc -l) pictures. The folder: $(du -cb "${OUT:-docs/screenshots}"/*.jpg | tail -1 | cut -f1) bytes"
exit
}
