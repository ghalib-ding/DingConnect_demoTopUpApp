const API_ROOT = typeof window !== 'undefined' ? window.location.origin : '';

const buildUrl = (path, query) => {
  const base = API_ROOT || 'http://localhost:5173';
  const safePath = path || '/';
  // Allow absolute URLs to pass through.
  const url = safePath.startsWith('http') ? new URL(safePath) : new URL(safePath, base);
  if (query) {
    Object.entries(query).forEach(([key, value]) => {
      if (value === undefined || value === null) return;
      if (Array.isArray(value)) {
        if (value.length > 0) {
          url.searchParams.set(key, value.join(','));
        }
      } else if (value !== '') {
        url.searchParams.set(key, String(value));
      }
    });
  }
  return url.toString();
};

const fetchJson = async (url, init) => {
  const response = await fetch(url, init);
  if (!response.ok) {
    const message = await response.text();
    throw new Error(message || `Request failed (${response.status})`);
  }
  return await response.json();
};

const postJson = async (path, body) => {
  return fetchJson(buildUrl(path), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
};

export const api = {
  login: () => postJson('/api/login', {}),
  lookup: (payload) =>
    postJson('/api/lookup', {
      accountNumber: payload.accountNumber,
      languageCode: payload.languageCode,
    }),
  lookupSelect: (payload) => postJson('/api/lookup/select', payload),
  validateTransfer: (request) =>
    postJson('/api/topup/validate', {
      accountNumber: request.accountNumber,
      skuCode: request.skuCode,
      sendValue: request.sendValue,
      sendCurrencyIso: request.sendCurrencyIso,
    }),
  confirmTransfer: (request) =>
    postJson('/api/topup/confirm', {
      accountNumber: request.accountNumber,
      skuCode: request.skuCode,
      sendValue: request.sendValue,
    }),
};
const FALLBACK_COUNTRIES = [
  { CountryIso: 'BD', CountryName: 'Bangladesh', InternationalDialingInformation: [{ Prefix: '880', MinimumLength: 9, MaximumLength: 13 }], RegionCodes: ['BD'] },
  { CountryIso: 'IN', CountryName: 'India', InternationalDialingInformation: [{ Prefix: '91', MinimumLength: 10, MaximumLength: 15 }], RegionCodes: ['IN'] },
  { CountryIso: 'PK', CountryName: 'Pakistan', InternationalDialingInformation: [{ Prefix: '92', MinimumLength: 10, MaximumLength: 14 }], RegionCodes: ['PK'] },
  { CountryIso: 'AF', CountryName: 'Afghanistan', InternationalDialingInformation: [{ Prefix: '93', MinimumLength: 11, MaximumLength: 11 }], RegionCodes: ['AF'] },
  { CountryIso: 'US', CountryName: 'United States', InternationalDialingInformation: [{ Prefix: '1', MinimumLength: 10, MaximumLength: 11 }], RegionCodes: ['US'] },
  { CountryIso: 'CU', CountryName: 'Cuba', InternationalDialingInformation: [{ Prefix: '53', MinimumLength: 8, MaximumLength: 12 }], RegionCodes: ['CU'] },
  { CountryIso: 'IE', CountryName: 'Ireland', InternationalDialingInformation: [{ Prefix: '353', MinimumLength: 10, MaximumLength: 13 }], RegionCodes: ['IE'] },
  { CountryIso: 'BR', CountryName: 'Brazil', InternationalDialingInformation: [{ Prefix: '55', MinimumLength: 10, MaximumLength: 13 }], RegionCodes: ['BR'] },
];
