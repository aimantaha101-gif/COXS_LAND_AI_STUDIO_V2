// Package 04: Cooperative team bot AI with internal team alerts and dynamic role switching.
import type { WorldQuery } from '../../core/contracts.ts';
import { BOT_ROLE_BEHAVIORS } from './botRoleBehaviors.ts';
import type { CampManager } from './campManager.ts';
import type { CampRaidSystem } from './campRaidSystem.ts';
import type { SharedResourceSystem } from './sharedResourceSystem.ts';
import type { TeamCombatRules } from './teamCombatRules.ts';
import type { TeamManager } from './teamManager.ts';
import type {
  ActionAnimationSink,
  BotRole,
  Participant,
  ResourceType,
  TeamAlert,
  TeamAlertType,
  TeamId,
} from './types.ts';

export class BotTeamAI {
  private teams: TeamManager;
  private camps: CampManager;
  private resources: SharedResourceSystem;
  private raids: CampRaidSystem;
  private combat: TeamCombatRules;
  private world: WorldQuery;
  private animSink?: ActionAnimationSink;

  private alerts: TeamAlert[] = [];
  private nextAlertId = 1;
  private gatherProgress = new Map<string, number>();
  private attackCooldown = new Map<string, number>();

  constructor(
    teams: TeamManager,
    camps: CampManager,
    resources: SharedResourceSystem,
    raids: CampRaidSystem,
    combat: TeamCombatRules,
    world: WorldQuery,
    animSink?: ActionAnimationSink,
  ) {
    this.teams = teams;
    this.camps = camps;
    this.resources = resources;
    this.raids = raids;
    this.combat = combat;
    this.world = world;
    this.animSink = animSink;
  }

  postAlert(
    teamId: TeamId,
    type: TeamAlertType,
    position: { x: number; y: number; z: number },
    nowSec: number,
    durationSec = 18,
    extra?: { subjectId?: string; resource?: ResourceType },
  ): void {
    this.alerts.push({
      id: this.nextAlertId++,
      teamId,
      type,
      position: { ...position },
      subjectId: extra?.subjectId,
      resource: extra?.resource,
      createdAtSec: nowSec,
      expiresAtSec: nowSec + durationSec,
    });
    if (this.alerts.length > 60) {
      this.alerts.splice(0, this.alerts.length - 60);
    }
  }

  getTeamAlerts(teamId: TeamId, nowSec: number): TeamAlert[] {
    return this.alerts.filter((a) => a.teamId === teamId && a.expiresAtSec > nowSec);
  }

  update(dtSeconds: number, nowSec: number): void {
    this.alerts = this.alerts.filter((a) => a.expiresAtSec > nowSec);

    for (const team of this.teams.getAllTeams()) {
      const homeCamp = this.camps.getCampByTeam(team.id);
      if (!homeCamp) continue;

      const members = this.teams.getAliveMembers(team.id);
      const activeRaid = this.raids.getActiveRaid(team.id);
      const needs = this.resources.getPriorityNeeds(homeCamp);
      const priorityResource: ResourceType = needs[0] ?? 'wood';

      // Dynamic role assignment based on camp defense, raid state, health, and scarcity.
      this.assignTeamRoles(team.id, homeCamp.underAttack, !!activeRaid, members, needs);

      for (let i = 0; i < members.length; i++) {
        const bot = members[i];
        if (bot.control !== 'bot') continue;

        const cd = Math.max(0, (this.attackCooldown.get(bot.id) ?? 0) - dtSeconds);
        this.attackCooldown.set(bot.id, cd);

        const enemyCamp = activeRaid
          ? this.camps.getCamp(activeRaid.defenderCampId)
          : this.camps.getEnemyCamps(team.id)[0];

        const nearestEnemy = this.findNearestHostile(bot, 38);
        const woundedTeammate = members.find((m) => m.id !== bot.id && m.health < m.maxHealth * 0.6);

        const angle = (i * 1.9 + homeCamp.position.x * 0.05) % (Math.PI * 2);
        const gatherSite = this.clampDryPoint(
          homeCamp.position.x + Math.cos(angle) * 26,
          homeCamp.position.z + Math.sin(angle) * 26,
          homeCamp.position,
        );
        const huntSite = this.clampDryPoint(
          homeCamp.position.x + Math.cos(angle + 1.2) * 42,
          homeCamp.position.z + Math.sin(angle + 1.2) * 42,
          homeCamp.position,
        );

        const intent = BOT_ROLE_BEHAVIORS[bot.role]({
          bot,
          homeCamp,
          enemyCamp,
          activeRaid,
          nearestEnemy,
          woundedTeammate,
          priorityResource,
          gatherSite,
          huntSite,
          patrolOffset: { x: Math.cos(nowSec * 0.25 + i * 2) * 8, z: Math.sin(nowSec * 0.25 + i * 2) * 8 },
        });

        this.executeIntent(bot, homeCamp, intent, dtSeconds, cd);
      }
    }
  }

  private assignTeamRoles(
    teamId: TeamId,
    campUnderAttack: boolean,
    isRaiding: boolean,
    members: Participant[],
    needs: ResourceType[],
  ): void {
    const bots = members.filter((m) => m.control === 'bot');
    if (bots.length === 0) return;

    const someoneWounded = members.some((m) => m.health < m.maxHealth * 0.55);
    const lowFood = needs.includes('food');
    const lowWood = needs.includes('wood') || needs.includes('stone');

    for (let i = 0; i < bots.length; i++) {
      let nextRole: BotRole;
      if (campUnderAttack) {
        nextRole = i === 0 && someoneWounded ? 'medic' : 'defender';
      } else if (isRaiding) {
        nextRole = 'raider';
      } else if (i === 0) {
        nextRole = someoneWounded ? 'medic' : lowFood ? 'hunter' : 'gatherer';
      } else {
        nextRole = lowWood ? 'gatherer' : 'defender';
      }
      bots[i].role = nextRole;
    }
    void teamId;
  }

  private executeIntent(
    bot: Participant,
    homeCamp: { id: string; position: { x: number; y: number; z: number }; storageRadius: number },
    intent: ReturnType<(typeof BOT_ROLE_BEHAVIORS)[BotRole]>,
    dt: number,
    attackCd: number,
  ): void {
    // Move smoothly toward target.
    if (intent.moveTarget) {
      const dx = intent.moveTarget.x - bot.position.x;
      const dz = intent.moveTarget.z - bot.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 1.2) {
        const speed = intent.run ? 6.2 : 3.6;
        const step = Math.min(dist, speed * dt);
        const nx = bot.position.x + (dx / dist) * step;
        const nz = bot.position.z + (dz / dist) * step;
        bot.position.x = nx;
        bot.position.z = nz;
        bot.position.y = Math.max(0, this.world.heightAt(nx, nz));
        bot.yaw = Math.atan2(-dx, -dz);
      }
    }

    // Action execution.
    if (intent.action === 'gather' || intent.action === 'hunt') {
      const prev = (this.gatherProgress.get(bot.id) ?? 0) + dt;
      if (prev >= 2.2) {
        this.gatherProgress.set(bot.id, 0);
        const res: ResourceType = intent.action === 'hunt' ? 'food' : (intent.resourceType ?? 'wood');
        bot.carrying[res] = (bot.carrying[res] ?? 0) + 3;
      } else {
        this.gatherProgress.set(bot.id, prev);
      }
    } else if (intent.action === 'carry' && intent.targetCampId === homeCamp.id) {
      const d = Math.hypot(bot.position.x - homeCamp.position.x, bot.position.z - homeCamp.position.z);
      if (d <= homeCamp.storageRadius + 1.5) {
        const fullCamp = this.camps.getCamp(homeCamp.id);
        if (fullCamp) this.resources.depositAll(bot, fullCamp);
      }
    } else if (intent.action === 'heal' && intent.targetId) {
      const teammate = this.teams.getParticipant(intent.targetId);
      const camp = this.camps.getCamp(homeCamp.id);
      if (teammate && camp && camp.storage.medicine > 0 && teammate.health < teammate.maxHealth) {
        camp.storage.medicine = Math.max(0, camp.storage.medicine - 1);
        teammate.health = Math.min(teammate.maxHealth, teammate.health + 28);
      }
    } else if (intent.action === 'attack' && intent.targetId && attackCd <= 0) {
      const outcome = this.combat.applyAttack({
        attackerId: bot.id,
        targetId: intent.targetId,
        baseDamage: 12,
        weaponType: 'melee',
      });
      this.attackCooldown.set(bot.id, 1.15);
      if (outcome.targetDowned && outcome.droppedLoot) {
        const target = this.teams.getParticipant(intent.targetId);
        if (target) {
          const ownRaidTarget = this.raids.getRaidTargetingCamp(homeCamp.id);
          if (ownRaidTarget && ownRaidTarget.attackerTeamId === target.teamId) {
            this.raids.recoverLoot(homeCamp.id, outcome.droppedLoot);
          }
        }
      }
    }

    if (bot.action !== intent.action) {
      bot.action = intent.action;
      this.animSink?.onActionChanged(bot.id, intent.action, bot.yaw);
    }
  }

  private findNearestHostile(bot: Participant, maxRange: number): Participant | undefined {
    let best: Participant | undefined;
    let bestDist = maxRange;
    for (const p of this.teams.getAllParticipants()) {
      if (!p.alive || !this.teams.areHostile(bot.id, p.id)) continue;
      const d = Math.hypot(p.position.x - bot.position.x, p.position.z - bot.position.z);
      if (d < bestDist) {
        bestDist = d;
        best = p;
      }
    }
    return best;
  }

  private clampDryPoint(x: number, z: number, fallback: { x: number; y: number; z: number }): { x: number; y: number; z: number } {
    if (!this.world.isWater(x, z)) {
      return { x, y: this.world.heightAt(x, z), z };
    }
    return { x: fallback.x, y: fallback.y, z: fallback.z };
  }
}
