// Kết nối mạng, biên dịch và gọi contract
const fs = require("fs");
const path = require("path");
const solc = require("solc");
const { ethers } = require("ethers");
const { root, read, exists, ATTRS, OPS } = require("./lib");

// Không đặt RPC_URL: dùng node trong máy. Khoá dưới đây CHỈ dành cho node đó.
const PORT = Number(process.env.PORT) || 8547;
const LOCAL = { url: `http://127.0.0.1:${PORT}`, school: "0x" + "11".repeat(32), student: "0x" + "22".repeat(32) };

async function connect(role) {
  const url = process.env.RPC_URL || LOCAL.url;
  const key = process.env.RPC_URL
    ? process.env[role === "school" ? "VERIFIER_KEY" : "STUDENT_KEY"] || process.env.PRIVATE_KEY
    : LOCAL[role];
  if (role && !key) throw new Error("Thiếu PRIVATE_KEY");
  const probe = new ethers.JsonRpcProvider(url);
  let chainId;
  try {
    chainId = BigInt(await probe.send("eth_chainId", []));
  } catch {
    throw new Error(`Không kết nối được ${process.env.RPC_URL ? "RPC_URL" : "node trong máy (mở terminal khác: node src/zk.js node)"}`);
  } finally {
    probe.destroy();
  }
  if (chainId !== 11155111n && chainId !== 31337n) throw new Error("Chỉ chạy trên Sepolia hoặc node trong máy");
  const provider = new ethers.JsonRpcProvider(url, chainId, { staticNetwork: true, cacheTimeout: -1 });
  const wallet = role ? new ethers.NonceManager(new ethers.Wallet(key, provider)) : null;
  return { provider, wallet, deployment: `deployment-${chainId}.json` };
}

function compile() {
  const src = (f) => ({ content: fs.readFileSync(path.join(root, "contracts", f), "utf8") });
  const out = JSON.parse(solc.compile(JSON.stringify({
    language: "Solidity",
    sources: { "IdentityGate.sol": src("IdentityGate.sol"), "Verifier.sol": src("Verifier.sol") },
    settings: {
      optimizer: { enabled: true, runs: 200 },
      evmVersion: "paris",
      outputSelection: { "*": { "*": ["abi", "evm.bytecode.object"] } },
    },
  })));
  const errors = (out.errors || []).filter((e) => e.severity === "error");
  if (errors.length) throw new Error(errors.map((e) => e.formattedMessage).join("\n"));
  return {
    Verifier: out.contracts["Verifier.sol"].Groth16Verifier,
    Gate: out.contracts["IdentityGate.sol"].IdentityGate,
  };
}

async function gateAt({ provider, wallet, deployment }) {
  const { gate } = read(deployment, "node src/zk.js deploy");
  if ((await provider.getCode(gate)) === "0x") throw new Error("Contract không tồn tại, hãy chạy lại: node src/zk.js deploy");
  return new ethers.Contract(gate, compile().Gate.abi, wallet || provider);
}

async function readPolicy(gate) {
  if (!(await gate.hasPolicy())) throw new Error("Bên xác thực chưa đặt điều kiện");
  const [index, op, value] = await gate.getPolicy();
  const symbol = Object.fromEntries(Object.entries(OPS).map(([s, n]) => [n, s]));
  return {
    conditions: op
      .map((o, i) => o === 0n ? null : { attr: ATTRS[Number(index[i])], op: symbol[Number(o)], value: Number(value[i]) })
      .filter(Boolean),
  };
}
const show = (p) => p.conditions.map((c) => `  ${c.attr} ${c.op} ${c.value}`).join("\n");

async function send(txPromise) {
  const receipt = await (await txPromise).wait();
  console.log(`Giao dịch: ${receipt.hash} (gas ${receipt.gasUsed})`);
}

module.exports = { PORT, LOCAL, connect, compile, gateAt, readPolicy, show, send };
