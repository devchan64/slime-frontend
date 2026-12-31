import {WorldDelivery} from './WorldDelivery';
import {GAME_API_PATH} from '../client/gameContract';
import {hasLocalCitizenship} from '../client/citizenship-summary-validation.mjs';
import {canOpenFacilityService, CITY_FACILITY_SERVICES, GUILD_FACILITY_KIND} from './cityFacilityServices';
import type {ComponentChildren} from 'preact';
import {useState} from 'preact/hooks';
import type {Client} from '../client/api';
import type {CityBuilding,Position} from '../client/types';
import {useTranslation} from '../i18n';
import {NpcDialogue} from './NpcDialogue';
import {PartyFormationPanel} from './PartyFormationPanel';
import {GuildRecruitmentPanel} from './GuildRecruitmentPanel';
import {CitizenshipPricePanel} from './CitizenshipPricePanel';
import {WorldGuild} from './WorldGuild';
import {GuildTradePanel} from './GuildTradePanel';
import {FIRST_LESSON_SERVICE, FirstLesson, offersFirstLesson} from './FirstLesson';
import {SkillCardPanel} from './SkillCardPanel';
import {WorkshopPanel} from './WorkshopPanel';
import './buildingFacilityNavigation.css';
import {RESIDENTIAL_FACILITY_KIND} from '../game/terrain/terrainContract';

const GUILD_ACTIVITY = 'guildActivity';
const FORMATION_SERVICE = "formation";
type BuildingServiceEntry={serviceIdentifier:string;serviceLabel:string;serviceContent:ComponentChildren;serviceAvailable:boolean};
export function BuildingFacilityNavigation({currentBuildingDefinition,gameSessionClient,actionsAreDisabled,facilityInteractionAvailable,currentPlayerVersion,onShowGuild,onOpenCardStorage}:{
  currentBuildingDefinition:CityBuilding;gameSessionClient:Client;actionsAreDisabled:boolean;facilityInteractionAvailable:boolean;currentPlayerVersion:number;
  onOpenCardStorage?: () => void;
  onShowGuild?: (entrance: Position) => void;
}){
  const {t:translateBuildingText,locale}=useTranslation();
  const [selectedServiceIdentifier,setSelectedServiceIdentifier]=useState('');
  const [visitedServiceIdentifiers,setVisitedServiceIdentifiers]=useState<string[]>([]);
  const currentFacilityIdentifier=currentBuildingDefinition.facilityId;
  const sharedFacilityProperties={gameSessionClient,onShowGuild,onOpenCardStorage,currentFacilityIdentifier:currentFacilityIdentifier!,actionsAreDisabled,embeddedPanelEnabled:true};
  const currentServiceEntries:BuildingServiceEntry[]=(currentBuildingDefinition.npcs??[]).map(currentBuildingNpc=>({
    serviceIdentifier:`npc:${currentBuildingNpc.id}`,serviceLabel:translateBuildingText('npc.talk',{name:currentBuildingNpc.name}),serviceAvailable:true,
    serviceContent:<NpcDialogue onShowGiver={onShowGuild} onShowGuild={currentBuildingDefinition.facilityKind === GUILD_FACILITY_KIND ? undefined : onShowGuild} gameSessionClient={gameSessionClient} currentNpcIdentifier={currentBuildingNpc.id} currentNpcName={currentBuildingNpc.name}
      actionsAreDisabled={actionsAreDisabled} currentPlayerVersion={currentPlayerVersion} embeddedPanelEnabled/>,
  }));
  const [reportPending,setReportPending] = useState(false);
  const [reportFailed,setReportFailed] = useState(false);
  const guild = gameSessionClient.state?.me.worldGuild;
  if (currentBuildingDefinition.facilityKind === GUILD_FACILITY_KIND && guild) {
    const state = gameSessionClient.state;
    const citizen = state && hasLocalCitizenship(state.me.citizenshipSummary, state.map.id, state.serverTime);
    async function guildCommand(path:string, body:Record<string,unknown>) {
      if (!currentFacilityIdentifier || reportPending) return;
      setReportPending(true);
      setReportFailed(false);
      try {
        await gameSessionClient.command(path,{...body,facilityId:currentFacilityIdentifier});
      } catch {
        setReportFailed(true);
      } finally {
        setReportPending(false);
      }
    }
    const locked = actionsAreDisabled || !facilityInteractionAvailable || !citizen || reportPending;
    currentServiceEntries.push({
      serviceIdentifier:GUILD_ACTIVITY, serviceLabel:translateBuildingText('guild.activity'),
      serviceAvailable:true, serviceContent:<>
        <WorldGuild guild={guild} locale={locale} t={translateBuildingText} report={speciesId=>guildCommand(GAME_API_PATH.researchReport,{speciesId})}
          reportRegion={mapId=>guildCommand(GAME_API_PATH.regionReport,{mapId})}
          configure={(preferences,showTitle)=>guildCommand(GAME_API_PATH.guildSettings,{preferences,showTitle})}
          disabled={locked}/>
        {guild.delivery && <WorldDelivery board={guild.delivery} disabled={locked} command={guildCommand}/>}
        {!citizen && <p>{translateBuildingText('npc.citizenshiprequired')}</p>}
        {reportFailed && <p role="alert">{translateBuildingText('guild.reportFailed')}</p>}
      </>,
    });
  }
  if (offersFirstLesson(gameSessionClient,currentFacilityIdentifier)) {
    currentServiceEntries.unshift({
      serviceIdentifier:FIRST_LESSON_SERVICE,
      serviceLabel:translateBuildingText('cards.firstLesson'),
      serviceAvailable:facilityInteractionAvailable,
      serviceContent:<FirstLesson client={gameSessionClient} disabled={actionsAreDisabled||!facilityInteractionAvailable}/>,
    });
  }
  const facilityServicePanels = {
    [FORMATION_SERVICE]: PartyFormationPanel, recruitment: GuildRecruitmentPanel,
    citizenship: CitizenshipPricePanel, trade: GuildTradePanel,
    cards: SkillCardPanel, workshop: WorkshopPanel,
  };
  if (currentBuildingDefinition.facilityKind !== RESIDENTIAL_FACILITY_KIND) {
    for (const [serviceIdentifier, serviceLabelKey] of CITY_FACILITY_SERVICES[currentBuildingDefinition.facilityKind]) {
      const CurrentServicePanel = facilityServicePanels[serviceIdentifier];
      const state = gameSessionClient.state;
      const needsCitizenship = serviceIdentifier === FORMATION_SERVICE
        && (!state || !hasLocalCitizenship(state.me.citizenshipSummary, state.map.id, state.serverTime));
      currentServiceEntries.push({
        serviceIdentifier, serviceLabel: translateBuildingText(serviceLabelKey),
        serviceAvailable: canOpenFacilityService(serviceIdentifier, facilityInteractionAvailable),
        serviceContent: needsCitizenship ? <p role="status">{translateBuildingText('npc.citizenshiprequired')}</p> : <CurrentServicePanel {...sharedFacilityProperties}/>,
      });
    }
  }
  const activeServiceIdentifier=selectedServiceIdentifier||currentServiceEntries[0]?.serviceIdentifier;
  if(!currentServiceEntries.length)return <p>{translateBuildingText('city.noServices')}</p>;
  return <div class={`building-facility-layout${currentServiceEntries.length===1?' has-single-service':''}`}>
    {currentServiceEntries.length>1&&<nav class="building-facility-navigation" aria-label={translateBuildingText('city.serviceNavigation')}>
      {currentServiceEntries.map(currentServiceEntry=><button key={currentServiceEntry.serviceIdentifier} class="secondary compact"
        aria-current={activeServiceIdentifier===currentServiceEntry.serviceIdentifier?'page':undefined}
        onClick={()=>{setVisitedServiceIdentifiers(currentVisitedServices=>Array.from(new Set([...currentVisitedServices,activeServiceIdentifier,currentServiceEntry.serviceIdentifier])));setSelectedServiceIdentifier(currentServiceEntry.serviceIdentifier);}}>
        {currentServiceEntry.serviceLabel}</button>)}
    </nav>}
    <div class="building-facility-content">
      {currentServiceEntries.map(currentServiceEntry=><section key={currentServiceEntry.serviceIdentifier} hidden={activeServiceIdentifier!==currentServiceEntry.serviceIdentifier}
        aria-label={currentServiceEntry.serviceLabel}>
        {/* 방문한 기능은 유지하여 처리 중 요청과 결과 확인 정보를 잃지 않는다. */}
        {(activeServiceIdentifier===currentServiceEntry.serviceIdentifier||visitedServiceIdentifiers.includes(currentServiceEntry.serviceIdentifier))&&
          (currentServiceEntry.serviceAvailable?currentServiceEntry.serviceContent:<p role="status">{translateBuildingText('city.serviceUnavailable')}</p>)}
      </section>)}
    </div>
  </div>;
}
