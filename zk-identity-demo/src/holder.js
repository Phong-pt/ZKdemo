// Công dân giữ bí mật tại máy, chỉ chuyển id cho bên cấp.
const fs = require("node:fs");
const { buildPoseidon } = require("circomlibjs");
const { state, snapshot, run, save } = require("./identity");

run(async ([cmd, address, file]) => {
  // SnarkJS xuất A, B, C và public signals. Gate tự dựng phần cuối.
  if (cmd === "calldata") {
    const data = fs.readFileSync(0, "utf8").trim();
    const [a, b, c, signals] = JSON.parse("[" + data + "]");
    if (signals.length !== 28) throw Error("Sai mạch.");
    for (const point of [a, b, c]) console.log(JSON.stringify(point).replaceAll('"', ""));
    return;
  }
  if (!/^0x[0-9a-f]{40}$/i.test(address) || !BigInt(address)) throw Error("Thiếu địa chỉ ví Holder.");
  const hash = await buildPoseidon();
  const str = x => hash.F.toObject(x).toString();
  const challenge = BigInt(address).toString();
  const holderSecret = BigInt("0x" + state("holder.key", 31, cmd === "request").toString("hex")).toString();
  if (cmd === "request") return console.log(str(hash([holderSecret, challenge])));
  if (cmd !== "input" || !file) throw Error("Dùng input <ví> <credential.json>.");

  fs.rmSync("state/input.json", { force: true });
  const credential = JSON.parse(fs.readFileSync(file, "utf8"));
  const { pub, tree } = await snapshot();
  const [issuerAx, issuerAy, revRoot, wallet] = pub;
  if (wallet !== challenge || pub[12] === "0") throw Error("Sai ví hoặc chưa có điều kiện.");
  const path = await tree.find(credential.revNonce);
  if (path.found) throw Error("Chứng nhận đã bị thu hồi.");

  save("state/input.json", JSON.stringify({ ...credential, issuerAx, issuerAy, revRoot, challenge, holderSecret,
    condIndex: pub.slice(4, 12), condOp: pub.slice(12, 20), condValue: pub.slice(20),
    isOld0: Number(path.isOld0), oldKey: path.isOld0 ? "0" : str(path.notFoundKey),
    oldValue: path.isOld0 ? "0" : str(path.notFoundValue),
    siblings: Array.from({length: 10}, (_, i) => path.siblings[i] ? str(path.siblings[i]) : "0")
  }));
  console.log("Đã tạo state/input.json để chạy SnarkJS.");
});
