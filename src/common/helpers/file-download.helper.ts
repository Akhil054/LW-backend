/** Content-Disposition with a safe ASCII fallback name plus the exact UTF-8 name. */
export const contentDisposition = (type: 'attachment' | 'inline', fileName: string): string =>
  `${type}; filename="${fileName.replace(/[^\x20-\x7e]|"/g, '_')}"; filename*=UTF-8''${encodeURIComponent(fileName)}`;
