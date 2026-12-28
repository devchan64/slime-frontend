// WebP 압축으로 검은 바탕에 미세한 색차가 생긴다. 얼굴 안쪽의 어두운 선은 보존한다.
const BLACK_BACKGROUND_LIMIT = 18;
const COLOR_CHANNELS = 4;
const OPAQUE = 255;

export function clearBlackBackdrop({width, height, data}: ImageData) {
  const count = width * height;
  function isBackdrop(index: number) {
    const offset = index * COLOR_CHANNELS;
    return data[offset + 3] === OPAQUE &&
      Math.max(data[offset], data[offset + 1], data[offset + 2]) <= BLACK_BACKGROUND_LIMIT;
  }
  const corners = [0, width - 1, count - width, count - 1];
  if (!isBackdrop(0) || !isBackdrop(width - 1)) return false;

  const queue = new Uint32Array(count);
  let end = 0;
  function visit(index: number) {
    if (!isBackdrop(index)) return;
    data[index * COLOR_CHANNELS + 3] = 0;
    queue[end++] = index;
  }
  corners.forEach(visit);
  for (let i = 0; i < end; i++) {
    const index = queue[i];
    if (index % width > 0) visit(index - 1);
    if (index % width < width - 1) visit(index + 1);
    if (index >= width) visit(index - width);
    if (index < count - width) visit(index + width);
  }
  return true;
}

// 원본 img는 그대로 두고 검은 배경이 있는 경우에만 흰 바탕의 캔버스를 덧댄다.
export function displaySpeakerPortrait(image: HTMLImageElement) {
  const canvas = image.nextElementSibling;
  if (!(canvas instanceof HTMLCanvasElement)) return;
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  const context = canvas.getContext('2d');
  if (!context) return;
  context.drawImage(image, 0, 0);
  try {
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
    if (!clearBlackBackdrop(pixels)) return;
    context.putImageData(pixels, 0, 0);
    canvas.hidden = false;
  } catch (error) {
    // 별도 출처에서 픽셀 읽기가 제한되면 원본 이미지를 표시한다.
    if (!(error instanceof DOMException && error.name === 'SecurityError')) throw error;
  }
}
