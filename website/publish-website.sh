#!/bin/sh
# Enter only the fixed administrator-owned launcher, without forwarding any arguments.
stop() {
    printf '%s\n' "$1" >&2
    exit 2
}

[ "$#" -eq 0 ] || stop 'Use ./publish-website.sh without arguments.'
installation=/usr/local/libexec/caffoot-website
launcher=$installation/website_publication.py
[ "$(pwd -P)" = "$installation" ] || stop 'Use the administrator-owned installed command directory.'
for path in / /usr /usr/local /usr/local/libexec "$installation" "$launcher" "$installation/publish-website.sh"; do
    [ ! -L "$path" ] && [ "$(/usr/bin/stat -c %u -- "$path")" = 0 ] ||
        stop 'The fixed launcher path is not administrator-owned and protected.'
    permissions=$(/usr/bin/stat -c %a -- "$path") || stop 'Cannot verify the fixed launcher path.'
    case "$permissions" in
        *[2367][0-7]|*[0-7][2367]) stop 'The fixed launcher path is writable by another user.' ;;
    esac
done
[ -f "$launcher" ] || stop 'The fixed launcher is missing.'
if [ "$(/usr/bin/id -u)" -eq 0 ]; then
    exec /usr/bin/python3 -I "$launcher"
fi
exec /usr/bin/sudo -n -- /usr/bin/python3 -I "$launcher"
