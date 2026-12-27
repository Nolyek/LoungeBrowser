#!/usr/bin/env bash
# Checks that versions built before a repo rename still find updates.
#
# Each build has its repo's name built in, and checks
# https://api.github.com/repos/<that name>/releases/latest from inside Steam's browser. After a rename, GitHub
# answers the old name with a redirect, which the browser only follows if every response along the way allows
# other sites to read it. This makes the same request as those versions, and checks that it ends at a release with
# the plugin's zip, and that the zip downloads.
#
# Usage: bash scripts/check-update-path.sh [tag]
#   With a tag, such as v1.6.0, the old names must lead to that release, as they should right after it's published.
#
# The redirect stops working if a new repo is ever created under an old name. Don't do that.
set -euo pipefail
cd "$(dirname "$0")/.."

# Every name the repo has had, oldest first. Add the current one here before renaming it again.
OLD_REPOS=(Nolyek/DeckWebBrowser)
expected_tag="${1:-}"
zip="$(node -p 'require("./plugin.json").name').zip"
# Any origin will do: GitHub allows all of them, and the browser only needs to see that it does
origin="https://steamloopback.host"
auth=()
if [ -n "${GH_TOKEN:-}" ]; then auth=(-H "Authorization: Bearer $GH_TOKEN"); fi

failed=0
for repo in "${OLD_REPOS[@]}"; do
    url="https://api.github.com/repos/$repo/releases/latest"
    headers=$(mktemp) body=$(mktemp)
    ok=""
    # A release that was just published can take a moment to show up
    for attempt in 1 2 3 4 5 6; do
        if curl -sSL --max-redirs 5 -H "Origin: $origin" -H "Accept: application/vnd.github+json" "${auth[@]}" \
            -D "$headers" -o "$body" "$url"; then
            tag=$(jq -r '.tag_name // empty' "$body")
            if [ -z "$expected_tag" ] || [ "$tag" = "$expected_tag" ]; then ok=1; break; fi
        fi
        sleep 10
    done
    if [ -z "$ok" ]; then
        echo "FAIL $repo: $url didn't lead to ${expected_tag:-a release} (got '${tag:-nothing}')" >&2
        failed=1; continue
    fi
    # Each response, redirects included, needs the header, or Steam's browser stops there
    responses=$(grep -c -i '^HTTP/' "$headers")
    allowed=$(grep -c -i '^access-control-allow-origin: \*' "$headers" || true)
    if [ "$responses" != "$allowed" ]; then
        echo "FAIL $repo: $allowed of $responses responses allow other sites to read them, so Steam's browser would stop" >&2
        failed=1; continue
    fi
    download=$(jq -r --arg zip "$zip" '.assets[] | select(.name == $zip) | .browser_download_url' "$body")
    if [ -z "$download" ]; then
        echo "FAIL $repo: release $tag has no $zip" >&2
        failed=1; continue
    fi
    if ! curl -sSfL -o /dev/null --range 0-0 "$download"; then
        echo "FAIL $repo: $download doesn't download" >&2
        failed=1; continue
    fi
    echo "ok   $repo -> $tag ($responses responses, all readable) -> $download"
    rm -f "$headers" "$body"
done
exit $failed
