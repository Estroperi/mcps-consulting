/**
 * Topic tag suggestions for a newsletter post, read off what the admin
 * has written.
 *
 * No AI call: the assistant layer ships switched off, and a suggestion
 * list that depends on it would be empty for most admins. Two plain
 * sources instead, in this order:
 *
 *   1. Tags already used on other posts whose words appear in this one.
 *      Reusing a tag is what makes tags useful — two posts tagged
 *      "burnout" can be found together; "burnout" and "burn-out" can't.
 *   2. The words this post leans on: the terms it repeats, once the
 *      ordinary words of English are set aside.
 *
 * Pure, and safe to run in the browser on every keystroke.
 */

const STOPWORDS = new Set(
  (
    "a about above after again against all almost also am among an and any are aren't as at be because been " +
    "before being below between both but by can can't cannot could couldn't did didn't do does doesn't doing " +
    "don't down during each even ever every few for from further get gets getting go goes going gone got had " +
    "hadn't has hasn't have haven't having he her here hers herself him himself his how however i if in into " +
    "is isn't it it's its itself just know last least less let like likely made make makes making many may me " +
    "might more most much must my myself need needs never new next no nor not now of off often on once one " +
    "only or other others our ours ourselves out over own per quite rather really said same say says see seen " +
    "she should shouldn't since so some something still such take than that that's the their theirs them " +
    "themselves then there there's these they they're thing things think this those though through thus to " +
    "too toward under until up upon us use used using very want was wasn't way ways we we're well were " +
    "weren't what what's when where whether which while who whom whose why will with within without won't " +
    "would wouldn't yet you you're your yours yourself yourselves " +
    // Words every post in a consulting newsletter uses, which tag nothing.
    "able actually already always another around back become better big day days done early end enough " +
    "everyone first give good great help keep kind long look lot lots maybe mean means moment month months " +
    "part people point put right show start started stop sure tell time times today try week weeks work " +
    "working year years yes coach mcps consulting"
  ).split(/\s+/),
);

function words(text: string): string[] {
  return (text.toLowerCase().match(/[a-z][a-z'-]*[a-z]/g) ?? []).map((w) =>
    w.replace(/'s$/, ""),
  );
}

export function suggestTags(
  post: { title: string; excerpt: string; body: string },
  knownTags: string[],
  already: string[],
  limit = 8,
): string[] {
  const text = `${post.title}\n${post.excerpt}\n${post.body}`;
  const tokens = words(text);
  if (tokens.length === 0) return [];
  const have = new Set(already.map((t) => t.toLowerCase()));
  const out: string[] = [];
  const push = (t: string) => {
    if (!have.has(t) && !out.includes(t)) out.push(t);
  };

  // 1 — tags already in use, when every word of the tag is in this post.
  const present = new Set(tokens);
  const known = [...new Set(knownTags.map((t) => t.toLowerCase().trim()).filter(Boolean))];
  known
    .map((tag) => {
      const parts = words(tag);
      const hit = parts.length > 0 && parts.every((p) => present.has(p));
      const count = hit ? tokens.filter((w) => parts.includes(w)).length : 0;
      return { tag, count };
    })
    .filter((k) => k.count > 0)
    .sort((a, b) => b.count - a.count)
    .forEach((k) => push(k.tag));

  // 2 — what this post keeps coming back to. Headline words count double:
  // the writer chose them to say what the post is about.
  const titleWords = new Set(words(post.title));
  const score = new Map<string, number>();
  const content = tokens.filter((w) => w.length >= 4 && !STOPWORDS.has(w));
  for (const w of content) score.set(w, (score.get(w) ?? 0) + (titleWords.has(w) ? 2 : 1));

  // Two-word terms ("quiet quitting", "culture debt") beat either word alone.
  const pairs = new Map<string, number>();
  for (let i = 0; i + 1 < tokens.length; i++) {
    const [a, b] = [tokens[i], tokens[i + 1]];
    if (a.length < 4 || b.length < 4 || STOPWORDS.has(a) || STOPWORDS.has(b)) continue;
    const k = `${a} ${b}`;
    pairs.set(k, (pairs.get(k) ?? 0) + 1);
  }
  const strongPairs = [...pairs]
    .filter(([, n]) => n >= 2)
    .sort((x, y) => y[1] - x[1])
    .slice(0, 3)
    .map(([p]) => p);
  for (const pair of strongPairs) push(pair);

  [...score]
    .filter(([w, n]) => n >= 2 && !strongPairs.some((p) => p.split(" ").includes(w)))
    .sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0]))
    .forEach(([w]) => push(w));

  return out.slice(0, limit);
}
