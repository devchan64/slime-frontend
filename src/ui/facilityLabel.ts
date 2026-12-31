// 표시용 문구만 정리한다. 시설 선택과 서비스 판정에는 원본 식별자를 사용한다.
export function facilityLabel(category: string, name?: string) {
  const title = category.trim();
  const detail = name?.trim();
  if (!detail || title === detail || title.endsWith(' ' + detail)) {
    return {title, destination: title};
  }
  return {title, detail, destination: detail};
}
