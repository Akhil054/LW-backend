const DAY_MS = 86_400_000;

/** A UTC calendar date `days` from now, as YYYY-MM-DD. */
export const isoDateFromToday = (days: number): string =>
  new Date(Date.now() + days * DAY_MS).toISOString().slice(0, 10);

/** Exactly what the website's DemoRequestForm sends (toDemoRequestPayload). */
export const validDemoPayload = () => ({
  fullName: 'Ravi Kumar',
  workEmail: 'Ravi.Kumar@Example.com',
  countryCode: '+91',
  phoneNumber: '9876543210',
  companyName: 'Example Pvt Ltd',
  productSlug: 'mobility-management-platform',
  preferredDate: isoDateFromToday(7),
  businessRequirements: 'Fleet bookings across three hubs.',
  additionalComments: 'Mornings work best for us.',
  consent: true,
  website: '',
  sourcePage: '/request-a-demo',
});

/** Exactly what the website's ContactForm sends (toContactEnquiryPayload). */
export const validContactPayload = () => ({
  fullName: 'Amélie Dubois',
  email: 'amelie@example.fr',
  countryCode: '+33',
  phoneNumber: '612345678',
  companyName: 'Exemple SARL',
  enquiryType: 'TECHNOLOGY_SERVICES',
  subject: 'Mobile app for our field team',
  message: 'We need a mobile app for our field team.',
  consent: true,
  website: '',
  sourcePage: '/contact-us',
});

/** Minimal files with the real leading bytes of each format. */
export const SAMPLE_FILES = {
  pdf: Buffer.from('%PDF-1.4\n1 0 obj << /Type /Catalog >> endobj\n%%EOF\n', 'ascii'),
  doc: Buffer.concat([
    Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]),
    Buffer.alloc(64),
  ]),
  docx: Buffer.concat([
    Buffer.from([0x50, 0x4b, 0x03, 0x04]),
    Buffer.alloc(26),
    Buffer.from('word/document.xml', 'ascii'),
  ]),
  exe: Buffer.concat([Buffer.from('MZ', 'ascii'), Buffer.alloc(64)]),
};

export const resumeOf = (fileName: string, data: Buffer) => ({
  fileName,
  contentBase64: data.toString('base64'),
});

/** What the website's careers application form sends (a general application: no opening needed). */
export const validJobApplicationPayload = () => ({
  fullName: 'Ravi Kumar',
  email: 'ravi.kumar@example.com',
  countryCode: '+91',
  phoneNumber: '9876543210',
  jobSlug: 'general',
  resume: resumeOf('Ravi_Kumar_CV.pdf', SAMPLE_FILES.pdf),
  consent: true,
  website: '',
  sourcePage: '/careers',
});
