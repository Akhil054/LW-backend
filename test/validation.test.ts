import { getPreferredDateWindow } from '../src/modules/demo-requests/demo-requests.validator.js';
import { isRealIsoDate } from '../src/common/helpers/date.helper.js';
import { getPhoneError, normalizePhone } from '../src/common/validators/shared-fields.validator.js';
import {
  decoyReceipt,
  hashIp,
  isHoneypotTriggered,
} from '../src/common/helpers/request-meta.helper.js';

describe('preferred date window', () => {
  it('allows one day of slack either side in UTC', () => {
    expect(getPreferredDateWindow(new Date('2026-12-02T23:30:00Z'))).toEqual({
      min: '2026-12-01',
      max: '2027-12-03',
    });
  });

  it('only accepts real calendar dates', () => {
    expect(isRealIsoDate('2028-02-29')).toBe(true);
    expect(isRealIsoDate('2027-02-29')).toBe(false);
    expect(isRealIsoDate('2027-13-01')).toBe(false);
    expect(isRealIsoDate('2027-1-01')).toBe(false);
  });
});

describe('phone rules', () => {
  it('strips the same separators as the website', () => {
    expect(normalizePhone(' (987) 654-32.10 ')).toBe('9876543210');
  });

  it('matches the website messages', () => {
    expect(getPhoneError('+91', '9876543210')).toBeUndefined();
    expect(getPhoneError('+33', '612345678')).toBeUndefined();
    expect(getPhoneError('+91', undefined)).toBe('Enter your phone number.');
    expect(getPhoneError('+91', 12345)).toBe('Enter your phone number.');
  });
});

describe('request meta helpers', () => {
  it('hashes IPs only when a salt is configured', () => {
    expect(hashIp('203.0.113.7', undefined)).toBeNull();
    const hash = hashIp('203.0.113.7', 'salt-salt-salt-salt');
    expect(hash).toMatch(/^[a-f0-9]{64}$/);
    expect(hash).not.toContain('203.0.113.7');
    expect(hashIp('203.0.113.7', 'another-salt-value')).not.toBe(hash);
  });

  it('only treats a non-empty string as a filled honeypot', () => {
    expect(isHoneypotTriggered({ website: 'x' })).toBe(true);
    expect(isHoneypotTriggered({ website: '  ' })).toBe(false);
    expect(isHoneypotTriggered({ website: 1 })).toBe(false);
    expect(isHoneypotTriggered(null)).toBe(false);
  });

  it('builds a plausible decoy receipt', () => {
    expect(decoyReceipt('LW-DR-')).toEqual({
      id: expect.stringMatching(/^\d+$/),
      referenceNo: expect.stringMatching(/^LW-DR-\d{4}$/),
      createdAt: expect.any(String),
    });
  });
});
