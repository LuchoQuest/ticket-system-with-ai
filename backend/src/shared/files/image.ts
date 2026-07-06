import { promises as fs } from 'fs';

const signatures: Record<string, (bytes: Buffer) => boolean> = {
  'image/jpeg': bytes => bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff,
  'image/png': bytes => bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  'image/gif': bytes => ['GIF87a', 'GIF89a'].includes(bytes.subarray(0, 6).toString('ascii')),
  'image/webp': bytes => bytes.subarray(0, 4).toString('ascii') === 'RIFF' && bytes.subarray(8, 12).toString('ascii') === 'WEBP',
  'image/bmp': bytes => bytes.subarray(0, 2).toString('ascii') === 'BM',
  'image/avif': bytes => bytes.subarray(4, 12).toString('ascii').includes('ftypavif')
};

export const validateImageFile = async (path: string, mimeType: string): Promise<void> => {
  const validator = signatures[mimeType];
  if (!validator) throw Object.assign(new Error('Tipo de imagen no permitido.'), { status: 400 });
  const handle = await fs.open(path, 'r');
  try {
    const bytes = Buffer.alloc(16);
    await handle.read(bytes, 0, bytes.length, 0);
    if (!validator(bytes)) {
      throw Object.assign(new Error('El contenido del archivo no corresponde a una imagen válida.'), { status: 400 });
    }
  } finally {
    await handle.close();
  }
};
