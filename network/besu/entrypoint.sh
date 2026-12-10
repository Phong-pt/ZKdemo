#!/bin/bash
# Mạng Besu QBFT riêng của Hust Identify. Lần chạy đầu sinh khóa validator và genesis vào volume,
# các lần sau dùng lại. Mạng này tách hoàn toàn khỏi container besu-system của repo Besu khác.
set -euo pipefail

DATA=/var/lib/besu
CHAIN_ID="${NXCRED_CHAIN_ID:-20260604}"
BLOCK_SECONDS="${NXCRED_BLOCK_SECONDS:-2}"

case "$CHAIN_ID" in
  ''|*[!0-9]*) echo "NXCRED_CHAIN_ID phải là số nguyên dương" >&2; exit 1 ;;
esac

mkdir -p "$DATA"

if [ ! -f "$DATA/genesis.json" ]; then
  work="$(mktemp -d)"
  cat > "$work/qbft.json" <<EOF
{
  "genesis": {
    "config": {
      "chainId": $CHAIN_ID,
      "berlinBlock": 0,
      "londonBlock": 0,
      "shanghaiTime": 0,
      "zeroBaseFee": true,
      "qbft": { "blockperiodseconds": $BLOCK_SECONDS, "epochlength": 30000, "requesttimeoutseconds": 4 }
    },
    "nonce": "0x0",
    "timestamp": "0x0",
    "gasLimit": "0x1fffffffffffff",
    "difficulty": "0x1",
    "mixHash": "0x63746963616c2062797a616e74696e65206661756c7420746f6c6572616e6365",
    "coinbase": "0x0000000000000000000000000000000000000000",
    "alloc": {}
  },
  "blockchain": { "nodes": { "generate": true, "count": 1 } }
}
EOF
  /opt/besu/bin/besu operator generate-blockchain-config \
    --config-file="$work/qbft.json" --to="$work/out" --private-key-file-name=key >/dev/null
  keydir="$(find "$work/out/keys" -mindepth 1 -maxdepth 1 -type d | head -n1)"
  cp "$keydir/key" "$DATA/nodekey"
  basename "$keydir" > "$DATA/validator.address"
  cp "$work/out/genesis.json" "$DATA/genesis.json"
  rm -rf "$work"
  echo "Đã tạo genesis QBFT chainId=$CHAIN_ID validator=$(cat "$DATA/validator.address")"
fi

existing="$(grep -o '"chainId" *: *[0-9]*' "$DATA/genesis.json" | grep -o '[0-9]*$')"
if [ "$existing" != "$CHAIN_ID" ]; then
  echo "Volume đã có genesis với chainId=$existing nhưng NXCRED_CHAIN_ID=$CHAIN_ID." >&2
  echo "Đổi lại biến, hoặc xóa volume besu-data để tạo mạng mới." >&2
  exit 1
fi

chown -R besu:besu "$DATA"
chmod 600 "$DATA/nodekey"

# Mạng một validator. P2P vẫn phải bật để validator bắt đầu tạo block, nhưng cổng 30303 không
# được publish ra ngoài và discovery tắt. Muốn thêm validator thì tạo genesis nhiều node và dùng static-nodes.
exec setpriv --reuid=besu --regid=besu --init-groups /opt/besu/bin/besu \
  --data-path="$DATA/db" \
  --genesis-file="$DATA/genesis.json" \
  --node-private-key-file="$DATA/nodekey" \
  --network-id="$CHAIN_ID" \
  --data-storage-format=BONSAI \
  --sync-mode=FULL \
  --sync-min-peers=0 \
  --discovery-enabled=false \
  --min-gas-price=0 \
  --tx-pool=SEQUENCED \
  --strict-tx-replay-protection-enabled=true \
  --rpc-http-enabled \
  --rpc-http-host=0.0.0.0 \
  --rpc-http-port=8545 \
  --rpc-http-api=ETH,NET,WEB3,QBFT,TXPOOL \
  --host-allowlist=localhost,127.0.0.1,besu \
  --rpc-http-cors-origins=none \
  --metrics-enabled=false \
  --logging=INFO
