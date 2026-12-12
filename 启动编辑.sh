#!/bin/sh
CDPATH=''
cd -P "$(dirname "$0")" || exit 1
if ! command -v node >/dev/null 2>&1 || ! node -e 'process.exit(Number(process.versions.node.split(".")[0]) < 22 ? 1 : 0)'; then
  printf '%s\n' '请安装 Node.js 22 或更高版本后重新打开。'
  if [ -t 0 ]; then
    printf '%s' '按回车键关闭'
    read -r reply
  fi
  exit 1
fi
exec node tools/launch.mjs
