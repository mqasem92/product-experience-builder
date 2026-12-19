#!/usr/bin/env bash
# Playbook phase regression: run from the installation root.
#   bash docs/history/regression/p0-2026-12-18/regress.sh <temporary workspace copy>
# The copy needs workspace.json, library/{bundles,ecosystems}.json, library/informatica/{references,worlds,retained},
# experiences/{aramco,banco-abc-brasil,user-access-management}. The real workspace is never written.
set -u; B=$(dirname "$0"); export FACTORY_WORKSPACE="$1"; fail=0
npm test 2>&1 | grep -E "ℹ (tests|pass|fail)"
for row in $(node -e "for(const r of require(require('path').resolve(process.argv[1],'baseline.json')).rebuild)console.log(Buffer.from(JSON.stringify(r)).toString('base64'))" "$B"); do
  r=$(echo $row | base64 -d); cmd=$(echo "$r" | jq -r .cmd); f=$(echo "$r" | jq -r .file); want=$(echo "$r" | jq -r .sha256)
  node factory/factory.js $cmd > /dev/null 2>&1; got=$(sha256sum "$1/$f" | cut -d' ' -f1)
  if [ "$got" = "$want" ]; then echo "SAME  $f"; else echo "DIFF  $f"; fail=1; fi
done
node factory/factory.js check library/informatica/references/guides/cdgc-create-business-domain experiences/aramco/informatica/guides/business-glossary experiences/banco-abc-brasil/informatica/guides/explore-how library/informatica/references/demos/c360-foundation-readiness library/informatica/references/demos/cdgc-ai-governance-eu-ai-act 2>&1 | grep -E "^== |Journey|Issues|No issues|  - "
exit $fail
