#!/usr/bin/env bash
# Trusted setup một bên, chỉ dùng cho demo.
set -euo pipefail
cd "$(dirname "$0")/.."
snark=node_modules/.bin/snarkjs
if [[ ! -x "$snark" || ! -d node_modules/circomlibjs || ! -d node_modules/circomlib ]]; then
  npm install --prefix "$PWD" --no-save --no-package-lock --no-audit --no-fund \
    circomlib@2.0.5 circomlibjs@0.1.7 snarkjs@0.8.1
fi

wasm=build/identity_js/identity.wasm
if [[ -s "$wasm" && -s build/identity.zkey && -s contracts/Verifier.sol ]] &&
   [[ -z "$(find circuits -name '*.circom' -newer "$wasm" -print -quit)" ]]; then
  exit 0
fi

echo "Đang biên dịch mạch và tạo khóa Groth16. Lần đầu mất vài phút."
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
bin/circom circuits/identity.circom --r1cs --wasm -l node_modules -o "$tmp"
"$snark" powersoftau new bn128 15 "$tmp/initial.ptau"
"$snark" powersoftau contribute "$tmp/initial.ptau" "$tmp/contrib.ptau" --name=demo -e="$(openssl rand -hex 32)"
"$snark" powersoftau prepare phase2 "$tmp/contrib.ptau" "$tmp/final.ptau"
"$snark" groth16 setup "$tmp/identity.r1cs" "$tmp/final.ptau" "$tmp/initial.zkey"
"$snark" zkey contribute "$tmp/initial.zkey" "$tmp/identity.zkey" --name=demo -e="$(openssl rand -hex 32)"
"$snark" zkey export solidityverifier "$tmp/identity.zkey" "$tmp/Verifier.sol"

mkdir -p build/identity_js
mv "$tmp/Verifier.sol" contracts/Verifier.sol
mv "$tmp/identity.zkey" build/
mv "$tmp/identity_js/identity.wasm" "$wasm"
