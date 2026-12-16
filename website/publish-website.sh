#!/bin/sh
# Enter only the fixed administrator-owned launcher, without forwarding any arguments.
[ "$#" -eq 0 ] || { printf '%s\n' 'Use ./publish-website.sh without arguments.' >&2; exit 2; }
launcher=/usr/local/libexec/caffoot-website/website_publication.py
if [ "$(/usr/bin/id -u)" -eq 0 ]; then
    exec /usr/bin/python3 -I "$launcher"
fi
exec /usr/bin/sudo -n -- /usr/bin/python3 -I "$launcher"
