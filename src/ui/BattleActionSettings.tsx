import {useEffect,useState} from 'preact/hooks';
import {useTranslation} from '../i18n';
import {initializeBattleActionSettings,readBattleActionSettings,saveBattleActionSettings,subscribeBattleActionSettings} from '../game/battle/actionSettings';
export function useBattleActionSettings(){
  const [currentActionSettings,setCurrentActionSettings]=useState(readBattleActionSettings);
  useEffect(()=>{const currentSettingsCleanup=subscribeBattleActionSettings(()=>setCurrentActionSettings(readBattleActionSettings()));initializeBattleActionSettings();setCurrentActionSettings(readBattleActionSettings());return currentSettingsCleanup;},[]);
  return currentActionSettings;
}
export function BattleActionSettings({compact = false}: {compact?: boolean}){
  const {t} = useTranslation();
  const settings = useBattleActionSettings();
  return <div class={compact ? 'battle-playback-setting' : undefined}>
    <label class="render-performance-setting">
      <input type="checkbox" checked={settings.enabled}
        onChange={event => saveBattleActionSettings(event.currentTarget.checked)}/>
      {t('app.battleActionPresentation')}
    </label>
    {!compact && <p>{t('app.battleActionStorage')}</p>}
    {settings.storageFailed && <p role="alert">{t('app.battleActionStorageError')}</p>}
  </div>;
}
