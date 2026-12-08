export function convertBanglaPronunciation(value: string): string {
  return value
    .replace(/সা/g, "ছা")
    .replace(/সি/g, "ছি")
    .replace(/সে/g, "ছে")
    .replace(/স/g, "ছ");
}
