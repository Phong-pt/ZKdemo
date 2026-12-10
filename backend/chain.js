import { JsonRpcProvider, Network, Wallet } from 'ethers'
import { persistedSecret } from './secrets.js'

const legacyRpc = process.env.SEPOLIA_RPC_URL || ''
const rpcUrl = process.env.CHAIN_RPC_URL || legacyRpc
const legacy = !process.env.CHAIN_RPC_URL && Boolean(legacyRpc)

function parseChainId(value) {
  const id = Number(value)
  return Number.isSafeInteger(id) && id > 0 ? id : null
}

const chainId = parseChainId(process.env.CHAIN_ID) ?? (legacy ? 11155111 : null)
if (rpcUrl && !chainId) throw new Error('Cần CHAIN_ID khi đặt CHAIN_RPC_URL để chống kết nối nhầm mạng')

/** Cấu hình registry. `mode` là 'chain' khi có RPC, ngược lại chỉ đọc đối tượng AnonCreds cục bộ. */
export const chainConfig = {
  mode: rpcUrl ? 'chain' : 'local',
  rpcUrl,
  chainId,
  name: process.env.CHAIN_NAME || (legacy ? 'Ethereum Sepolia' : 'Hust Identify Besu QBFT'),
  explorerUrl: (process.env.CHAIN_EXPLORER_URL || (legacy ? 'https://sepolia.etherscan.io' : '')).replace(/\/$/, ''),
  registryAddress: process.env.CREDENTIAL_REGISTRY_ADDRESS || '',
}

export const provider = chainConfig.mode === 'chain'
  ? new JsonRpcProvider(rpcUrl, Network.from(chainId), { staticNetwork: Network.from(chainId), batchMaxCount: 1 })
  : null

const privateKey = chainConfig.mode === 'chain'
  ? process.env.ISSUER_PRIVATE_KEY || persistedSecret('chain-issuer.key', () => Wallet.createRandom().privateKey)
  : ''

export const signer = privateKey ? new Wallet(privateKey, provider) : null

/** Mọi giao dịch ghi chain đi qua hàng đợi này để nonce không bị tranh nhau. */
let tail = Promise.resolve()
export function exclusive(task) {
  const run = tail.then(task, task)
  tail = run.catch(() => {})
  return run
}

/** Chain trả lời đúng mạng đã cấu hình không. Không ném lỗi, để giao diện hiển thị trạng thái. */
export async function networkHealth() {
  if (!provider) return { reachable: false }
  try {
    const [remote, blockNumber, genesis] = await Promise.all([
      provider.send('eth_chainId', []), provider.getBlockNumber(), provider.getBlock(0),
    ])
    const remoteId = Number(BigInt(remote))
    if (remoteId !== chainConfig.chainId) {
      return { reachable: true, error: `RPC trả chain ID ${remoteId}, cấu hình là ${chainConfig.chainId}` }
    }
    return { reachable: true, blockNumber, genesisHash: genesis?.hash ?? null }
  } catch {
    return { reachable: false, error: 'Không kết nối được RPC của mạng blockchain' }
  }
}

/** Gas bằng 0 trên mạng private: gửi giao dịch legacy để không bị từ chối vì phí EIP-1559. */
export async function feeOverrides() {
  const fee = await provider.getFeeData()
  return !fee.gasPrice || !fee.maxFeePerGas ? { type: 0, gasPrice: 0n } : {}
}
