const SEPOLIA = 'https://sepolia.etherscan.io'

export function addressUrl(address: string, base: string = SEPOLIA): string {
  return `${base}/address/${address}`
}

export function txUrl(hash: string, base: string = SEPOLIA): string {
  return `${base}/tx/${hash}`
}

export function readContractUrl(contract: string, base: string = SEPOLIA): string {
  return `${base}/address/${contract}#readContract`
}
