#!/bin/bash
# Healthy khi RPC trả lời và validator đã tạo ít nhất một block sau genesis.
set -euo pipefail
exec 3<>/dev/tcp/127.0.0.1/8545
body='{"jsonrpc":"2.0","id":1,"method":"eth_blockNumber","params":[]}'
printf 'POST / HTTP/1.0\r\nHost: localhost\r\nContent-Type: application/json\r\nContent-Length: %s\r\n\r\n%s' "${#body}" "$body" >&3
grep -q '"result":"0x[1-9a-f]' <&3
