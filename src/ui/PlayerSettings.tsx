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
import { localizedSkill } from "../client/skillText";
import { growthCost } from "./growthCost";
import { useState } from "preact/hooks";
import type { State } from "../client/types";
import { PlayerIdlePortrait } from "./PlayerIdlePortrait";
import { EquipmentPanel } from './EquipmentPanel';
import type { Client } from '../client/api';

const ATTRIBUTES = [
  { id: "body", icon: "◇" },
  { id: "intellect", icon: "▱" },
  { id: "spirit", icon: "✧" },
] as const;

const SKILL_DEFINITIONS = [
  { id: "physical_activity", name: "신체활동", icon: "◇", description: "걷기·달리기·뛰기·주먹질·발차기 · 레벨 1부터 일반 공격 스킬 포함" },
  { id: "literacy", name: "문해", icon: "▱", description: "읽고 쓰는 능숙함" },
  { id: "speaking", name: "말하기", icon: "✧", description: "말로 표현하고 전달하는 능숙함" },
] as const;

type Props = {
  expanded?: boolean;
  initialPlayerCategory?: "attributes" | "skills";
  gameSessionClient?: Client;
  me: State["me"];
  disabled: boolean;
  command: (path: string, body?: Record<string, unknown>) => unknown;
};

export function PlayerSettings({ me, disabled, command, expanded = false, initialPlayerCategory = "attributes", gameSessionClient }: Props) {
  const { t, locale } = useTranslation();
  const [selectedHuntCategory,setSelectedHuntCategory]=useState<"history"|"substitute">("history");
  const [category, setCategory] = useState<"attributes" | "skills" | "equipment" | "hunts">(initialPlayerCategory);
  const entries = category === "attributes" ? ATTRIBUTES.map(entry => ({ ...entry, name: t(`player.${entry.id}Name`), description: t(`player.${entry.id}Description`) })) : Object.keys(me.skills).map(id => {
    // 직전 v1 서버는 생성 시 지급 스킬의 메타데이터를 제공하지 않는다.
    const definition = me.skillDefinitions?.[id] ?? SKILL_DEFINITIONS.find(skill => skill.id === id);
    if (!definition) throw new Error(`보유 스킬 정의가 없습니다: ${id}`);
    return localizedSkill(definition, locale);
  });
  const levels: Record<string, number> = category === "attributes" ? me.attributes : me.skills;
  const currency = category === "skills" ? "SP" : "CP";
  const balance = category === "skills" ? me.sp : me.cp;
  const attributeGrowth = growthCost("attributes", me.attributes, me.skills, me.skillGrowthBaselines, undefined, me.attributeGrowthBaselines);
  const locked = !["LOBBY", "FIELD"].includes(me.mode) || !!me.battleId;
  const currentGuildMembership = validateGuildMembership(me.guildMembership,me.id);
  const content = <div class="player-sheet">
    <section class="player-identity" aria-label={t("player.identity")}>
      <span class="player-kicker">{t("player.adventurer")}</span>
      <h2>{protagonistName(me, locale, t('common.heroName'))}</h2>
        <p>{t('common.accountNickname')} · {me.name}</p>
      {currentGuildMembership && <p>{t("player.guildMembership")} · {t("player.guildCertificateIssued")}</p>}
      <div class="portrait-stage"><PlayerIdlePortrait playIdleAnimation /></div>
      {canUseCostumes(me) && (gameSessionClient?<CostumeDescription key={`${gameSessionClient.tokens?.user_id}:${gameSessionClient.state?.generation}:${me.id}`} gameSessionClient={gameSessionClient}/>:<details class="costume-description">
        <summary><span class="costume-label">{t("player.costume")}</span><span>{t("player.costumeDetails")}</span></summary>
        <p>{t("player.costumeDescription")}</p>
        <p class="costume-effect-note">{t("player.costumeAppearanceOnly")}</p>
      </details>)}
      <dl class="player-resources">
        <div><dt>{t("player.coins")}</dt><dd>{me.coins}P</dd></div>
      </dl>
      <PlayerCitizenships currentCitizenshipSummary={me.citizenshipSummary} />
      <WorldSeriesStatus me={me} locale={locale} t={t} />
      {gameSessionClient && <StoryCharacterSelection key={me.id+me.playMode} client={gameSessionClient}
        disabled={disabled || (locked && me.mode!=="AWAY")} world={me.playMode==='WORLD_STORY'} />}
    </section>
    <section class="player-growth" aria-label={t("player.growth")}>
      {category !== 'equipment' && category !== 'hunts' && <><div class="growth-heading"><div><span class="player-kicker">{t("player.direction")}</span><h3>{t("player.growth")}</h3></div>
        <div class="cp-balance" role="status" aria-live="polite"><span>{t("player.available", { currency })}</span><strong>{balance ?? t("player.connectionRequired")}<small> {currency}</small></strong></div>
      </div>
      <dl class="player-resources cp-breakdown" aria-label={t("player.breakdown")}><div><dt>{t("player.generalPoints")}</dt><dd>{me.cpGeneral} <small>CP</small></dd></div><div><dt>{t("player.seasonPoints")}</dt><dd>{me.cpSeasonal} <small>CP</small></dd></div></dl>
      <p class="growth-intro">{t("player.intro")}<br />{t("player.currencies")}</p></>}
      <div class="growth-categories" role="group" aria-label={t("player.category")}>
        <button class="secondary" aria-pressed={category === "attributes"} onClick={() => setCategory("attributes")}>{t("player.attributes")}</button>
        <button class="secondary" aria-pressed={category === "skills"} onClick={() => setCategory("skills")}>{t("player.skills")}</button>
        {gameSessionClient && <button class="secondary" aria-pressed={category === 'equipment'} onClick={() => setCategory('equipment')}>{t('equipment.title')}</button>}
        {gameSessionClient && <button class="secondary" aria-pressed={category === 'hunts'} onClick={() => setCategory('hunts')}>{t('hunts.title')}</button>}
      </div>
      {category === 'hunts' && gameSessionClient ? <div key={`${me.id}:${gameSessionClient.tokens?.user_id}:${gameSessionClient.state?.generation}`}><div class="growth-categories" role="group" aria-label={t('hunts.title')}>
        <button class="secondary" aria-pressed={selectedHuntCategory==='history'} onClick={()=>setSelectedHuntCategory('history')}>{t('hunts.title')}</button>
        <button class="secondary" aria-pressed={selectedHuntCategory==='substitute'} onClick={()=>setSelectedHuntCategory('substitute')}>{t('hunts.substituteTitle')}</button>
      </div><div hidden={selectedHuntCategory!=='substitute'}><SubstituteHuntPanel gameSessionClient={gameSessionClient} actionsAreDisabled={disabled} isHuntPanelActive={selectedHuntCategory==='substitute'} /></div><div hidden={selectedHuntCategory!=='history'}><HuntLedgerPanel gameSessionClient={gameSessionClient} isLedgerPanelActive={selectedHuntCategory==='history'} /></div></div> : category === 'equipment' && gameSessionClient ? <EquipmentPanel key={`${me.id}:${gameSessionClient.tokens?.user_id}:${gameSessionClient.state?.generation}:${gameSessionClient.state?.epoch}`} gameSessionClient={gameSessionClient}
        actionsAreDisabled={disabled || !!me.battleId || !['LOBBY','FIELD','AWAY'].includes(me.mode)} playerStateVersion={me.version} /> : <>
      <p class="growth-help">{category === "skills" && t("player.skillList")}</p>
      {category === "skills" && me.battleSkillSlotLimit !== undefined && <section class="skill-loadout" aria-label={t("player.battleSlots")}>
        <h4>{t("player.battleSlots")} · {(me.battleSkillLoadout ?? []).length}/{me.battleSkillSlotLimit}</h4>
        <p>{t("player.battleSlotsHelp")}</p>
        <div class="skill-loadout-options">{entries.map(({id, name}) => {
          const loadout = me.battleSkillLoadout ?? [];
          const index = loadout.indexOf(id);
          return <label key={id}><input type="checkbox" checked={index >= 0}
            disabled={disabled || locked || (index < 0 && loadout.length >= me.battleSkillSlotLimit!)}
            onChange={() => command("/v2/players/me/skill-loadout", {skills: index >= 0 ? loadout.filter(key => key !== id) : [...loadout, id]})} />
            <span>{index >= 0 ? `${index + 1}. ` : ""}{name} · Lv. {me.skills[id]}</span></label>;
        })}</div>
      </section>}
      {category === "attributes" && <p class="growth-help">{t("player.nextCost", { category: t("player.attributes"), count: attributeGrowth.count, cost: attributeGrowth.label, currency })}</p>}
      <div class="attribute-list">{entries.map(({ id, name, icon, description }) => {
        const level = levels[id];
        const growth = category === "skills" ? growthCost("skills", me.attributes, me.skills, me.skillGrowthBaselines, id) : attributeGrowth;
        const cost = growth.cost;
        const insufficient = balance === undefined || balance < cost;
        return <div class={`attribute-card attribute-${id}${category === 'skills' && me.skillDefinitions?.[id]?.actions?.length ? ' has-skill-actions' : ''}`} key={id}>
          <span class="attribute-icon" aria-hidden="true">{icon}</span>
          <div class="attribute-info"><div><strong>{name}</strong><span>Lv. {level}{category === "skills" && level === 0 ? t("player.noEffect") : ""}</span></div><p>{description}</p></div>
          <button disabled={disabled || locked || insufficient}
            onClick={() => command(`/v2/players/me/${category}`, category === "skills" ? { skill: id } : { attribute: id })}
            aria-label={t("player.raiseLabel", { name, level, next: level + 1, cost: growth.label, currency })}>
            <strong>{t("player.raise")}</strong><span>{insufficient ? t("player.insufficient", { currency, cost: growth.label }) : t("player.spend", { cost: growth.label, currency })}</span>
          </button>
          {category === 'skills' && <SkillActionProgression currentSkillActions={me.skillDefinitions?.[id]?.actions} currentSkillLevel={level} />}
        </div>;
      })}</div>
      <p class="growth-help">{locked ? t("player.locked") : t("player.saved")}</p>
      <details class="growth-rules"><summary>{t("player.rulesTitle")}</summary><p>{t("player.rules")}</p></details>
      </>}
    </section>
  </div>;
  return expanded ? <section class="player-settings">{content}</section> :
    <details class="card player-settings"><summary>{t("player.summary", { cp: me.cp, sp: me.sp ?? t("player.connectionRequired") })}</summary>{content}</details>;
}
