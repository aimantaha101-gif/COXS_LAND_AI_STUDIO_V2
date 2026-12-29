// Package 04: Modular behavior handlers for the 6 bot team roles.
// Produces generic movement/action intents only (no final character models or art).
import type { CampState, Participant, RaidState, ResourceType, BotIntent } from './types.ts';

export type RoleContext = {
  bot: Participant;
  homeCamp: CampState;
  enemyCamp?: CampState;
  activeRaid?: RaidState;
  nearestEnemy?: Participant;
  woundedTeammate?: Participant;
  priorityResource: ResourceType;
  gatherSite: { x: number; y: number; z: number };
  huntSite: { x: number; y: number; z: number };
  patrolOffset: { x: number; z: number };
};

function dist2D(a: { x: number; z: number }, b: { x: number; z: number }): number {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

function gathererBehavior(ctx: RoleContext): BotIntent {
  const bagCount = Object.values(ctx.bot.carrying).reduce((s, n) => s + (n ?? 0), 0);
  if (bagCount >= Math.min(ctx.bot.carryCapacity, 12)) {
    const distHome = dist2D(ctx.bot.position, ctx.homeCamp.position);
    return {
      moveTarget: { ...ctx.homeCamp.position },
      run: distHome > 25,
      action: distHome <= ctx.homeCamp.storageRadius ? 'carry' : 'move',
      targetCampId: ctx.homeCamp.id,
      resourceType: ctx.priorityResource,
    };
  }
  const distSite = dist2D(ctx.bot.position, ctx.gatherSite);
  return {
    moveTarget: { ...ctx.gatherSite },
    run: false,
    action: distSite <= 3.5 ? 'gather' : 'move',
    resourceType: ctx.priorityResource,
  };
}

function defenderBehavior(ctx: RoleContext): BotIntent {
  if (ctx.nearestEnemy) {
    const distEnemyToCamp = dist2D(ctx.nearestEnemy.position, ctx.homeCamp.position);
    if (distEnemyToCamp <= 30 || ctx.homeCamp.underAttack) {
      const distToEnemy = dist2D(ctx.bot.position, ctx.nearestEnemy.position);
      return {
        moveTarget: { ...ctx.nearestEnemy.position },
        run: true,
        action: distToEnemy <= 4.0 ? 'attack' : 'defend',
        targetId: ctx.nearestEnemy.id,
      };
    }
  }
  const guardPoint = {
    x: ctx.homeCamp.position.x + ctx.patrolOffset.x,
    y: ctx.homeCamp.position.y,
    z: ctx.homeCamp.position.z + ctx.patrolOffset.z,
  };
  return {
    moveTarget: guardPoint,
    run: false,
    action: dist2D(ctx.bot.position, guardPoint) <= 2.5 ? 'defend' : 'move',
    targetCampId: ctx.homeCamp.id,
  };
}

function scoutBehavior(ctx: RoleContext): BotIntent {
  if (ctx.enemyCamp) {
    const angle = Math.atan2(
      ctx.homeCamp.position.z - ctx.enemyCamp.position.z,
      ctx.homeCamp.position.x - ctx.enemyCamp.position.x,
    );
    const vantage = {
      x: ctx.enemyCamp.position.x + Math.cos(angle) * 28,
      y: ctx.enemyCamp.position.y,
      z: ctx.enemyCamp.position.z + Math.sin(angle) * 28,
    };
    return {
      moveTarget: vantage,
      run: false,
      action: dist2D(ctx.bot.position, vantage) <= 5 ? 'idle' : 'move',
      targetCampId: ctx.enemyCamp.id,
    };
  }
  return defenderBehavior(ctx);
}

function raiderBehavior(ctx: RoleContext): BotIntent {
  const raid = ctx.activeRaid;
  if (!raid || raid.phase === 'returning' || raid.phase === 'retreating') {
    return {
      moveTarget: { ...ctx.homeCamp.position },
      run: true,
      action: 'carry',
      targetCampId: ctx.homeCamp.id,
    };
  }
  if (!ctx.enemyCamp) return defenderBehavior(ctx);

  if (raid.phase === 'engaging' && ctx.nearestEnemy) {
    const dist = dist2D(ctx.bot.position, ctx.nearestEnemy.position);
    return {
      moveTarget: { ...ctx.nearestEnemy.position },
      run: true,
      action: dist <= 4.0 ? 'attack' : 'move',
      targetId: ctx.nearestEnemy.id,
    };
  }
  if (raid.phase === 'looting') {
    return {
      moveTarget: { ...ctx.enemyCamp.position },
      run: false,
      action: 'carry',
      targetCampId: ctx.enemyCamp.id,
    };
  }
  return {
    moveTarget: { ...ctx.enemyCamp.position },
    run: raid.phase === 'approaching',
    action: 'move',
    targetCampId: ctx.enemyCamp.id,
  };
}

function hunterBehavior(ctx: RoleContext): BotIntent {
  const bagCount = Object.values(ctx.bot.carrying).reduce((s, n) => s + (n ?? 0), 0);
  if (bagCount >= 10) {
    return {
      moveTarget: { ...ctx.homeCamp.position },
      run: false,
      action: 'carry',
      targetCampId: ctx.homeCamp.id,
      resourceType: 'food',
    };
  }
  const distSite = dist2D(ctx.bot.position, ctx.huntSite);
  return {
    moveTarget: { ...ctx.huntSite },
    run: false,
    action: distSite <= 4.0 ? 'hunt' : 'move',
    resourceType: 'food',
  };
}

function medicBehavior(ctx: RoleContext): BotIntent {
  if (ctx.woundedTeammate) {
    const dist = dist2D(ctx.bot.position, ctx.woundedTeammate.position);
    return {
      moveTarget: { ...ctx.woundedTeammate.position },
      run: true,
      action: dist <= 3.5 ? 'heal' : 'move',
      targetId: ctx.woundedTeammate.id,
    };
  }
  return defenderBehavior(ctx);
}

export const BOT_ROLE_BEHAVIORS = {
  gatherer: gathererBehavior,
  defender: defenderBehavior,
  scout: scoutBehavior,
  raider: raiderBehavior,
  hunter: hunterBehavior,
  medic: medicBehavior,
} as const;
