#!/bin/zsh
cd -- "${0:A:h}" || exit 1
export PATH="$PATH:/usr/local/bin:/opt/homebrew/bin"
exec /bin/sh ./启动编辑.sh
