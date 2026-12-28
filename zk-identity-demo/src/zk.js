// Mỗi vai một lệnh:  node src/zk.js <lệnh>
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const readline = require("readline");
const snarkjs = require("snarkjs");
const { ethers } = require("ethers");
const { root, load, read, write, exists, ATTRS, N_ATTRS, N_CONDS, randomField, encodePolicy, createIssuer, revocationProof, prove } = require("./lib");
const { PORT, LOCAL, connect, compile, gateAt, readPolicy, show, send } = require("./chain");

let lines;
async function ask(question) {
  lines ??= readline.createInterface({ input: process.stdin })[Symbol.asyncIterator]();
  process.stdout.write(question);
  const { value, done } = await lines.next();
  if (done) throw new Error("Hết dữ liệu nhập");
  return value.trim();
}

function number(text) {
  const n = Number(text);
  if (!/^\d+$/.test(text) || n < 1 || n > 0xffffffff) throw new Error("Cần số nguyên từ 1 đến 4294967295: " + text);
  return n;
}

async function schoolIssuer() {
  if (!exists("issuer.json")) write("issuer.json", { key: crypto.randomBytes(32).toString("hex") });
  return createIssuer(Buffer.from(read("issuer.json").key, "hex"));
}

const revoked = () => (exists("revoked.json") ? read("revoked.json") : []);

const commands = {
  // Chạy blockchain giả lập (để nguyên terminal này)
  async node() {
    const ganache = require("ganache");
    const balance = "0x" + (10n ** 20n).toString(16);
    await ganache.server({
      chain: { chainId: 31337 },
      logging: { quiet: true },
      wallet: { accounts: [LOCAL.school, LOCAL.student].map((secretKey) => ({ secretKey, balance })) },
    }).listen(PORT);
    console.log("Node đang chạy ở " + LOCAL.url);
    await new Promise(() => {});
  },

  // SINH VIÊN: tự khai thông tin, gửi yêu cầu cấp
  async request() {
    if (!exists("student.json")) write("student.json", { secret: randomField() });
    const issuer = await schoolIssuer(); // chỉ dùng để tính holderId
    const holderId = issuer.holderId(read("student.json").secret);
    console.log("Nhập thông tin (số nguyên, Enter = bỏ qua; đúng/sai: 1 = đúng, 2 = sai)");
    const attrs = {};
    for (const name of ATTRS) {
      const v = await ask(`  ${name}: `);
      if (v) attrs[name] = number(v);
    }
    for (;;) {
      const name = await ask("Thêm thông tin khác (tên, Enter = xong): ");
      if (!name) break;
      if (!/^[A-Za-z]\w*$/.test(name)) throw new Error("Tên chỉ gồm chữ không dấu, số, _");
      attrs[name] = number(await ask(`  ${name}: `));
    }
    write("request.json", { holderId, attrs });
    console.log("Đã gửi yêu cầu cho trường.");
  },

  // TRƯỜNG: xem, duyệt, ký
  async issue() {
    const req = read("request.json", "node src/zk.js request");
    console.log("Yêu cầu từ sinh viên:", req.attrs);
    if ((await ask("Thông tin đúng, ký cấp? (y/n): ")) !== "y") return console.log("Đã từ chối.");
    for (const name of Object.keys(req.attrs)) {
      if (!ATTRS.includes(name)) ATTRS.push(name); // chỉ thêm vào cuối
    }
    if (ATTRS.length > N_ATTRS) throw new Error(`Tối đa ${N_ATTRS} loại thông tin`);
    fs.writeFileSync(path.join(root, "data/schema.json"), JSON.stringify({ attributes: ATTRS }, null, 2) + "\n");
    const revNonce = exists("counter.json") ? read("counter.json").next : 1;
    if (revNonce > 1023) throw new Error("Cây thu hồi đã đầy");
    write("counter.json", { next: revNonce + 1 });
    write("credential.json", (await schoolIssuer()).issue(req.holderId, revNonce, req.attrs));
    console.log("Đã cấp credential số", revNonce);
  },

  // VERIFIER: deploy contract (một lần)
  async deploy() {
    const net = await connect("school");
    const artifacts = compile();
    const issuer = await schoolIssuer();
    const create = async (a, ...args) => {
      const c = await new ethers.ContractFactory(a.abi, a.evm.bytecode.object, net.wallet).deploy(...args);
      return c.waitForDeployment();
    };
    const verifier = await create(artifacts.Verifier);
    const gate = await create(artifacts.Gate, await verifier.getAddress(), ...issuer.pub, (await revocationProof(revoked(), 0)).root);
    write(net.deployment, { verifier: verifier.target, gate: gate.target });
    console.log("Contract:", gate.target);
  },

  // VERIFIER: tự gõ điều kiện
  async policy() {
    const gate = await gateAt(await connect("school"));
    console.log(`Các thông tin: ${ATTRS.join(", ")}\nPhép so sánh: == != >= <=   (ví dụ: gpa >= 320)`);
    const conditions = [];
    while (conditions.length < N_CONDS) {
      const text = await ask(`Điều kiện ${conditions.length + 1} (Enter = xong): `);
      if (!text) break;
      const m = text.match(/^(\w+)\s*(==|!=|>=|<=)\s*(\d+)$/);
      if (!m || !ATTRS.includes(m[1])) console.log("  Không hợp lệ, nhập lại.");
      else conditions.push({ attr: m[1], op: m[2], value: number(m[3]) });
    }
    if (!conditions.length) throw new Error("Cần ít nhất 1 điều kiện");
    const p = encodePolicy({ conditions });
    await send(gate.setPolicy(p.condIndex, p.condOp, p.condValue));
  },

  // SINH VIÊN: đọc điều kiện từ contract, tạo proof, gửi
  async prove() {
    const net = await connect("student");
    const gate = await gateAt(net);
    const { secret } = read("student.json", "node src/zk.js request");
    const credential = read("credential.json", "node src/zk.js issue");
    const policy = await readPolicy(gate);
    console.log("Điều kiện trên contract:\n" + show(policy));
    const address = await net.wallet.getAddress();
    const issuerPub = [String(await gate.issuerAx()), String(await gate.issuerAy())];
    const revocation = await revocationProof(revoked(), credential.revNonce);
    if (revocation.found) return console.log("KHÔNG TẠO ĐƯỢC PROOF: credential đã bị thu hồi.");
    let result;
    try {
      result = await prove({ issuerPub, policy, challenge: BigInt(address).toString(), credential, secret, revocation });
    } catch (e) {
      if (!/Assert Failed/.test(e.message)) throw e;
      return console.log("KHÔNG TẠO ĐƯỢC PROOF: bạn không đạt điều kiện.");
    }
    const data = JSON.parse(`[${await snarkjs.groth16.exportSolidityCallData(result.proof, result.publicSignals)}]`);
    await send(gate.verify(data[0], data[1], data[2]));
    console.log("Đã xác thực ví", address);
  },

  // TRƯỜNG: thu hồi credential
  async revoke(nonce) {
    nonce = number(nonce || (await ask("Thu hồi credential số: ")));
    const net = await connect("school");
    const gate = await gateAt(net);
    const list = [...new Set([...revoked(), nonce])];
    await send(gate.setRevocationRoot((await revocationProof(list, 0)).root));
    write("revoked.json", list);
    console.log("Đã thu hồi credential số", nonce);
  },

  // VERIFIER: tra một ví
  async check(address) {
    const gate = await gateAt(await connect());
    address ||= await ask("Địa chỉ ví sinh viên: ");
    if (!ethers.isAddress(address)) throw new Error("Địa chỉ không hợp lệ");
    console.log((await gate.isVerified(address)) ? "ĐẠT" : "CHƯA ĐẠT");
  },
};

const [name, arg] = process.argv.slice(2);
if (!Object.hasOwn(commands, name)) {
  console.log("Lệnh: " + Object.keys(commands).join(" | "));
  process.exit(1);
}
commands[name](arg).then(() => process.exit(0)).catch((e) => { console.error("Lỗi:", e.shortMessage || e.message); process.exit(1); });
