// Dữ liệu, chữ ký, cây thu hồi và tạo proof
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const snarkjs = require("snarkjs");
const { buildEddsa, buildPoseidon, newMemEmptyTrie } = require("circomlibjs");

const root = path.join(__dirname, "..");
const load = (f) => JSON.parse(fs.readFileSync(path.resolve(root, f)));
// File của từng vai (trên thực tế mỗi vai giữ trên máy riêng)
const statePath = (n) => path.join(root, "state", n);
const exists = (n) => fs.existsSync(statePath(n));
const read = (n, hint) => {
  if (!exists(n)) throw new Error(`Chưa có ${n}. Chạy trước: ${hint}`);
  return load(statePath(n));
};
const write = (n, data) => {
  fs.mkdirSync(path.join(root, "state"), { recursive: true });
  fs.writeFileSync(statePath(n), JSON.stringify(data, null, 2), { mode: 0o600 });
};

const WASM = path.join(root, "build/identity_js/identity.wasm");
const ZKEY = path.join(root, "build/identity.zkey");

// Phải khớp với Identity(8, 8) trong mạch
const N_ATTRS = 8;
const N_CONDS = 8;
const OPS = { "==": 1, "!=": 2, ">=": 3, "<=": 4 };

// Tên thuộc tính đọc từ file. Chỉ THÊM VÀO CUỐI, không đổi thứ tự.
const ATTRS = load("data/schema.json").attributes;
if (ATTRS.length > N_ATTRS) throw new Error(`Tối đa ${N_ATTRS} thuộc tính`);

const randomField = () => BigInt("0x" + crypto.randomBytes(31).toString("hex")).toString();

// Điền đủ 8 ô. Ô không có = 0, mạch không cho điều kiện nào thoả bằng ô đó.
function slots(attrs) {
  return Array.from({ length: N_ATTRS }, (_, i) => String(attrs[ATTRS[i]] ?? 0));
}

// Đổi policy thành input công khai của mạch (ô trống => op = 0)
function encodePolicy(policy) {
  if (policy.conditions.length > N_CONDS) throw new Error(`Tối đa ${N_CONDS} điều kiện`);
  const condIndex = [], condOp = [], condValue = [];
  for (let i = 0; i < N_CONDS; i++) {
    const c = policy.conditions[i];
    if (!c) {
      condIndex.push("0"); condOp.push("0"); condValue.push("0");
      continue;
    }
    const idx = ATTRS.indexOf(c.attr);
    if (idx < 0 || !Object.hasOwn(OPS, c.op)) throw new Error("Điều kiện sai: " + JSON.stringify(c));
    condIndex.push(String(idx)); condOp.push(String(OPS[c.op])); condValue.push(String(c.value));
  }
  return { condIndex, condOp, condValue };
}

// Bên cấp: ký credential
async function createIssuer(privateKey = crypto.randomBytes(32)) {
  const eddsa = await buildEddsa();
  const poseidon = await buildPoseidon();
  const toStr = (x) => poseidon.F.toObject(x).toString();
  return {
    pub: eddsa.prv2pub(privateKey).map(toStr),
    holderId: (secret) => toStr(poseidon([secret])),
    issue(holderId, revNonce, attrs) {
      const msg = poseidon([holderId, revNonce, ...slots(attrs)]);
      const s = eddsa.signPoseidon(privateKey, msg);
      return { revNonce, attrs, sigR8x: toStr(s.R8[0]), sigR8y: toStr(s.R8[1]), sigS: s.S.toString() };
    },
  };
}

// Cây Merkle thưa chứa các số đã thu hồi; trả về bằng chứng cho một số
const N_LEVELS = 10;
async function revocationProof(revokedList, revNonce) {
  const tree = await newMemEmptyTrie();
  for (const n of revokedList) await tree.insert(n, 1);
  const res = await tree.find(revNonce);
  const toStr = (x) => tree.F.toObject(x).toString();
  const siblings = res.siblings.map(toStr);
  while (siblings.length < N_LEVELS) siblings.push("0");
  const empty = res.found || res.isOld0;
  return {
    found: res.found,
    root: toStr(tree.root),
    siblings,
    oldKey: empty ? "0" : toStr(res.notFoundKey),
    oldValue: empty ? "0" : toStr(res.notFoundValue),
    isOld0: res.isOld0 ? "1" : "0",
  };
}

// Sinh viên: tạo proof
async function prove({ issuerPub, policy, challenge, credential, secret, revocation }) {
  const { found, root: revRoot, ...merkle } = revocation;
  const input = {
    issuerAx: issuerPub[0], issuerAy: issuerPub[1], revRoot, challenge,
    ...encodePolicy(policy),
    holderSecret: secret,
    revNonce: String(credential.revNonce),
    ...merkle,
    attrs: slots(credential.attrs),
    sigR8x: credential.sigR8x, sigR8y: credential.sigR8y, sigS: credential.sigS,
  };
  // Mạch in lỗi chi tiết khi ràng buộc sai; tắt bớt cho dễ đọc
  const { log, error } = console;
  console.log = console.error = () => {};
  try {
    return await snarkjs.groth16.fullProve(input, WASM, ZKEY);
  } finally {
    Object.assign(console, { log, error });
  }
}

module.exports = { root, load, read, write, exists, revocationProof, ATTRS, OPS, N_ATTRS, N_CONDS, randomField, encodePolicy, createIssuer, prove };
