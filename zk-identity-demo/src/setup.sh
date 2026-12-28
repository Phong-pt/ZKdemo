#!/usr/bin/env bash
# Biên dịch mạch và tạo khoá Groth16 (CHỈ DÙNG CHO DEMO: một người đóng góp duy nhất)
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p build
SNARK="npx --no-install snarkjs"

echo "== 1. Biên dịch mạch"
bin/circom circuits/identity.circom --r1cs --wasm --sym -l node_modules -o build

echo "== 2. Powers of Tau (mất vài phút)"
$SNARK powersoftau new bn128 15 build/pot_0.ptau
$SNARK powersoftau contribute build/pot_0.ptau build/pot_1.ptau --name=demo -e="$(openssl rand -hex 32)"
$SNARK powersoftau prepare phase2 build/pot_1.ptau build/pot_final.ptau

echo "== 3. Khoá riêng cho mạch"
$SNARK groth16 setup build/identity.r1cs build/pot_final.ptau build/id_0.zkey
$SNARK zkey contribute build/id_0.zkey build/identity.zkey --name=demo -e="$(openssl rand -hex 32)"
$SNARK zkey export verificationkey build/identity.zkey build/vkey.json
$SNARK zkey export solidityverifier build/identity.zkey contracts/Verifier.sol
echo "== Xong"
