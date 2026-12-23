/** Mesmo limite das regras do Firestore. */
const MAX_CHARS = 80_000;

/** Redesenhar também remove local e outros metadados da foto. */
async function redraw(
  file: File,
  fit: (width: number, height: number) => { crop: [number, number]; out: [number, number] },
): Promise<string> {
  const image = await createImageBitmap(file);
  const {
    crop: [cropWidth, cropHeight],
    out: [width, height],
  } = fit(image.width, image.height);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas indisponível');
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, width, height);
  context.drawImage(
    image,
    (image.width - cropWidth) / 2,
    (image.height - cropHeight) / 2,
    cropWidth,
    cropHeight,
    0,
    0,
    width,
    height,
  );
  image.close();
  for (const quality of [0.85, 0.7, 0.5, 0.3, 0.15]) {
    const dataUrl = canvas.toDataURL('image/jpeg', quality);
    if (dataUrl.length <= MAX_CHARS) return dataUrl;
  }
  throw new Error('Imagem grande demais');
}

const AVATAR = 256;
/** Quadrado, recortado no centro. */
export const toAvatar = (file: File) =>
  redraw(file, (width, height) => {
    const side = Math.min(width, height);
    return { crop: [side, side], out: [AVATAR, AVATAR] };
  });

const LONGEST = 640;
/** Foto inteira, com o lado maior reduzido. */
export const resizePhoto = (file: File) =>
  redraw(file, (width, height) => {
    const scale = Math.min(1, LONGEST / Math.max(width, height));
    const size = (value: number) => Math.max(1, Math.round(value * scale));
    return { crop: [width, height], out: [size(width), size(height)] };
  });
