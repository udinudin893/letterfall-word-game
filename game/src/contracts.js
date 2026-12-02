// Letterfall's contracts: a rotating bonus challenge that makes the player
// read the pile's shape instead of always spelling the longest word.
// Completing one pays +50 and deals the next.
export const CONTRACT_BONUS = 50;

export const CONTRACTS = [
  {
    id: 'long-haul',
    title: 'LONG HAUL',
    blurb: 'Spell a word of 6+ letters.',
    check: (word) => word.length >= 6,
  },
  {
    id: 'gold-rush',
    title: 'GOLD RUSH',
    blurb: 'Use a gold letter in a word.',
    check: (_word, tiles) => tiles.some((t) => t.gold),
  },
  {
    id: 'no-e',
    title: 'NO E ALLOWED',
    blurb: 'Spell a word with no E in it.',
    check: (word) => !word.includes('E'),
  },
  {
    id: 'big-dig',
    title: 'BIG DIG',
    blurb: 'Clear 5+ tiles with one word.',
    check: (_word, tiles) => tiles.length >= 5,
  },
  {
    id: 'vowel-play',
    title: 'VOWEL PLAY',
    blurb: 'Spell a word with 3+ vowels.',
    check: (word) => [...word].filter((ch) => 'AEIOU'.includes(ch)).length >= 3,
  },
  {
    id: 'short-and-sweet',
    title: 'SHORT & SWEET',
    blurb: 'Spell a 3-letter word.',
    check: (word) => word.length === 3,
  },
];

export function dealContract(rng, excludeId) {
  const pool = CONTRACTS.filter((c) => c.id !== excludeId);
  return pool[Math.floor(rng() * pool.length)];
}
