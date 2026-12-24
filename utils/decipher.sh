#!/usr/bin/env bash

FILEAUTH="$PWD/auth.txt.aes"
FILEAUTHC="$PWD/auth.txt"
echo "[decipher] create tmp dir"
pushd $(mktemp -d) > /dev/null
TMPDIR=$PWD
TMPDIRDEV="$PWD/aescrypter-console"
BIN="$TMPDIRDEV/build/release/aescrypt"
echo "[decipher] cloning..."
git clone git@github.com:arsscriptum/aescrypter-console.git --branch linux-port  > /dev/null 2>&1
cd aescrypter-console

if make release > /dev/null 2>&1; then
  echo "[decipher] ok"
fi


if [[ ! -e "$BIN" ]]; then
  echo "[ERROR] missing binary"
  exit 2
fi


if [[ -e "$FILEAUTH" ]]; then
  read -p "[decipher] Enter usual password: " -s PASSWD
  echo "[decipher] deciphering..."
  $BIN -d "$FILEAUTH" -p $PASSWD -q > /dev/null 2>&1
else
  echo "[ERROR] missing auth file"
fi

CLEAR=""

if [[ -e "$FILEAUTHC" ]]; then
  CLEAR=$(cat "$FILEAUTHC")
  popd  > /dev/null 2>&1
  rm -rf "$FILEAUTHC" > /dev/null 2>&1
  rm -rf "$TMPDIR" > /dev/null 2>&1
else
  echo "[decipher] failed"
  rm -rf "$TMPDIR" > /dev/null 2>&1
  exit 1
fi

echo "[decipher] DONE!"

echo "$CLEAR"
