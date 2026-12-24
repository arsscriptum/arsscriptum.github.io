#!/usr/bin/env bash

set -euo pipefail


TMPDIR=$(mktemp -d)
TMPDIRDEV="$TMPDIR/aescrypter-console"

pushd "$TMPDIR"
git clone git@github.com:arsscriptum/aescrypter-console.git
pushd "$TMPDIRDEV"

make release
sudo make install
popd
FILEAUTH="$PWD/auth.txt.aes"
FILEAUTHC="$PWD/auth.txt"

if [[ -e "$FILEAUTH" ]]; then
  read -p "Enter usual password: " -s PASSWD
  echo "deciphering..."
  aescrypt -d "$FILEAUTH" -p $PASSWD -q > /dev/null 2>&1
else
  echo "missing auth file"
fi
CLEAR=""
if [[ -e "$FILEAUTHC" ]]; then
  read -p "Enter usual password: " -s PASSWD
  echo "ok!"
  CLEAR=$(cat "$FILEAUTHC")
  rm -rf "$FILEAUTHC" > /dev/null 2>&1
else
  echo "failed"
  exit 1
fi

rm -rf "$TMPDIR" > /dev/null 2>&1
echo "$CLEAR"
