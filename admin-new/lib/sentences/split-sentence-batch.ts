export function splitSentenceBatch(input: string): string[] {
  return input
    .split(/\r?\n+/)
    .map((sentence) => sentence.trim())
    .filter(Boolean);
}
