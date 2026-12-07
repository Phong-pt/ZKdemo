import { readFileSync } from 'node:fs'

const name = 'CredentialRegistry.sol'
let artifact

/** Biên dịch contract một lần. solc chạy bằng WASM nên không cần toolchain ngoài. */
export async function loadArtifact() {
  if (artifact) return artifact
  const { default: solc } = await import('solc')
  const source = readFileSync(new URL(`../contracts/${name}`, import.meta.url), 'utf8')
  const output = JSON.parse(solc.compile(JSON.stringify({
    language: 'Solidity', sources: { [name]: { content: source } },
    settings: {
      evmVersion: 'shanghai', optimizer: { enabled: true, runs: 200 },
      outputSelection: { '*': { '*': ['abi', 'evm.bytecode.object', 'evm.deployedBytecode.object'] } },
    },
  })))
  const errors = (output.errors ?? []).filter((item) => item.severity === 'error')
  if (errors.length) throw new Error(`Không biên dịch được ${name}: ${errors.map((item) => item.formattedMessage).join('\n')}`)
  const compiled = output.contracts?.[name]?.CredentialRegistry
  if (!compiled) throw new Error(`Không tìm thấy CredentialRegistry trong ${name}`)
  artifact = {
    abi: compiled.abi,
    bytecode: `0x${compiled.evm.bytecode.object}`,
    deployedBytecode: `0x${compiled.evm.deployedBytecode.object}`,
  }
  return artifact
}
