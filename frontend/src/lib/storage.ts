export function tryStorage(action: () => void): void {
  try {
    action()
  } catch {
    return
  }
}
