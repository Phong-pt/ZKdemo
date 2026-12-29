// Một phiên, một trường và một sinh viên. Chỉ public signals và proof đi vào bước xác minh.
const { spawn, execFileSync } = require("node:child_process");
const { createInterface } = require("node:readline");
const { randomBytes } = require("node:crypto");
const { chmodSync, existsSync } = require("node:fs");
const net = require("node:net");
const { once } = require("node:events");
const { buildEddsa, buildPoseidon, newMemEmptyTrie } = require("circomlibjs");
const { groth16 } = require("snarkjs");

const mode = process.argv[2];
const role = ["holder", "verifier"].includes(mode) ? mode : "issuer";
const socket = "build/issuer.sock";
const wasm = "build/identity_js/identity.wasm", zkey = "build/identity.zkey";
const verifyMethod = "verify(uint256[2],uint256[2][2],uint256[2])";
const names = []; // Vị trí thuộc tính được giữ nguyên trong cả phiên.
const operators = ["", "==", "!=", ">=", "<="];
const terminal = createInterface({ input: process.stdin, output: process.stdout });
const lines = terminal[Symbol.asyncIterator]();
terminal.on("SIGINT", () => exit());
function notify(text) {
  console.log("\n" + text);
  if (terminal.terminal) terminal.prompt(true);
}
let anvil, server, signer, gate, admin, student;
const peers = new Map();
const sendTo = (peer, data) => peer.write(JSON.stringify(data) + "\n");

function exit(code = 0) {
  server?.close();
  anvil?.kill();
  process.exit(code);
}
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => exit());
async function ask(prompt) {
  terminal.setPrompt(prompt);
  terminal.prompt();
  const { value, done } = await lines.next();
  if (done) exit();
  return value.trim();
}

// Foundry: chọn mạng, triển khai, gọi hợp đồng.
function run(tool, ...args) {
  return execFileSync(tool, args, { encoding: "utf8", timeout: 120000,
    stdio: ["ignore", "pipe", "pipe"] }).trim();
}

function wallet(role) {
  const key = process.env[role + "_KEYSTORE"];
  const password = process.env[role + "_PASSWORD_FILE"];
  if (!key || !password) throw Error("Thiếu " + role + "_KEYSTORE hoặc " + role + "_PASSWORD_FILE");
  const args = ["--keystore", key, "--password-file", password];
  return { address: run("cast", "wallet", "address", ...args), args };
}

async function startChain() {
  if (mode === "sepolia") {
    process.env.ETH_RPC_URL = process.env.SEPOLIA_RPC_URL || "";
    if (!process.env.ETH_RPC_URL || run("cast", "chain-id") !== "11155111") throw Error("Kiểm tra SEPOLIA_RPC_URL.");
    signer = wallet("ISSUER");
    admin = process.env.VERIFIER_ADDRESS;
    if (!/^0x[0-9a-f]{40}$/i.test(admin)) throw Error("Thiếu VERIFIER_ADDRESS.");
    if (await ask("Triển khai trên Sepolia bằng ETH thử nghiệm? [y/n] › ") !== "y") exit();
    return;
  }
  anvil = spawn("anvil", ["--host", "127.0.0.1", "--port", "0", "--accounts", "3"],
    { stdio: ["ignore", "pipe", "inherit"] });
  anvil.on("error", err => { console.error(err.message); exit(1); });
  const output = createInterface({ input: anvil.stdout });
  for await (const line of output) {
    const match = line.match(/Listening on (127\.0\.0\.1:\d+)/);
    if (!match) continue;
    process.env.ETH_RPC_URL = "http://" + match[1];
    const accounts = JSON.parse(run("cast", "rpc", "eth_accounts"));
    signer = localWallet(accounts[0]);
    admin = accounts[2];
    anvil.stdout.resume();
    return;
  }
  throw Error("Không mở được Anvil.");
}
const localWallet = address => ({ address, args: ["--unlocked", "--from", address] });

function deploy(contract, ...params) {
  const solc = process.argv[3] ? ["--use", process.argv[3]] : [];
  const args = params.length ? ["--constructor-args", ...params] : [];
  return JSON.parse(run("forge", "create", contract, "--broadcast", "--json",
    ...signer.args, ...solc, ...args)).deployedTo;
}
function send(method, ...args) {
  const tx = JSON.parse(run("cast", "send", ...signer.args, "--json", gate, method, ...args));
  if (BigInt(tx.status) !== 1n) throw Error("Giao dịch thất bại");
  console.log("tx", tx.transactionHash, "• block", Number(tx.blockNumber), "• gas", Number(tx.gasUsed));
}
const call = (method, ...args) => run("cast", "call", gate, method, ...args);
const help = {
  issuer: "cap ten=so, ...  |  thuhoi  |  xem  |  thoat",
  holder: "yeucau  |  prove  |  proof  |  gui  |  xem  |  thoat",
  verifier: "dieukien ten >= so, ...  |  xem [dia_chi_vi]  |  thoat"
};

function parse(text, pattern) {
  const rows = text.split(",").map(s => s.trim().match(pattern));
  if (rows.length > 8 || rows.some(m => !m || +m.at(-1) < 1 || +m.at(-1) > 0xffffffff))
    throw Error("Nhập 1–8 mục, số nguyên dương 32 bit. Gõ help để xem cú pháp.");
  return rows;
}
function attributes(text) {
  const rows = parse(text, /^([A-Za-z]\w*)\s*=\s*(\d+)$/);
  const attrs = new Map(rows.map(([, name, value]) => [name, +value]));
  const schema = [...new Set([...names, ...attrs.keys()])];
  if (attrs.size !== rows.length || schema.length > 8) throw Error("Tối đa 8 tên khác nhau trong phiên.");
  names.splice(0, names.length, ...schema);
  return Array.from({ length: 8 }, (_, i) => attrs.get(names[i]) ?? 0);
}
function policy(text) {
  const rows = parse(text, /^(\w+)\s*(==|!=|>=|<=)\s*(\d+)$/);
  const index = Array(8).fill(0), op = Array(8).fill(0), value = Array(8).fill(0);
  rows.forEach(([, name, operator, n], i) => {
    if (!names.includes(name)) throw Error("Tên chưa được cấp trong phiên: " + name);
    index[i] = names.indexOf(name);
    op[i] = operators.indexOf(operator);
    value[i] = +n;
  });
  send("setPolicy(uint256[8],uint256[8],uint256[8])",
    ...[index, op, value].map(a => JSON.stringify(a)));
}
function readPolicy() {
  const [condIndex, condOp, condValue] = JSON.parse(call("getPolicy()(uint256[8],uint256[8],uint256[8])", "--json"));
  return { condIndex, condOp, condValue };
}
function status(address = student) {
  const { condIndex, condOp, condValue } = readPolicy();
  const rules = condOp.flatMap((op, i) => +op ? [names[condIndex[i]] + " " + operators[op] + " " + condValue[i]] : []);
  console.log("policy", rules.join(", ") || "∅", "• version", call("version()(uint256)"));
  console.log("revRoot", call("revRoot()(uint256)").split(" ")[0]);
  if (address) console.log(address, "isVerified", call("isVerified(address)(bool)", address));
}

async function prove(input) {
  if (call("revRoot()(uint256)").split(" ")[0] !== input.revRoot)
    throw Error("Gốc thu hồi đã thay đổi. Cần đường dẫn Merkle mới.");
  if (call("hasPolicy()(bool)") !== "true") throw Error("Chưa đặt điều kiện.");
  const conditions = readPolicy();
  const start = performance.now();
  const result = await groth16.fullProve({ ...input, ...conditions }, wasm, zkey);
  console.log("Groth16 •", result.publicSignals.length, "public signals •", Math.round(performance.now()-start), "ms");
  return result;
}
async function verify({ proof, publicSignals }) {
  const data = await groth16.exportSolidityCallData(proof, publicSignals);
  const args = JSON.parse("[" + data + "]").slice(0, 3).map(v => JSON.stringify(v).replaceAll('"', ""));
  send(verifyMethod, ...args);
  console.log("isVerified", call("isVerified(address)(bool)", signer.address));
}

// Kênh cục bộ giữa ba terminal. Chỉ holder nhận dữ liệu đã ký.
async function issuer() {
  if (existsSync(socket)) throw Error("Đã có phiên issuer. Mở make holder hoặc make verifier.");
  await startChain();
  const eddsa = await buildEddsa(), poseidon = await buildPoseidon();
  const str = x => poseidon.F.toObject(x).toString();
  const key = randomBytes(32);
  const [issuerAx, issuerAy] = eddsa.prv2pub(key).map(str);
  const tree = await newMemEmptyTrie();
  const verifier = deploy("contracts/Verifier.sol:Groth16Verifier");
  gate = deploy("contracts/IdentityGate.sol:IdentityGate", verifier, admin, issuerAx, issuerAy, str(tree.root));
  let request, nonce = 0, active = false;
  const snapshot = () => ({ names, student, revoked: active ? nonce - 1 : nonce });
  const publish = () => {
    for (const peer of peers.values()) sendTo(peer, snapshot());
  };
  server = net.createServer(peer => {
    peer.on("error", () => peer.destroy());
    const reader = createInterface({ input: peer });
    let who;
    reader.on("line", line => {
      if (!who) {
        if (!["holder", "verifier"].includes(line) || peers.has(line)) return peer.end();
        who = line;
        peers.set(who, peer);
        sendTo(peer, { gate, admin, rpc: mode === "sepolia" ? null : process.env.ETH_RPC_URL, ...snapshot() });
      } else if (who === "holder" && !active && /^0x[0-9a-f]{40} [0-9]+$/i.test(line)) {
        [student, request] = line.split(" ");
        publish();
        notify("Yêu cầu từ " + student + " • dùng cap để ký.");
      }
    });
    peer.on("close", () => {
      if (who) peers.delete(who);
      if (who === "holder") request = null;
    });
  });
  server.listen(socket);
  await once(server, "listening");
  chmodSync(socket, 0o600);
  console.log("Ví trường", signer.address, "• IdentityGate", gate, "• mở make holder và make verifier ở hai terminal khác.");
  return async (cmd, text) => {
    if (cmd === "cap") {
      if (!request || active) throw Error("Cần yêu cầu mới từ holder. Chỉ giữ một chứng nhận đang hiệu lực.");
      if (nonce >= 1023) throw Error("Đã hết số hiệu trong phiên.");
      const attrs = attributes(text);
      const path = await tree.find(++nonce);
      const sig = eddsa.signPoseidon(key, poseidon([request, nonce, ...attrs]));
      sendTo(peers.get("holder"), { credential: { issuerAx, issuerAy, revNonce: nonce, attrs,
        revRoot: str(tree.root), isOld0: Number(path.isOld0),
        oldKey: path.isOld0 ? "0" : str(path.notFoundKey),
        oldValue: path.isOld0 ? "0" : str(path.notFoundValue),
        siblings: Array.from({ length: 10 }, (_, i) => i < path.siblings.length ? str(path.siblings[i]) : "0"),
        sigR8x: str(sig.R8[0]), sigR8y: str(sig.R8[1]), sigS: sig.S.toString() } });
      request = null;
      active = true;
      console.log("Đã ký và chuyển chứng nhận #" + nonce);
      publish();
    } else if (cmd === "thuhoi" && !text) {
      if (!active) throw Error("Không có chứng nhận đang hiệu lực.");
      await tree.insert(nonce, 1);
      try { send("setRevocationRoot(uint256)", str(tree.root)); }
      catch (err) { await tree.delete(nonce); throw err; }
      active = false;
      publish();
    } else console.log(help.issuer);
  };
}

async function join() {
  const peer = net.connect(socket);
  await once(peer, "connect").catch(() => { throw Error("Mở make issuer và đợi đến dấu nhắc issuer › trước."); });
  peer.on("close", () => { console.log("Phiên đã đóng hoặc vai này đã được dùng."); exit(); });
  peer.on("error", () => exit(1));
  const reader = createInterface({ input: peer });
  peer.write(role + "\n");
  const [first] = await once(reader, "line");
  const session = JSON.parse(first);
  names.push(...session.names);
  student = session.student;
  gate = session.gate;
  process.env.ETH_RPC_URL = session.rpc || process.env.SEPOLIA_RPC_URL || "";
  if (session.rpc) {
    const accounts = JSON.parse(run("cast", "rpc", "eth_accounts"));
    signer = localWallet(accounts[role === "holder" ? 1 : 2]);
  } else {
    if (!process.env.ETH_RPC_URL || run("cast", "chain-id") !== "11155111") throw Error("Kiểm tra SEPOLIA_RPC_URL.");
    signer = wallet(role.toUpperCase());
  }
  if (role === "verifier" && signer.address.toLowerCase() !== session.admin.toLowerCase()) throw Error("Sai ví verifier.");
  console.log("IdentityGate", gate, "• ví", signer.address, "• thuộc tính", names.join(", "));
  const secret = role === "holder" ? BigInt("0x" + randomBytes(31).toString("hex")).toString() : null;
  let input, result;
  reader.on("line", line => {
    const msg = JSON.parse(line);
    if (msg.names) {
      names.splice(0, names.length, ...msg.names);
      student = msg.student;
      if (input && msg.revoked >= input.revNonce) { input = null; notify("Trường đã thu hồi chứng nhận."); }
      if (role === "verifier" && names.length) notify("Thuộc tính: " + names.join(", ") + " • dùng xem để đọc contract.");
    } else if (msg.credential && role === "holder") {
      input = { ...msg.credential, holderSecret: secret, challenge: BigInt(signer.address).toString() };
      result = null;
      notify("Đã nhận chứng nhận #" + input.revNonce);
    }
  });
  if (role === "verifier") return (cmd, text) => {
    if (cmd === "dieukien") policy(text);
    else console.log(help.verifier);
  };
  return async (cmd) => {
    if (cmd === "yeucau") {
      if (input) throw Error("Đang giữ chứng nhận.");
      const poseidon = await buildPoseidon();
      peer.write(signer.address + " " + poseidon.F.toObject(poseidon([secret])) + "\n");
      console.log("Đã gửi yêu cầu cho trường.");
    } else if (cmd === "prove") {
      if (!input) throw Error("Chưa có chứng nhận đang hiệu lực.");
      result = null;
      result = await prove(input);
    } else if (cmd === "proof" || cmd === "gui") {
      if (!result) throw Error("Chưa có proof.");
      if (cmd === "proof") console.log(JSON.stringify(result, null, 2));
      else await verify(result);
    } else console.log(help.holder);
  };
}
async function main() {
  const handle = role === "issuer" ? await issuer() : await join();
  console.log(help[role]);
  for (;;) {
    const [cmd, ...args] = (await ask("\n" + role + " › ")).split(/\s+/);
    if (cmd === "thoat") return;
    try {
      if (cmd === "xem") status(args[0]);
      else await handle(cmd, args.join(" "));
    } catch (err) {
      console.error(err.stderr?.trim() || err.stdout?.trim() || err.message);
    }
  }
}
main().then(() => exit()).catch(err => { console.error(err.message); exit(1); });
