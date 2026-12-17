#!/bin/sh
# Stable entry point. Only Steve runs this on the verified website host.
set -eu
exec /usr/bin/python3 "$HOME/.caffoot-website-tools/publish_website.py" "$@"
