/**
 * Whether a project's description says anything the title doesn't (Sya,
 * December 2026: "Tiny Dvelopment" under "Tiny's Development"). A
 * description that only repeats the title, typos and all, isn't shown
 * under it.
 */
export function summaryAddsToTitle(summary: string | null | undefined, title: string): boolean {
  const norm = (s: string) => s.toLowerCase().replace(/['’]s\b/g, "").replace(/[^a-z0-9]/g, "");
  const a = norm(summary ?? "");
  const b = norm(title);
  if (a.length < 3) return false;
  if (b.includes(a) || a.includes(b) && a.length - b.length < 6) return false;
  return similarity(a, b) < 0.75;
}

function similarity(a: string, b: string): number {
  const longest = Math.max(a.length, b.length);
  if (longest === 0) return 1;
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return 1 - prev[b.length] / longest;
}
