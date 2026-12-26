import {validateChannelListing} from '../src/client/channel-contract.mjs';
export {normalizeChannelAddressInput, validateChannelIdentifierInput} from '../src/client/channel-contract.mjs';

export function formatChannelListingOutput(currentListingResponse,currentMapIdentifier) {
  const renderedChannelLines=[];
  for (const currentChannelEntry of validateChannelListing(currentListingResponse)) {
    if(currentChannelEntry.mapDefinitionId!==currentMapIdentifier)continue;
    const renderedPopulationText=currentChannelEntry.capacity !== undefined ? `예약 좌석 ${currentChannelEntry.reservedSeats}/${currentChannelEntry.capacity} · 접속 ${currentChannelEntry.onlineUsers}명` : '인원 정보 미제공';
    renderedChannelLines.push(`${currentChannelEntry.address} [${currentChannelEntry.id}] | ${currentChannelEntry.status} | ${renderedPopulationText}`);
  }
  return renderedChannelLines.join('\n') || '현재 맵의 채널이 없습니다.';
}
