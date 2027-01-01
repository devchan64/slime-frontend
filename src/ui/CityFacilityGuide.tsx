import type {CityBuilding, Position, State} from '../client/types';
import {localizedMapName} from '../client/mapText';
import {useTranslation} from '../i18n';

import {offersFirstLesson} from './FirstLesson';
import {sameCell} from './fieldNavigation';
import {facilityApproachHelp, canOpenFacilityService, canUseFacilityServices, CITY_FACILITY_SERVICES, GUILD_FACILITY_KIND} from './cityFacilityServices';
import {FIELD_MODE} from '../client/travelContract';

export function guideActivities(state: State, building: CityBuilding) {
  if (offersFirstLesson({state}, building.facilityId)) return ['cards.firstLesson'] as const;
  if (building.facilityKind === GUILD_FACILITY_KIND && state.me.worldGuild) return ['guild.activity'] as const;
  return [];
}

export function CityFacilityGuide({currentGameState, onSelectFacilityEntrance}: {currentGameState: State; onSelectFacilityEntrance?: (currentEntrancePosition: Position) => void}) {
  const {t, locale} = useTranslation();
  const currentFieldMap = currentGameState.map;
  const facilityInteractionAvailable = canUseFacilityServices(currentGameState);
  return <section>
    <p>{t('city.guideHelp', {name: localizedMapName(currentFieldMap.name, currentFieldMap.nameTranslations, locale)})}</p>
    {Object.entries(CITY_FACILITY_SERVICES).map(([currentFacilityKind, currentServiceLabels]) => {
      const matchingCityBuildings = currentFieldMap.buildings?.filter(currentCityBuilding => currentCityBuilding.facilityKind === currentFacilityKind) ?? [];
      return <details class="field-details" key={currentFacilityKind}>
        <summary>{t(`city.${currentFacilityKind}`)}</summary>
        {currentServiceLabels.length > 0 && <ul>{currentServiceLabels.map(([currentServiceIdentifier, currentServiceLabel]) => <li key={currentServiceIdentifier}>{t(currentServiceLabel)}{matchingCityBuildings.length > 0 && currentGameState.me.mode === FIELD_MODE && !canOpenFacilityService(currentServiceIdentifier, facilityInteractionAvailable) && <> · {t('city.serviceUnavailable')}</>}</li>)}</ul>}
        {currentFacilityKind === GUILD_FACILITY_KIND && matchingCityBuildings.length > 0 && <p>{t('city.guildAccessHelp')}</p>}
        {matchingCityBuildings.length ? matchingCityBuildings.map(currentCityBuilding => {
          const help = facilityApproachHelp(currentGameState, currentCityBuilding);
          const arrived = sameCell(currentGameState.me.position, currentCityBuilding.entrance);
          const locationHint = currentGameState.me.mode !== FIELD_MODE ? 'field.finishPreparation'
            : arrived ? 'city.arrived' : help ? undefined : 'city.entranceHelp';
          return <div key={currentCityBuilding.id}>
            {guideActivities(currentGameState, currentCityBuilding).map(key => <p key={key}>{t(key)}</p>)}
            <p>{t('city.guideEntrance', {name: currentCityBuilding.name, ...currentCityBuilding.entrance})}</p>
            {locationHint && <p>{t(locationHint)}</p>}
            {help && <p>{t(help)}</p>}
            {onSelectFacilityEntrance && <button class="secondary compact" onClick={() => onSelectFacilityEntrance(currentCityBuilding.entrance)}>{t('city.showFacilityEntrance', {name: currentCityBuilding.name})}</button>}
            {!!currentCityBuilding.npcs?.length && <p>{t('city.staff', {names: currentCityBuilding.npcs.map(currentFacilityNpc => currentFacilityNpc.name).join(', ')})}</p>}
          </div>;
        }) : <p>{t('city.guideAbsent')}</p>}
      </details>;
    })}
  </section>;
}
