// Demo: Bên cấp (Issuer) -> Người dùng (Holder) -> Bên xác thực (Verifier)
// Chạy: npm run demo   hoặc   npm run demo -- policies/xxx.json
 
const path = require("path");
const crypto = require("crypto");
const snarkjs = require("snarkjs");
const { buildEddsa, buildPoseidon } = require("circomlibjs");

const root = path.join(__dirname, "..");
const WASM = path.join(root, "build/identity_js/identity.wasm");
const ZKEY = path.join(root, "build/identity.zkey");
const VKEY = JSON.parse(fs.readFileSync(path.join(root, "build/vkey.json")));

const ATTRS = ["birthYear", "country", "isStudent", "gpa"];
const OPS = { "==": 1, "!=": 2, ">=": 3, "<=": 4 };
const N_CONDS = 4;

const randomField = () => BigInt("0x" + crypto.randomBytes(31).toString("hex")).toString();

// Đổi file policy thành input công khai của mạch (ô trống => op = 0)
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

async function main() {
  const eddsa = await buildEddsa();
  const poseidon = await buildPoseidon();
  const F = poseidon.F;
  const toStr = (x) => F.toObject(x).toString();

  // ---------- Bên cấp ----------
  const issuerKey = crypto.randomBytes(32);
  const issuerPub = eddsa.prv2pub(issuerKey).map(toStr);

  function issue(holderId, attrs) {
    const msg = poseidon([holderId, ...ATTRS.map((a) => attrs[a])]);
    const s = eddsa.signPoseidon(issuerKey, msg);
    return { attrs, sigR8x: toStr(s.R8[0]), sigR8y: toStr(s.R8[1]), sigS: s.S.toString() };
  }

  // ---------- Người dùng ----------
  const holderSecret = randomField();
  const holderId = toStr(poseidon([holderSecret]));
  const attrs = { birthYear: 2003, country: 704, isStudent: 1, gpa: 345 };
  const credential = issue(holderId, attrs);

  async function prove(policy, challenge, cred, secret = holderSecret) {
    const input = {
      issuerAx: issuerPub[0], issuerAy: issuerPub[1], challenge,
      ...encodePolicy(policy),
      holderSecret: secret,
      attrs: ATTRS.map((a) => String(cred.attrs[a])),
      sigR8x: cred.sigR8x, sigR8y: cred.sigR8y, sigS: cred.sigS,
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

  // ---------- Bên xác thực ----------
  // Tự dựng public input từ policy của MÌNH, không tin danh sách người dùng gửi lên
  const usedChallenges = new Set();
  async function verify(policy, challenge, { proof }) {
    if (usedChallenges.has(challenge)) return false;
    const p = encodePolicy(policy);
    const expected = [...issuerPub, challenge, ...p.condIndex, ...p.condOp, ...p.condValue];
    const ok = await snarkjs.groth16.verify(VKEY, expected, proof);
    if (ok) usedChallenges.add(challenge);
    return ok;
  }

  let failures = 0;
  function report(title, got, want) {
    if (got !== want) failures++;
    console.log(`${got === want ? "[ĐÚNG]" : "[SAI] "} ${title} -> ${got ? "CHẤP NHẬN" : "TỪ CHỐI"}`);
  }
  async function attempt(policy, challenge, cred, secret) {
    let result;
    try {
      result = await prove(policy, challenge, cred, secret);
    } catch (e) {
      if (!/Assert Failed/.test(e.message)) throw e; // lỗi khác thì báo ra
      return false; // không tạo được proof
    }
    return verify(policy, challenge, result);
  }

  const load = (f) => JSON.parse(fs.readFileSync(f));
  const basic = load(path.join(root, "policies/basic.json"));
  const strict = load(path.join(root, "policies/strict.json"));
  console.log("holderId:", holderId);
  console.log("Thuộc tính (bí mật, không gửi cho bên xác thực):", attrs);

  if (process.argv[2]) {
    const custom = load(process.argv[2]);
    console.log("\nPolicy:", custom.name);
    const ok = await attempt(custom, randomField(), credential);
    console.log(ok ? "-> CHẤP NHẬN" : "-> TỪ CHỐI (không thoả điều kiện)");
    return;
  }

  console.log("\n--- 1. Xác thực cơ bản:", basic.name);
  const challenge = randomField();
  const good = await prove(basic, challenge, credential);
  report("Người dùng hợp lệ", await verify(basic, challenge, good), true);

  console.log("\n--- 2. Thêm điều kiện (chỉ đổi file JSON):", strict.name);
  report("Người dùng thoả cả 4 điều kiện", await attempt(strict, randomField(), credential), true);
  const lowGpa = issue(holderId, { ...attrs, gpa: 250 });
  report("GPA 2.50", await attempt(strict, randomField(), lowGpa), false);

  console.log("\n--- 3. Các kiểu gian lận");
  const child = issue(holderId, { ...attrs, birthYear: 2015 });
  report("Chưa đủ tuổi", await attempt(basic, randomField(), child), false);
  const forged = { ...child, attrs: { ...child.attrs, birthYear: 2000 } };
  report("Tự sửa năm sinh trong credential", await attempt(basic, randomField(), forged), false);
  report("Dùng trộm credential của người khác", await attempt(basic, randomField(), credential, randomField()), false);
  report("Gửi lại proof cũ (cùng challenge)", await verify(basic, challenge, good), false);
  report("Gửi lại proof cũ (challenge mới)", await verify(basic, randomField(), good), false);
  const c2 = randomField();
  report("Proof của policy dễ, nộp cho policy khó", await verify(strict, c2, await prove(basic, c2, credential)), false);

  console.log(failures ? `\n${failures} trường hợp SAI` : "\nTất cả trường hợp đúng như mong đợi.");
  if (failures) process.exitCode = 1;
}

main()
  .then(() => process.exit(process.exitCode || 0))
  .catch((e) => { console.error(e); process.exit(1); });
