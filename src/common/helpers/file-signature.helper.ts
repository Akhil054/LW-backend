import type { ResumeExtension } from '../../constants/career.constants.js';
import type { CustomerLogoType } from '../../constants/customer.constants.js';

/** Magic bytes at the start of each accepted resume format. */
const PDF = Buffer.from('%PDF-', 'ascii');
const OLE2 = Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]);
const ZIP = Buffer.from([0x50, 0x4b, 0x03, 0x04]);
/** Every .docx (a ZIP package) contains entries under "word/". */
const DOCX_MARKER = Buffer.from('word/', 'ascii');

/**
 * Checks a file's real content against its extension, so a renamed file (for example an .exe
 * saved as .pdf) is rejected even when the name and the browser-reported type look right.
 */
export const matchesFileSignature = (data: Buffer, extension: ResumeExtension): boolean => {
  switch (extension) {
    case 'pdf':
      return data.subarray(0, PDF.length).equals(PDF);
    case 'doc':
      return data.subarray(0, OLE2.length).equals(OLE2);
    case 'docx':
      return data.subarray(0, ZIP.length).equals(ZIP) && data.includes(DOCX_MARKER);
  }
};

/** Magic bytes of each accepted logo format. WebP is a RIFF file with "WEBP" at byte 8. */
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const JPEG = Buffer.from([0xff, 0xd8, 0xff]);
const RIFF = Buffer.from('RIFF', 'ascii');
const WEBP = Buffer.from('WEBP', 'ascii');

const startsWith = (data: Buffer, signature: Buffer, offset = 0) =>
  data.subarray(offset, offset + signature.length).equals(signature);

/**
 * A logo's real image type, read from its content (never from a file name or a browser-reported
 * type), or undefined for anything else, including SVG.
 */
export const detectLogoType = (data: Buffer): CustomerLogoType | undefined => {
  if (startsWith(data, PNG)) return 'image/png';
  if (startsWith(data, JPEG)) return 'image/jpeg';
  if (startsWith(data, RIFF) && startsWith(data, WEBP, 8)) return 'image/webp';
  return undefined;
};
