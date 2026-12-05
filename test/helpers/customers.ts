/** What the admin panel's customer form sends. */
export const validCustomerPayload = (overrides: Record<string, unknown> = {}) => ({
  name: 'Acme Logistics',
  industry: 'Logistics',
  productSlug: 'mobility-management-platform',
  outcome: 'Dispatch and tracking on one screen.',
  summary: 'Acme moved dispatch from phone calls and spreadsheets to one shared platform.',
  challenge: ['Dispatch ran on phone calls and spreadsheets.'],
  delivered: ['A dispatch board for every hub', 'Live vehicle tracking'],
  results: [{ title: 'One view', description: 'Everyone sees the same board.', icon: 'eye' }],
  ...overrides,
});

/** Tiny files with real (or deliberately wrong) magic bytes, for the logo upload. */
export const LOGO_FILES = {
  png: Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    Buffer.from('png'),
  ]),
  jpeg: Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.from('jpeg')]),
  webp: Buffer.concat([Buffer.from('RIFF'), Buffer.from([0, 0, 0, 0]), Buffer.from('WEBPVP8 ')]),
  svg: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'),
  gif: Buffer.from('GIF89a'),
};

export const logoBody = (data: Buffer) => ({ contentBase64: data.toString('base64') });
