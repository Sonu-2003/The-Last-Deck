export type KeywordId =
  | 'block'
  | 'weak'
  | 'vulnerable'
  | 'bleed'
  | 'strength'
  | 'mark'
  | 'exhaust'
  | 'curse'
  | 'sanity'
  | 'disrupt'
  | 'ward'

export interface KeywordInfo {
  id: KeywordId
  term: string
  summary: string
}

export const keywords: Readonly<Record<KeywordId, KeywordInfo>> = {
  block: {
    id: 'block',
    term: 'Block',
    summary: 'Absorbs incoming attack damage until the start of your next turn.',
  },
  weak: {
    id: 'weak',
    term: 'Weak',
    summary: 'Reduces outgoing attack damage by 25% (rounded down).',
  },
  vulnerable: {
    id: 'vulnerable',
    term: 'Vulnerable',
    summary: 'Target takes 50% more damage from attacks (rounded down).',
  },
  bleed: {
    id: 'bleed',
    term: 'Bleed',
    summary: 'Deals direct HP loss at the start of the target’s turn, ignoring Block, then decreases by 1.',
  },
  strength: {
    id: 'strength',
    term: 'Strength',
    summary: 'Increases the damage of each Attack hit by 1 per stack.',
  },
  mark: {
    id: 'mark',
    term: 'Mark',
    summary: 'Target takes +1 damage per stack from every Attack hit. Decays by 1 each turn.',
  },
  exhaust: {
    id: 'exhaust',
    term: 'Exhaust',
    summary: 'Removed from play for the rest of the current encounter.',
  },
  curse: {
    id: 'curse',
    term: 'Curse',
    summary: 'A harmful card added to your deck. Play it to Exhaust it, or suffer its penalty.',
  },
  sanity: {
    id: 'sanity',
    term: 'Sanity',
    summary: 'Your mental steadiness (0–100). Certain forbidden cards and horrors drain it.',
  },
  disrupt: {
    id: 'disrupt',
    term: 'Disrupt',
    summary: 'Cancels the enemy’s next planned action.',
  },
  ward: {
    id: 'ward',
    term: 'Ward',
    summary: 'Grants Block automatically at the start of each of your turns.',
  },
}

export function extractKeywords(text: string, tags: readonly string[] = []): KeywordInfo[] {
  const found = new Set<KeywordId>()
  const lower = text.toLowerCase()
  const checks: readonly [KeywordId, RegExp][] = [
    ['block', /\bblock\b/],
    ['weak', /\bweak\b/],
    ['vulnerable', /\bvulnerable\b/],
    ['bleed', /\bbleed\b/],
    ['strength', /\bstrength\b/],
    ['mark', /\bmark\b/],
    ['exhaust', /\bexhaust\b/],
    ['curse', /\b(curse|dread|bleeding ink|hollow echo)\b/],
    ['sanity', /\bsanity\b/],
    ['disrupt', /\bdisrupt\b/],
    ['ward', /\bward\b/],
  ]
  for (const [id, pattern] of checks) {
    if (pattern.test(lower) || tags.includes(id)) found.add(id)
  }
  return [...found].map(id => keywords[id])
}
