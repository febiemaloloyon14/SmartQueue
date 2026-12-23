#!/usr/bin/env bash
# SmartQueue setup: installs PHP if missing, creates the database on first run, then starts the app.
# Usage (same command every time):  bash setup.sh
set -euo pipefail
cd "$(dirname "$0")"

PHP_VERSION=8.5.8
PHP_HOME_BIN="$HOME/bin/php"
PORT="${PORT:-8000}"

# A PHP is usable if it has the extensions SmartQueue needs
php_ok() {
    command -v "$1" >/dev/null 2>&1 || return 1
    local mods; mods=$("$1" -m 2>/dev/null) || return 1
    for ext in pdo_sqlite session openssl; do
        grep -qix "$ext" <<<"$mods" || return 1
    done
}

if php_ok php; then
    PHP=php
elif php_ok "$PHP_HOME_BIN"; then
    PHP="$PHP_HOME_BIN"
else
    case "$(uname -s)-$(uname -m)" in
        Darwin-arm64)  target=macos-aarch64 ;;
        Darwin-x86_64) target=macos-x86_64 ;;
        Linux-x86_64)  target=linux-x86_64 ;;
        Linux-aarch64) target=linux-aarch64 ;;
        *) echo "Unsupported system: $(uname -sm). Install PHP 8 with pdo_sqlite yourself, then run this again."; exit 1 ;;
    esac
    echo "PHP not found. Downloading PHP $PHP_VERSION (one file, about 15 MB) into ~/bin ..."
    tmp=$(mktemp -d)
    trap 'rm -rf "$tmp"' EXIT
    url="https://dl.static-php.dev/static-php-cli/common/php-$PHP_VERSION-cli-$target.tar.gz"
    # The download server sometimes drops the connection; resume where it stopped instead of failing
    for attempt in 1 2 3 4 5; do
        curl -fL --http1.1 -C - -o "$tmp/php.tar.gz" "$url" && break
        if [ "$attempt" = 5 ]; then
            echo "Download failed. Check your internet connection and run setup.sh again."
            exit 1
        fi
        echo "Download interrupted, resuming (attempt $((attempt + 1)) of 5)..."
        sleep 2
    done
    tar -xzf "$tmp/php.tar.gz" -C "$tmp" php
    mkdir -p "$HOME/bin"
    mv "$tmp/php" "$PHP_HOME_BIN"
    chmod +x "$PHP_HOME_BIN"
    PHP="$PHP_HOME_BIN"
    php_ok "$PHP" || { echo "Downloaded PHP is missing required extensions."; exit 1; }
fi
echo "Using $("$PHP" -r 'echo "PHP " . PHP_VERSION;') ($PHP)"

# First run only: create the database with sample tickets and a test staff account
if [ ! -f data/smartqueue.db ]; then
    "$PHP" seed.php
fi

echo "SmartQueue is running at http://localhost:$PORT  (press Ctrl+C to stop)"
exec "$PHP" -S "localhost:$PORT" router.php
