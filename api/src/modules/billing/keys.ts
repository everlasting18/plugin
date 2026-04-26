// Exclude 0/O/1/I to avoid visual confusion
const CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function segment(): string {
  return Array.from(
    { length: 4 },
    () => CHARS[Math.floor(Math.random() * CHARS.length)],
  ).join("");
}

export function generateLicenseKey(): string {
  return `PRO-${segment()}-${segment()}-${segment()}`;
}
