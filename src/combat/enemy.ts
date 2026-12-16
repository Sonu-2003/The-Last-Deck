import type { CardId } from './cards'
import { computeAttackDamage, type StatusId, type StatusMap } from './statuses'

export type EnemyId =
  | 'crawling_man'
  | 'the_nurse'
  | 'weeping_child'
  | 'the_collector'
  | 'hollow_knight'

export type IntentKind =
  | 'attack'
  | 'multi'
  | 'heavy'
  | 'defend'
  | 'buff'
  | 'debuff'
  | 'sanity'
  | 'special'
  | 'unknown'

export interface StatusApplication {
  status: StatusId
  amount: number
}

export interface Intent {
  kind: IntentKind
  name: string
  damage: number
  hits: number
  block: number
  heal?: number
  energyLoss: number
  sanityLoss?: number
  playerStatus?: readonly StatusApplication[]
  enemyStatus?: readonly StatusApplication[]
  addCurse?: CardId
  obscureNext?: boolean
}

export interface EnemyDefinition {
  id: EnemyId
  name: string
  subtitle: string
  maxHp: number
  roomTitle: string
  defeatText: string
  tint: number
  scale: number
}

export const enemyOrder: readonly EnemyId[] = [
  'crawling_man',
  'the_nurse',
  'weeping_child',
  'the_collector',
  'hollow_knight',
]

export const enemies: Readonly<Record<EnemyId, EnemyDefinition>> = {
  crawling_man: {
    id: 'crawling_man',
    name: 'The Crawling Man',
    subtitle: 'Stalker of the threshold',
    maxHp: 48,
    roomTitle: 'The Antechamber',
    defeatText: 'The Crawling Man goes still. The door behind him is already ajar.',
    tint: 0xffffff,
    scale: 1,
  },
  the_nurse: {
    id: 'the_nurse',
    name: 'The Nurse',
    subtitle: 'Keeper of rusted instruments',
    maxHp: 54,
    roomTitle: 'The Infirmary',
    defeatText: 'Her tray clatters to the floorboards. The smell of ether lingers.',
    tint: 0xd4e2d8,
    scale: 1.03,
  },
  weeping_child: {
    id: 'weeping_child',
    name: 'The Weeping Child',
    subtitle: 'Echo in the stairwell',
    maxHp: 44,
    roomTitle: 'The Nursery Landing',
    defeatText: 'The sobbing stops, leaving only the rain against the glass.',
    tint: 0xbac7e8,
    scale: 0.88,
  },
  the_collector: {
    id: 'the_collector',
    name: 'The Collector',
    subtitle: 'Archivist of debts',
    maxHp: 58,
    roomTitle: 'The Archive',
    defeatText: 'His ledger snaps shut. Loose pages scatter into the dark.',
    tint: 0xe6cfa8,
    scale: 1.06,
  },
  hollow_knight: {
    id: 'hollow_knight',
    name: 'The Hollow Knight',
    subtitle: 'Sentinel in iron',
    maxHp: 68,
    roomTitle: 'The Gallery',
    defeatText: 'The empty armor collapses with a hollow, ringing thud.',
    tint: 0xc2b8b2,
    scale: 1.12,
  },
}

export const enemy = enemies.crawling_man

export function getEnemy(id: EnemyId): EnemyDefinition {
  return enemies[id]
}

const crawlingPattern: readonly Intent[] = [
  { kind: 'attack', name: 'Raking Claws', damage: 8, hits: 1, block: 0, energyLoss: 0 },
  { kind: 'heavy', name: 'Hollow Lunge', damage: 16, hits: 1, block: 0, energyLoss: 0 },
  { kind: 'defend', name: 'Recoil', damage: 0, hits: 0, block: 6, energyLoss: 0 },
  { kind: 'debuff', name: 'Dead Whisper', damage: 4, hits: 1, block: 0, energyLoss: 1 },
]

export interface IntentContext {
  playerBlock?: number
  enemyHp?: number
  enemyMaxHp?: number
}

export function getIntent(
  seed: number,
  turn: number,
  enemyId: EnemyId = 'crawling_man',
  context: IntentContext = {},
): Intent {
  const step = (turn - 1) % 4
  const variation = turn > 4 ? ((seed >>> 0) + turn * 13) % 3 : 0

  switch (enemyId) {
    case 'crawling_man': {
      const move = crawlingPattern[step]
      return { ...move, damage: move.damage ? move.damage + variation : 0 }
    }

    case 'the_nurse': {
      if (step === 0) {
        return {
          kind: 'attack',
          name: 'Scalpel Slice',
          damage: 7 + variation,
          hits: 1,
          block: 0,
          energyLoss: 0,
          playerStatus: [{ status: 'bleed', amount: 2 }],
        }
      }
      if (step === 1) {
        if ((context.playerBlock ?? 0) >= 8) {
          return {
            kind: 'heavy',
            name: 'Forceful Sedation',
            damage: 10 + variation,
            hits: 1,
            block: 0,
            energyLoss: 0,
            playerStatus: [{ status: 'vulnerable', amount: 2 }],
          }
        }
        return {
          kind: 'debuff',
          name: 'Check Pulse',
          damage: 5 + variation,
          hits: 1,
          block: 0,
          energyLoss: 0,
          playerStatus: [{ status: 'weak', amount: 2 }],
        }
      }
      if (step === 2) {
        const wounded = (context.enemyHp ?? 54) < (context.enemyMaxHp ?? 54)
        if (wounded) {
          return {
            kind: 'defend',
            name: 'Triage',
            damage: 0,
            hits: 0,
            block: 5,
            heal: 6,
            energyLoss: 0,
          }
        }
        return {
          kind: 'multi',
          name: 'Surgical Precision',
          damage: 4,
          hits: 2,
          block: 0,
          energyLoss: 0,
        }
      }
      return {
        kind: 'multi',
        name: 'Surgical Precision',
        damage: 4 + (variation > 0 ? 1 : 0),
        hits: 2,
        block: 0,
        energyLoss: 0,
      }
    }

    case 'weeping_child': {
      if (step === 0) {
        return {
          kind: 'sanity',
          name: 'Sobbing Echo',
          damage: 4 + variation,
          hits: 1,
          block: 0,
          energyLoss: 0,
          sanityLoss: 8,
        }
      }
      if (step === 1) {
        return {
          kind: 'multi',
          name: 'Tantrum',
          damage: 3,
          hits: 3,
          block: 0,
          energyLoss: 0,
        }
      }
      if (step === 2) {
        return {
          kind: 'debuff',
          name: 'Piercing Wail',
          damage: 0,
          hits: 0,
          block: 0,
          energyLoss: 0,
          playerStatus: [
            { status: 'weak', amount: 2 },
            { status: 'vulnerable', amount: 2 },
          ],
        }
      }
      return {
        kind: 'sanity',
        name: 'Cold Tears',
        damage: 0,
        hits: 0,
        block: 0,
        heal: 4,
        energyLoss: 0,
        sanityLoss: 6,
      }
    }

    case 'the_collector': {
      if (step === 0) {
        return {
          kind: 'special',
          name: 'Catalog',
          damage: 0,
          hits: 0,
          block: 6,
          energyLoss: 0,
          addCurse: turn > 4 && (seed + turn) % 2 === 0 ? 'hollow_echo' : 'bleeding_ink',
        }
      }
      if (step === 1) {
        return {
          kind: 'attack',
          name: 'Snatch',
          damage: 9 + variation,
          hits: 1,
          block: 0,
          energyLoss: 0,
          obscureNext: true,
        }
      }
      if (step === 2) {
        return {
          kind: 'buff',
          name: 'Appraise',
          damage: 0,
          hits: 0,
          block: 0,
          energyLoss: 0,
          enemyStatus: [{ status: 'strength', amount: 2 }],
        }
      }
      return {
        kind: 'heavy',
        name: 'Claim Debt',
        damage: 12 + variation,
        hits: 1,
        block: 0,
        energyLoss: 0,
      }
    }

    case 'hollow_knight': {
      if (step === 0) {
        return {
          kind: 'defend',
          name: 'Iron Stance',
          damage: 0,
          hits: 0,
          block: 12,
          energyLoss: 0,
        }
      }
      if (step === 1) {
        return {
          kind: 'buff',
          name: 'Raise Halberd',
          damage: 0,
          hits: 0,
          block: 6,
          energyLoss: 0,
          enemyStatus: [{ status: 'strength', amount: 2 }],
        }
      }
      if (step === 2) {
        return {
          kind: 'heavy',
          name: 'Crushing Blow',
          damage: 18 + variation,
          hits: 1,
          block: 0,
          energyLoss: 0,
        }
      }
      return {
        kind: 'attack',
        name: 'Shield Bash',
        damage: 8 + variation,
        hits: 1,
        block: 0,
        energyLoss: 0,
        playerStatus: [{ status: 'vulnerable', amount: 2 }],
      }
    }
  }
}

export function attackDamage(
  intent: Intent,
  weakOrEnemyStatuses: number | StatusMap,
  playerStatuses: StatusMap = {},
): number {
  if (intent.damage <= 0) return 0
  if (typeof weakOrEnemyStatuses === 'number') {
    return weakOrEnemyStatuses > 0 ? Math.floor(intent.damage * 0.75) : intent.damage
  }
  return computeAttackDamage(intent.damage, weakOrEnemyStatuses, playerStatuses)
}
