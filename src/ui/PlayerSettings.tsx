import {battleLoadout} from '../client/battleLoadout';
import {ActionPractice} from './ActionPractice';
import {KnowledgeStudy} from './KnowledgeStudy';
import {skillIconStyles} from './playerGrowthIcons';
import {BattleReviewChoices} from './BattleReviewChoices';
import {BattleActionLoadout} from './BattleActionLoadout';
import {ATTRIBUTE_GROWTH_CATEGORY, SKILL_GROWTH_CATEGORY} from './growthCost';
import {canUseCostumes} from '../client/costumeAccess';
import {protagonistName} from '../client/protagonist';
import {validateGuildMembership} from '../client/guildMembership';
import {CostumeDescription} from './CostumeDescription';
import {SubstituteHuntPanel} from './SubstituteHuntPanel';
import {HuntLedgerPanel} from './HuntLedgerPanel';
import {SkillActionProgression} from './SkillActionProgression';
import {StoryCharacterSelection} from './StoryCharacterSelection';
import {WorldSeriesStatus} from "./WorldSeriesStatus";
import {PlayerCitizenships} from "./PlayerCitizenships";
import { useTranslation } from "../i18n";
import { localizedSkill, ownedSkillDefinition } from "../client/skillText";
import { balanceAfterGrowth, growthShortfall, readPlayerGrowthCost } from "./growthCost";
import { useEffect, useMemo, useState } from "preact/hooks";
import type { Position, State } from "../client/types";
import { PlayerIdlePortrait } from "./PlayerIdlePortrait";
import { EquipmentPanel } from './EquipmentPanel';
import type { Client } from '../client/api';
import {equipmentInventoryPath} from '../client/equipment-paths.mjs';
import {PHYSICAL_ACTIVITY_SKILL, PLAYER_GAME_MODE} from '../client/gameContract';
const PLAYER_HUNTS_TAB = 'hunts';
const PLAYER_HUNT_TAB = {
  history: 'history',
  substitute: 'substitute',
} as const;
const PLAYER_EQUIPMENT_TAB = 'equipment';

const ATTRIBUTES = [
  { id: "body", icon: undefined },
  { id: "intellect", icon: undefined },
  { id: "spirit", icon: undefined },
] as const;

type Props = {
  previewWorkshop?: (entrance: Position) => void;
  expanded?: boolean;
  initialPlayerCategory?: "attributes" | "skills";
  gameSessionClient?: Client;
  me: State["me"];
  disabled: boolean;
  command: (path: string, body?: Record<string, unknown>) => unknown;
};

export function PlayerSettings({ previewWorkshop, me, disabled, command, expanded = false, initialPlayerCategory = "attributes", gameSessionClient }: Props) {
  const { t, locale } = useTranslation();
  // 탭을 옮겨도 같은 플레이어 창에서만 마지막으로 조회한 페이지를 기억한다.
  const huntBookmark = useMemo(() => ({cursors: [0]}), [
    me.id, gameSessionClient?.tokens?.user_id, gameSessionClient?.state?.generation,
  ]);
  const [selectedHuntCategory,setSelectedHuntCategory]=useState<"history"|"substitute">(PLAYER_HUNT_TAB.history);
  const [category, setCategory] = useState<"attributes" | "skills" | "equipment" | "hunts">(initialPlayerCategory);
  // 성장 직후 시작한 조회는 같은 세션·버전의 장비 탭에서 한 번만 이어받는다.
  const growthInputs = [me.attributes.body, me.attributes.spirit, me.skills[PHYSICAL_ACTIVITY_SKILL]].join('/');
  const growthSnapshot = useMemo<{inputs:string; version?:number; page?:Promise<unknown>}>(() => ({inputs:growthInputs}),
    [gameSessionClient, me.id, gameSessionClient?.tokens?.user_id, gameSessionClient?.state?.generation, gameSessionClient?.state?.epoch]);
  useEffect(() => {
    if (growthSnapshot.inputs === growthInputs) return;
    growthSnapshot.inputs = growthInputs;
    growthSnapshot.page = undefined;
    if (!gameSessionClient || category === PLAYER_EQUIPMENT_TAB || me.battleId) return;
    growthSnapshot.version = me.version;
    growthSnapshot.page = gameSessionClient.request(equipmentInventoryPath(''))
      .then(page => page?.playerVersion === me.version ? page : undefined)
      .catch(() => undefined);
  }, [growthSnapshot, growthInputs]);
  function takeGrowthSnapshot() {
    const page = growthSnapshot.page;
    growthSnapshot.page = undefined;
    return growthSnapshot.version === me.version ? page : undefined;
  }
  const entries = category === ATTRIBUTE_GROWTH_CATEGORY ? ATTRIBUTES.map(entry => ({ ...entry, name: t(`player.${entry.id}Name`), description: t(`player.${entry.id}Description`) })) : Object.keys(me.skills).map(id => {
    const definition = ownedSkillDefinition(id, me.skillDefinitions);
    if (!definition) throw new Error(`보유 지식 정의가 없습니다: ${id}`);
    return localizedSkill(definition, locale);
  });
  const levels: Record<string, number> = category === ATTRIBUTE_GROWTH_CATEGORY ? me.attributes : me.skills;
  const currency = category === SKILL_GROWTH_CATEGORY ? "SP" : "CP";
  const showHuntHistory = selectedHuntCategory === PLAYER_HUNT_TAB.history;
  const showSubstituteHunts = selectedHuntCategory === PLAYER_HUNT_TAB.substitute;
  const balance = category === SKILL_GROWTH_CATEGORY ? me.sp : me.cp;
  const attributeGrowth = readPlayerGrowthCost(me);
  const locked = !["LOBBY", "FIELD"].includes(me.mode) || !!me.battleId;
  const selectedActions = category === SKILL_GROWTH_CATEGORY ? battleLoadout(me).selected : [];
  const growthPaused = category === SKILL_GROWTH_CATEGORY && !!me.knowledgeReadOnly;
  const currentGuildMembership = validateGuildMembership(me.guildMembership,me.id);
  const content = <div class="player-sheet">
    <section class="player-identity" aria-label={t("player.identity")}>
      <div class="player-profile">
        <div class="portrait-stage"><PlayerIdlePortrait currentPlayerState={me} playIdleAnimation /></div>
        <div class="player-profile-name">
          <span class="player-kicker">{t("player.adventurer")}</span>
          {me.worldGuild?.benefits?.showTitle && <strong>{t("guild.veteranTitle")}</strong>}
          <h2>{protagonistName(me, locale, t('common.heroName'))}</h2>
          <p>{t('common.accountNickname')} · {me.name}</p>
          {currentGuildMembership && <p>{t("player.guildMembership")} · {t("player.guildCertificateIssued")}</p>}
        </div>
        <dl class="player-vitals">
          {([['HP', me.hp, me.maxHp], ['FP', me.fp, me.fpMax]] as const).map(([label, value, maximum]) =>
            value != null && <div key={label}>
              <dt>{label}</dt><dd>{value}{maximum != null && <span> / {maximum}</span>}</dd>
              {maximum != null && maximum > 0 && <dd class="player-gauge" aria-hidden="true">
                <i style={{width: Math.min(100, Math.max(0, value / maximum * 100)) + '%'}}/>
              </dd>}
            </div>)}
          <div class="player-wallet"><dt>{t("player.coins")}</dt><dd>{me.coins}P</dd></div>
        </dl>
      </div>
      {canUseCostumes(me) && (gameSessionClient?<CostumeDescription key={`${gameSessionClient.tokens?.user_id}:${gameSessionClient.state?.generation}:${me.id}`} gameSessionClient={gameSessionClient}/>:<details class="costume-description">
        <summary><span class="costume-label">{t("player.costume")}</span><span>{t("player.costumeDetails")}</span></summary>
        <p>{t("player.costumeDescription")}</p>
        <p class="costume-effect-note">{t("player.costumeAppearanceOnly")}</p>
      </details>)}
      <div class="player-credentials">
        <PlayerCitizenships currentCitizenshipSummary={me.citizenshipSummary} />
        <WorldSeriesStatus me={me} locale={locale} t={t}>
          {gameSessionClient && <StoryCharacterSelection key={me.id} client={gameSessionClient}
            disabled={disabled || (locked && me.mode!==PLAYER_GAME_MODE.away)} />}
        </WorldSeriesStatus>
      </div>
    </section>
    <section class="player-growth" aria-label={t("player.growth")}>
      <div class="growth-categories" role="group" aria-label={t("player.category")}>
        <button class="secondary" aria-pressed={category === ATTRIBUTE_GROWTH_CATEGORY} onClick={() => setCategory(ATTRIBUTE_GROWTH_CATEGORY)}>{t("player.attributes")}</button>
        <button class="secondary" aria-pressed={category === SKILL_GROWTH_CATEGORY} onClick={() => setCategory(SKILL_GROWTH_CATEGORY)}>{t(me.learnedActionIds ? "player.knowledgeAndActions" : "player.skills")}</button>
        {gameSessionClient && <button class="secondary" aria-pressed={category === PLAYER_EQUIPMENT_TAB} onClick={() => setCategory(PLAYER_EQUIPMENT_TAB)}>{t('equipment.title')}</button>}
        {gameSessionClient && <button class="secondary" aria-pressed={category === PLAYER_HUNTS_TAB} onClick={() => setCategory(PLAYER_HUNTS_TAB)}>{t('hunts.title')}</button>}
      </div>
      {category !== PLAYER_EQUIPMENT_TAB && category !== PLAYER_HUNTS_TAB &&
        <div class="growth-budget">
          <div class="cp-balance" role="status" aria-live="polite">
            <span>{t("player.available", {currency})}</span>
            <strong>{balance ?? t("player.connectionRequired")}<small> {currency}</small></strong>
          </div>
          {category === ATTRIBUTE_GROWTH_CATEGORY && <dl class="cp-breakdown" aria-label={t("player.breakdown")}>
            <div><dt>{t("player.generalPoints")}</dt><dd>{me.cpGeneral} CP</dd></div>
            <div><dt>{t("player.seasonPoints")}</dt><dd>{me.cpSeasonal} CP</dd></div>
          </dl>}
        </div>}
      {category === PLAYER_HUNTS_TAB && gameSessionClient ? <div key={`${me.id}:${gameSessionClient.tokens?.user_id}:${gameSessionClient.state?.generation}`}><div class="growth-categories" role="group" aria-label={t('hunts.title')}>
        <button class="secondary" aria-pressed={showHuntHistory} onClick={()=>setSelectedHuntCategory(PLAYER_HUNT_TAB.history)}>{t('hunts.title')}</button>
        <button class="secondary" aria-pressed={showSubstituteHunts} onClick={()=>setSelectedHuntCategory(PLAYER_HUNT_TAB.substitute)}>{t('hunts.substituteTitle')}</button>
      </div>
      <div hidden={!showSubstituteHunts}><SubstituteHuntPanel gameSessionClient={gameSessionClient} actionsAreDisabled={disabled} isHuntPanelActive={showSubstituteHunts} /></div>
      <div hidden={!showHuntHistory}><HuntLedgerPanel bookmark={huntBookmark} gameSessionClient={gameSessionClient} isLedgerPanelActive={showHuntHistory} /></div>
      </div> : category === PLAYER_EQUIPMENT_TAB && gameSessionClient ? <EquipmentPanel previewWorkshop={previewWorkshop} key={`${me.id}:${gameSessionClient.tokens?.user_id}:${gameSessionClient.state?.generation}:${gameSessionClient.state?.epoch}`} gameSessionClient={gameSessionClient}
        actionsAreDisabled={disabled || !!me.battleId || !['LOBBY','FIELD','AWAY'].includes(me.mode)} playerStateVersion={me.version} takeGrowthSnapshot={takeGrowthSnapshot} /> : <>
      {category === SKILL_GROWTH_CATEGORY && <p class="growth-help">{t(me.learnedActionIds ? "player.knowledgeHelp" : "player.skillList")}</p>}
      {category === SKILL_GROWTH_CATEGORY && <KnowledgeStudy attributes={ATTRIBUTES} me={me} command={command} disabled={disabled || locked} />}
      {category === SKILL_GROWTH_CATEGORY && <ActionPractice me={me} command={command} disabled={disabled || locked} />}
      {category === SKILL_GROWTH_CATEGORY && <BattleReviewChoices me={me} command={command} disabled={disabled || locked} />}
      {category === SKILL_GROWTH_CATEGORY && me.battleSkillSlotLimit !== undefined &&
        <BattleActionLoadout key={JSON.stringify([me.id, me.battleActionLoadout, me.battleSkillLoadout])}
          openEquipment={gameSessionClient ? () => setCategory(PLAYER_EQUIPMENT_TAB) : undefined}
          me={me} disabled={disabled || locked} command={command} limit={me.battleSkillSlotLimit} />}
      {category === ATTRIBUTE_GROWTH_CATEGORY && <p class="growth-help">{t("player.nextCost", { category: t("player.attributes"), count: attributeGrowth.count, cost: attributeGrowth.label, currency })}</p>}
      <p class="growth-help growth-warning">{growthPaused ? t("player.knowledgePaused") : locked ? t("player.locked") : t("player.saved")}</p>
      <div class="attribute-list">{entries.map(({ id, name, icon, description }) => {
        const level = levels[id];
        const growth = category === SKILL_GROWTH_CATEGORY ? readPlayerGrowthCost(me, id) : attributeGrowth;
        const unmet = category === SKILL_GROWTH_CATEGORY ? me.skillGrowthShortfalls?.[id] ?? [] : [];
        const prerequisites = unmet.map(item => {
          const attribute = ATTRIBUTES.find(entry => entry.id === item.id);
          const label = attribute ? t(`player.${attribute.id}Name`) : item.names?.[locale] ?? item.id;
          return t("player.growthRequirement", {name: label, current: item.current ?? "—", required: item.required});
        }).join(" · ");
        const missing = growthShortfall(growth.label, balance);
        const costLabel = missing === undefined ? t("player.connectionRequired")
          : missing > 0n ? t("player.insufficient", { currency, cost: growth.label, missing: missing.toString() })
          : t("player.spend", { cost: growth.label, currency });
        const remainingPoints = balanceAfterGrowth(growth.label, balance);
        const balancePreview = remainingPoints === undefined ? "" : t("player.afterGrowth", { remaining: remainingPoints, currency });
        const raiseLabel = t("player.raiseLabel", { name, level, next: level + 1, cost: growth.label, currency });
        const unavailableReason = prerequisites ? [prerequisites, costLabel].join(" · ") : missing === undefined ? costLabel
          : missing > 0n ? t("player.shortfall", { currency, missing: missing.toString() }) : "";
        const skillStyle = category === SKILL_GROWTH_CATEGORY ? skillIconStyles.get(id) : undefined;
        return <div class={`attribute-card attribute-${id}${category === SKILL_GROWTH_CATEGORY && me.skillDefinitions?.[id]?.actions?.length ? ' has-skill-actions' : ''}`} key={id}>
          <span class="attribute-icon" aria-hidden="true">
            {category === ATTRIBUTE_GROWTH_CATEGORY ? <span class="attribute-art" />
              : skillStyle ? <span class="skill-art" style={skillStyle} /> : icon}
          </span>
          <div class="attribute-info"><div><strong>{name}</strong><span>Lv. {level}{category === SKILL_GROWTH_CATEGORY && level === 0 ? t("player.noEffect") : ""}</span></div><p>{description}</p>{prerequisites ? <p class="growth-warning">{prerequisites}</p> : balancePreview && <p>{balancePreview}</p>}</div>
          <button disabled={disabled || locked || growthPaused || unmet.length > 0 || missing !== 0n}
            onClick={() => command(`/v2/players/me/${category}`, category === SKILL_GROWTH_CATEGORY ? { skill: id } : { attribute: id })}
            aria-label={unavailableReason ? `${raiseLabel} · ${unavailableReason}` : [raiseLabel, balancePreview].filter(Boolean).join(" · ")}>
            <strong>{t("player.raise")}</strong><span>{costLabel}</span>
          </button>
          {category === SKILL_GROWTH_CATEGORY && <SkillActionProgression me={me} selected={selectedActions} attributes={ATTRIBUTES} currentSkillActions={me.skillDefinitions?.[id]?.actions} currentSkillLevel={level} />}
        </div>;
      })}</div>
      <details class="growth-rules"><summary>{t("player.rulesTitle")}</summary><p>{t("player.currencies")}</p><p>{!me.openWorldOnly && t("player.storyStart")} {t("player.rules")}</p></details>
      </>}
    </section>
  </div>;
  return expanded ? <section class="player-settings">{content}</section> :
    <details class="card player-settings"><summary>{t("player.summary", { cp: me.cp, sp: me.sp ?? t("player.connectionRequired") })}</summary>{content}</details>;
}
