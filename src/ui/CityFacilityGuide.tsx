import type {Position, State} from '../client/types';
import {localizedMapName} from '../client/mapText';
import {useTranslation} from '../i18n';

import {CITY_FACILITY_SERVICES} from './cityFacilityServices';

export function CityFacilityGuide({currentFieldMap, onSelectFacilityEntrance}: {currentFieldMap: State['map']; onSelectFacilityEntrance?: (currentEntrancePosition: Position) => void}) {
  const {t, locale} = useTranslation();
  return <section>
    <p>{t('city.guideHelp', {name: localizedMapName(currentFieldMap.name, currentFieldMap.nameTranslations, locale)})}</p>
    {Object.entries(CITY_FACILITY_SERVICES).map(([currentFacilityKind, currentServiceLabels]) => {
      const matchingCityBuildings = currentFieldMap.buildings?.filter(currentCityBuilding => currentCityBuilding.facilityKind === currentFacilityKind) ?? [];
      return <details class="field-details" key={currentFacilityKind}>
        <summary>{t(`city.${currentFacilityKind}`)}</summary>
        {currentServiceLabels.length > 0 && <ul>{currentServiceLabels.map(([currentServiceIdentifier, currentServiceLabel]) => <li key={currentServiceIdentifier}>{t(currentServiceLabel)}</li>)}</ul>}
        {matchingCityBuildings.length ? matchingCityBuildings.map(currentCityBuilding => <div key={currentCityBuilding.id}>
          <p>{t('city.guideEntrance', {name: currentCityBuilding.name, ...currentCityBuilding.entrance})}</p>
          {onSelectFacilityEntrance && <button class="secondary compact" onClick={() => onSelectFacilityEntrance(currentCityBuilding.entrance)}>{t('city.showFacilityEntrance', {name: currentCityBuilding.name})}</button>}
          {!!currentCityBuilding.npcs?.length && <p>{t('city.staff', {names: currentCityBuilding.npcs.map(currentFacilityNpc => currentFacilityNpc.name).join(', ')})}</p>}
          {!currentServiceLabels.length && !currentCityBuilding.npcs?.length && <p>{t('city.noServices')}</p>}
        </div>) : <p>{t('city.guideAbsent')}</p>}
      </details>;
    })}
  </section>;
}
