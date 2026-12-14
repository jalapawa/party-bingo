// On the website, players scan the game QR with their normal camera app, and
// confirm challenges with a witness PIN. Scanning in the browser comes later.

export const SCANNER_AVAILABLE = false;

export function Scanner(_: { onScan: (data: string) => void; height?: number; hint: string }) {
  return null;
}

export function Frame(_: { size?: number }) {
  return null;
}
