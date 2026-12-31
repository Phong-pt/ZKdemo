const fs = require("node:fs");
const { createHash, randomBytes } = require("node:crypto");
const { newMemEmptyTrie } = require("circomlibjs");
const fields = ["tuoi", "quoctich", "ten", "cccd", "sdt"];
const operators = ["", "==", "!=", ">=", "<=", ">", "<"];

function encode(name, text) {
  const s = text.normalize("NFC").trim().replace(/\s+/g, " ");
  if (name === "tuoi" && /^\d{1,3}$/.test(s) && +s <= 150) return +s;
  if (name === "cccd" && /^\d{12}$/.test(s)) return Number(s);
  if (name === "sdt" && /^0\d{9}$/.test(s)) return Number(s);
  if (name === "quoctich" && /^[a-zA-Z]{2}$/.test(s))
    return Buffer.from(s.toUpperCase()).readUInt16BE();
  if (name === "ten" && /^\p{L}[\p{L}\p{M} .’'-]*$/u.test(s)) {
    const hash = createHash("sha256").update(s).digest("hex");
    return BigInt("0x" + hash.slice(0, 62)).toString();
  }
  throw Error("Giá trị không hợp lệ cho " + name);
}

// Cùng thứ tự với Credential trong Circom.
function claim(hash, id, nonce, { tuoi, quoctich, tenHash, cccd, sdt }) {
  const index = hash([1, id, tenHash, cccd]);
  const value = hash([nonce, 0, sdt, tuoi + 256 * quoctich]);
  return hash([hash.F.toObject(index), hash.F.toObject(value)]);
}

function policy(rules) {
  if (!rules.length || rules.length > 8) throw Error("Cần 1–8 điều kiện.");
  const condIndex = Array(8).fill(0), condOp = Array(8).fill(0), condValue = Array(8).fill(0);
  rules.forEach((rule, i) => {
    const match = rule.match(/^(\w+)\s*(==|!=|>=|<=|>|<)\s*(.+)$/);
    if (!match) throw Error("Nhập thuộc tính, phép so sánh và giá trị.");
    const [, name, op, value] = match;
    condIndex[i] = fields.indexOf(name);
    condOp[i] = operators.indexOf(op);
    if (name !== "tuoi" && condOp[i] > 2) throw Error("Chỉ tuổi có thứ tự.");
    condValue[i] = encode(name, value);
  });
  return { condIndex, condOp, condValue };
}

function save(file, data) {
  fs.writeFileSync(file + ".tmp", data, { mode: 0o600 });
  fs.renameSync(file + ".tmp", file);
}
function state(name, size, create) {
  fs.mkdirSync("state", { recursive: true, mode: 0o700 });
  const file = "state/" + name;
  if (create && !fs.existsSync(file)) fs.writeFileSync(file, randomBytes(size), { flag: "wx", mode: 0o600 });
  const key = fs.readFileSync(file);
  if (key.length !== size) throw Error("Khóa không hợp lệ.");
  return key;
}

// Đọc kết quả getRequest từ cast call --json. Không chuyển uint256 sang Number.
async function snapshot() {
  const raw = fs.readFileSync(0, "utf8").trim();
  if (!raw) throw Error("Thiếu dữ liệu từ cast call getRequest.");
  const [pub, revoked] = JSON.parse(raw.replace(/([\[,])\s*(\d+)(?=\s*[,\]])/g, '$1"$2"'));
  if (pub.length !== 28 || !pub.every(x => typeof x === "string" && /^\d+$/.test(x)))
    throw Error("Cần kết quả getRequest --json với 28 giá trị thập phân.");
  const tree = await newMemEmptyTrie();
  for (const nonce of revoked) await tree.insert(Number(nonce), 1);
  if (tree.F.toObject(tree.root).toString() !== pub[2]) throw Error("Gốc thu hồi không khớp.");
  return { pub, tree };
}

function run(main) {
  main(process.argv.slice(2)).catch(e => { console.error(e.message); process.exitCode = 1; });
}
module.exports = { fields, encode, claim, state, save, snapshot, run };

if (require.main === module) run(async rules => {
  for (const column of Object.values(policy(rules))) console.log("[" + column.join(",") + "]");
});
