import {useTranslation} from '../i18n';

type OpeningImageProps = {
  source: string;
  description: string;
  ready: boolean;
  previous: {current: string};
  onLoad: () => void;
  onError: () => void;
};

// 서버 요청별로 화면이 다시 만들어져도 마지막으로 로드된 컷은 부모가 보관한다.
export function OpeningImage({source, description, ready, previous, onLoad, onError}: OpeningImageProps) {
  const {t} = useTranslation();
  return <div class="opening-image" aria-busy={!ready}>
    {!ready && (previous.current
      ? <img src={previous.current} alt="" />
      : <span role="status">{t('app.loading')}</span>)}
    <img key={source} src={source} alt={description} hidden={!ready}
      onLoad={() => {
        previous.current = source;
        onLoad();
      }} onError={onError}/>
  </div>;
}
