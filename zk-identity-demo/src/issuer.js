// Bên cấp giữ khóa EdDSA và cấp một số hiệu mới cho mỗi chứng nhận.
const fs = require("node:fs");
const { buildEddsa, buildPoseidon } = require("circomlibjs");
const { fields, encode, claim, state, save, snapshot, run } = require("./identity");

run(async ([cmd, arg]) => {
  const eddsa = await buildEddsa();
  const hash = await buildPoseidon();
  const str = x => hash.F.toObject(x).toString();
  const key = state("issuer.key", 32, cmd === "init");
  const [ax, ay] = eddsa.prv2pub(key).map(str);
  if (cmd === "init") return console.log(ax, ay);

  if (cmd === "revoke") {
    const { pub, tree } = await snapshot();
    if (pub[0] !== ax || pub[1] !== ay) throw Error("Sai khóa bên cấp.");
    if (!Number.isInteger(+arg) || +arg < 1 || +arg > 511) throw Error("Sai số hiệu.");
    await tree.insert(+arg, 1);
    return console.log(+arg, pub[2], str(tree.root));
  }

  if (cmd !== "issue" || !/^\d+$/.test(arg)) throw Error("Dùng init, issue <id> hoặc revoke <nonce>.");
  if (BigInt(arg) >= hash.F.p) throw Error("id nằm ngoài trường.");
  const profile = JSON.parse(fs.readFileSync(0, "utf8"));
  const attrs = {};
  for (const name of fields)
    attrs[name === "ten" ? "tenHash" : name] = encode(name, profile[name]);

  const counter = "state/last-nonce";
  const revNonce = fs.existsSync(counter) ? Number(fs.readFileSync(counter)) + 1 : 1;
  if (!Number.isInteger(revNonce) || revNonce > 511) throw Error("Kiểm tra số hiệu 1–511.");
  save(counter, String(revNonce));
  const sig = eddsa.signPoseidon(key, claim(hash, arg, revNonce, attrs));
  const file = "state/credential-" + revNonce + ".json";
  save(file, JSON.stringify({ ...attrs, revNonce, sigR8x: str(sig.R8[0]),
    sigR8y: str(sig.R8[1]), sigS: sig.S.toString() }));
  console.log(file);
});
