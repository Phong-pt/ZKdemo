import { mkdirSync, writeFileSync } from 'node:fs'
import { loadArtifact } from '../backend/contract.js'

const artifact = await loadArtifact()
const target = new URL('../contracts/build/', import.meta.url)
mkdirSync(target, { recursive: true })
writeFileSync(new URL('CredentialRegistry.json', target), JSON.stringify(artifact, null, 2))
console.log(`CredentialRegistry: ${artifact.abi.length} ABI entries, ${(artifact.deployedBytecode.length - 2) / 2} bytes runtime bytecode`)
