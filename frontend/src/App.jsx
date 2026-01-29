import { useEffect, useMemo, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { api } from './api.js';
import teamAvatar from '../media/dp.png';

const phonePattern = /^\+\d{7,15}$/;

const ALLOWED_ISOS = ['BD', 'IN', 'PK', 'AF', 'US', 'CU', 'IE', 'BR'];

const FALLBACK_COUNTRIES = [
  {
    CountryIso: 'BD',
    CountryName: 'Bangladesh',
    InternationalDialingInformation: [{ Prefix: '880', MinimumLength: 9, MaximumLength: 13 }],
  },
  {
    CountryIso: 'IN',
    CountryName: 'India',
    InternationalDialingInformation: [{ Prefix: '91', MinimumLength: 10, MaximumLength: 15 }],
  },
  {
    CountryIso: 'PK',
    CountryName: 'Pakistan',
    InternationalDialingInformation: [{ Prefix: '92', MinimumLength: 10, MaximumLength: 14 }],
  },
  {
    CountryIso: 'AF',
    CountryName: 'Afghanistan',
    InternationalDialingInformation: [{ Prefix: '93', MinimumLength: 11, MaximumLength: 11 }],
  },
  {
    CountryIso: 'US',
    CountryName: 'United States',
    InternationalDialingInformation: [{ Prefix: '1', MinimumLength: 10, MaximumLength: 11 }],
  },
  {
    CountryIso: 'CU',
    CountryName: 'Cuba',
    InternationalDialingInformation: [{ Prefix: '53', MinimumLength: 8, MaximumLength: 12 }],
  },
  {
    CountryIso: 'IE',
    CountryName: 'Ireland',
    InternationalDialingInformation: [{ Prefix: '353', MinimumLength: 10, MaximumLength: 13 }],
  },
  {
    CountryIso: 'BR',
    CountryName: 'Brazil',
    InternationalDialingInformation: [{ Prefix: '55', MinimumLength: 10, MaximumLength: 13 }],
  },
];

const formatValidity = (period) => {
  if (!period) return 'Validity not specified';
  if (!period.startsWith('P')) return period;
  const daysMatch = /P(\d+)D/.exec(period);
  const monthsMatch = /P(\d+)M/.exec(period);
  if (daysMatch) return `${daysMatch[1]} days`;
  if (monthsMatch) return `${monthsMatch[1]} months`;
  return period;
};

const buildMatchKey = (match) => `${match.ProviderCode}|${match.RegionCode ?? ''}`;

const ProductCard = ({ product, description, onSelect }) => {
  const benefits = product.Benefits ?? [];
  const maxSend = Number(product.Maximum?.SendValue);
  const sendCurrency = product.Maximum?.SendCurrencyIso || '';
  const maxReceive = Number(product.Maximum?.ReceiveValue);
  const receiveCurrency = product.Maximum?.ReceiveCurrencyIso || '';
  const displayText = description || product.DefaultDisplayText || product.AdditionalInformation;
  return (
    <div className="group ding-card p-5 space-y-3 border border-slate-200 bg-white shadow-[0_18px_40px_-30px_rgba(15,23,42,0.5)]">
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-ding-blue">
            <span className="h-2 w-2 rounded-full bg-ding-blue/70" />
            {product.ProviderCode}
          </div>
          <div>
            <p className="text-lg font-semibold text-slate-900">{product.SkuCode}</p>
          </div>
        </div>
        <div className="text-right space-y-3">
          <div>
            <p className="text-xs text-slate-500">Send</p>
            <p className="text-lg font-semibold text-slate-900">
              {Number.isFinite(maxSend) ? maxSend.toFixed(2) : '--'} {sendCurrency}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Receive</p>
            <p className="text-sm font-semibold text-slate-900">
              {Number.isFinite(maxReceive) ? maxReceive.toFixed(2) : '--'} {receiveCurrency}
            </p>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {benefits.map((b) => (
          <span key={b} className="text-xs px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 font-semibold">
            {b}
          </span>
        ))}
        {benefits.length === 0 ? <span className="text-xs text-slate-500">Benefits unknown</span> : null}
      </div>

      <div className="text-sm text-slate-600 space-y-1">
        <p>{displayText || 'No localized description available.'}</p>
        <p className="text-xs text-slate-500">Validity: {formatValidity(product.ValidityPeriodIso)}</p>
        {product.ProcessingMode ? <p className="text-xs text-slate-500">Mode: {product.ProcessingMode}</p> : null}
      </div>

      <button
        onClick={() => onSelect(product)}
        className="w-full rounded-xl bg-slate-900 text-white px-4 py-2.5 text-sm font-semibold shadow hover:-translate-y-0.5 hover:shadow-lg transition"
      >
        Select
      </button>
    </div>
  );
};

const CheckoutPanel = ({
  product,
  description,
  sendValue,
  onChangeSendValue,
  onConfirm,
  isConfirming,
  confirmationResponse,
}) => {
  if (!product) return null;

  const receiveValue = product.Maximum?.ReceiveValue;
  const receiveCurrency = product.Maximum?.ReceiveCurrencyIso || '';
  const sendFixedValue = product.Maximum?.SendValue;
  const sendCurrency = product.Maximum?.SendCurrencyIso || '';

  return (
    <div className="ding-card p-5 space-y-4">
      <div className="grid md:grid-cols-2 gap-4 items-start">
      <div className="flex flex-col gap-2">
        <label className="ding-label">Send amount</label>
        <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-lg font-semibold text-slate-900 h-[52px] flex items-center">
          {typeof sendFixedValue === 'number'
            ? sendFixedValue.toFixed(2)
            : '--'}{' '}
          {sendCurrency}
        </div>
        <p className="text-xs text-slate-500 mt-1">
          Currency: {sendCurrency} | Validity: {formatValidity(product.ValidityPeriodIso)}
        </p>
      </div>

      <div className="flex flex-col gap-2">
        <label className="ding-label">Receiver gets</label>
        <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-lg font-semibold text-slate-900 h-[52px] flex items-center">
          {typeof receiveValue === 'number'
            ? receiveValue.toFixed(2)
            : '--'}{' '}
          {receiveCurrency}
        </div>
        <p className="text-xs text-slate-500">
          Local currency amount shown per product.
        </p>
      </div>
    </div>


      <div className="flex justify-end">
        <button
          onClick={onConfirm}
          className="rounded-xl bg-ding-ink text-white px-4 py-2.5 text-sm font-semibold hover:-translate-y-0.5 hover:shadow transition w-full"
          disabled={isConfirming}
        >
          {isConfirming ? 'Processing...' : 'Confirm Top Up'}
        </button>
      </div>

      {confirmationResponse ? (
        <div className="border border-ding-green/30 bg-ding-green/5 rounded-xl p-3 text-sm text-slate-700">
          <p className="font-semibold text-ding-green">Confirmation</p>
          <p>Status: {confirmationResponse.Status}</p>
          {confirmationResponse.TransactionId ? <p>Transaction: {confirmationResponse.TransactionId}</p> : null}
          {confirmationResponse.Message ? <p>Message: {confirmationResponse.Message}</p> : null}
        </div>
      ) : null}
    </div>
  );
};

function App() {
  const [countries, setCountries] = useState(FALLBACK_COUNTRIES);
  const [selectedCountryIso, setSelectedCountryIso] = useState('BD');
  const [phoneLocal, setPhoneLocal] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [lookupResult, setLookupResult] = useState(null);
  const [matches, setMatches] = useState([]);
  const [selectedMatchKey, setSelectedMatchKey] = useState('');
  const [userMessage, setUserMessage] = useState(null);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [sendValue, setSendValue] = useState('');
  const [confirmationResponse, setConfirmationResponse] = useState(null);
  const [step, setStep] = useState('lookup'); // lookup | products | checkout
  const [view, setView] = useState('home'); // home | signup | login | dashboard
  const [authMessage, setAuthMessage] = useState(null);
  const [signupName, setSignupName] = useState('');
  const [signupEmail, setSignupEmail] = useState('');
  const [signupPassword, setSignupPassword] = useState('');
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Static country list; no remote fetch to avoid failures.
  useEffect(() => {
    setCountries(FALLBACK_COUNTRIES);
    setSelectedCountryIso('BD');
  }, []);

  const resolveRoute = () => {
    const path = window.location.pathname.toLowerCase();
    if (path === '/signup') return 'signup';
    if (path === '/login') return 'login';
    return 'home';
  };

  const navigate = (next) => {
    if (next === 'signup') {
      window.history.pushState({}, '', '/signup');
    } else if (next === 'login') {
      window.history.pushState({}, '', '/login');
    } else {
      window.history.pushState({}, '', '/');
    }
    setView(next);
  };

  useEffect(() => {
    const isAuthed = localStorage.getItem('tp_authed') === 'true';
    const nextView = isAuthed ? 'dashboard' : resolveRoute();
    setView(nextView);
    const onRouteChange = () => {
      const authed = localStorage.getItem('tp_authed') === 'true';
      setView(authed ? 'dashboard' : resolveRoute());
    };
    window.addEventListener('popstate', onRouteChange);
    return () => window.removeEventListener('popstate', onRouteChange);
  }, []);

  const selectedCountry = useMemo(
    () => countries.find((c) => c.CountryIso === selectedCountryIso) ?? countries[0],
    [countries, selectedCountryIso],
  );

  const selectedDial = useMemo(() => {
    const info = selectedCountry?.InternationalDialingInformation ?? [];
    return info.find((d) => d?.Prefix) ?? null;
  }, [selectedCountry]);

  useEffect(() => {
    const localDigits = phoneLocal.replace(/\D/g, '');
    const prefix = selectedDial?.Prefix ?? '';
    setAccountNumber(prefix ? `+${prefix}${localDigits}` : `+${localDigits}`);
  }, [phoneLocal, selectedDial]);

  const lookupMutation = useMutation({
    mutationFn: api.lookup,
    onSuccess: (data) => {
      setLookupResult(null);
      setMatches([]);
      setSelectedMatchKey('');
      setSelectedProduct(null);
      setConfirmationResponse(null);

      if (data.Status === 'NO_MATCH') {
        setUserMessage('Operator not detected for this number.');
        setStep('lookup');
        return;
      }

      if (data.Status === 'MULTIPLE_MATCH') {
        const nextMatches = data.Lookup ?? [];
        setMatches(nextMatches);
        setSelectedMatchKey(nextMatches.length > 0 ? buildMatchKey(nextMatches[0]) : '');
        setUserMessage('Multiple operators match this number. Please select one.');
        setStep('lookup');
        return;
      }

      setLookupResult(data);
      setSelectedMatchKey('');
      setUserMessage(null);
      setStep('products');
    },
    onError: () => setUserMessage('Temporary service issue. Please try again.'),
  });

  const selectMutation = useMutation({
    mutationFn: api.lookupSelect,
    onSuccess: (data) => {
      setLookupResult(data);
      setSelectedProduct(null);
      setConfirmationResponse(null);
      setUserMessage(null);
      setMatches([]);
      setSelectedMatchKey('');
      setStep('products');
    },
    onError: () => setUserMessage('Temporary service issue. Please try again.'),
  });

  const confirmMutation = useMutation({
    mutationFn: api.confirmTransfer,
    onSuccess: (data) => {
      setConfirmationResponse(data);
      setUserMessage('Top up completed.');
    },
    onError: () => setUserMessage('Top up failed. Please try again.'),
  });

  const descriptionMap = useMemo(() => {
    const map = {};
    (lookupResult?.Descriptions ?? []).forEach((d) => {
      const key = d.SkuCode || d.LocalizationKey;
      if (!key || map[key]) {
        return;
      }
      map[key] = d.DisplayText || d.DescriptionMarkdown || d.ReadMoreMarkdown || '';
    });
    return map;
  }, [lookupResult]);

  const handleLookup = () => {
    const normalizedLocal = phoneLocal.replace(/\D/g, '');
    const prefixDigits = selectedDial?.Prefix ?? '';
    const minLen = selectedDial?.MinimumLength ?? 7;
    const maxLen = selectedDial?.MaximumLength ?? 15;
    const totalLength = prefixDigits.length + normalizedLocal.length;
    const fullNumber = prefixDigits ? `+${prefixDigits}${normalizedLocal}` : `+${normalizedLocal}`;
    setAccountNumber(fullNumber);

    if (normalizedLocal.length === 0) {
      setUserMessage('Enter a phone number.');
      return;
    }

    if (totalLength < minLen || totalLength > maxLen) {
      setUserMessage(`Number length must be between ${minLen} and ${maxLen} digits for this country.`);
      return;
    }

    if (!phonePattern.test(fullNumber)) {
      setUserMessage('Invalid phone number. Use international format with + and digits.');
      return;
    }

    setUserMessage(null);
    lookupMutation.mutate({ accountNumber: fullNumber, languageCode: 'en' });
  };

  const handleSelectMatch = (match) => {
    selectMutation.mutate({
      accountNumber,
      providerCode: match.ProviderCode,
      countryIso: match.CountryIso,
      regionCode: match.RegionCode ?? undefined,
      languageCode: 'en',
    });
  };

  const handleSubmitMatchSelection = () => {
    const match = matches.find((m) => buildMatchKey(m) === selectedMatchKey);
    if (!match) {
      setUserMessage('Select an operator to continue.');
      return;
    }
    setUserMessage(null);
    handleSelectMatch(match);
  };

  const handleProductSelect = (product) => {
    setSelectedProduct(product);
    const maxValue = product.Maximum?.SendValue ?? 0;
    setSendValue(maxValue ? maxValue.toString() : '');
    setConfirmationResponse(null);
    setUserMessage('Fill the amount and confirm the top up.');
    setStep('checkout');
  };

  const handleConfirm = () => {
    if (!selectedProduct) return;
    const fallbackValue = selectedProduct.Maximum?.SendValue ?? 0;
    const numericValue = Number(sendValue || fallbackValue);
    if (!numericValue || numericValue <= 0) {
      setUserMessage('Enter a send amount greater than zero.');
      return;
    }
    if (!sendValue && fallbackValue) {
      setSendValue(fallbackValue.toString());
    }
    confirmMutation.mutate({
      accountNumber,
      skuCode: selectedProduct.SkuCode,
      sendValue: numericValue,
    });
  };

  const isLookupLoading = lookupMutation.isPending || selectMutation.isPending;

  const products = lookupResult?.Products ?? [];
  const detected = lookupResult?.Detected;
  const provider = lookupResult?.Provider;

  const handleSignup = (event) => {
    event.preventDefault();
    if (!signupName || !signupEmail || !signupPassword) {
      setAuthMessage('Please complete all signup fields.');
      return;
    }
    localStorage.setItem('tp_signup', JSON.stringify({
      name: signupName,
      email: signupEmail,
      password: signupPassword,
    }));
    setAuthMessage('Signup complete. Please log in.');
    setSignupName('');
    setSignupEmail('');
    setSignupPassword('');
    navigate('login');
  };

  const handleLogin = async (event) => {
    event.preventDefault();
    const saved = localStorage.getItem('tp_signup');
    if (!saved) {
      setAuthMessage('Please sign up before logging in.');
      navigate('signup');
      return;
    }
    const record = JSON.parse(saved);
    if (record.email === loginEmail && record.password === loginPassword) {
      try {
        await api.login();
      } catch (error) {
        setAuthMessage('Login service is unavailable. Please try again.');
        return;
      }
      localStorage.setItem('tp_authed', 'true');
      setAuthMessage(null);
      setLoginEmail('');
      setLoginPassword('');
      setView('dashboard');
      return;
    }
    setAuthMessage('Invalid login credentials.');
  };

  const handleLogout = () => {
    localStorage.removeItem('tp_authed');
    navigate('home');
  };

  if (view !== 'dashboard') {
    return (
      <div className="min-h-screen bg-slate-50">
        <div className={`max-w-5xl mx-auto px-4 ${view === 'home' ? 'py-10 space-y-8' : 'py-10 min-h-screen flex items-center justify-center'}`}>
          {view === 'home' ? (
            <div className="space-y-8">
              <header className="rounded-3xl bg-ding-gradient text-white p-10 shadow-card space-y-4">
                <p className="uppercase text-xs tracking-[0.2em] font-semibold text-white/70">DingConnect</p>
                <div className="grid md:grid-cols-[1.3fr_0.7fr] gap-8 items-center">
                  <div className="space-y-4">
                    <h1 className="text-3xl md:text-5xl font-bold">Global TopUp. One network. Every operator.</h1>
                    <p className="text-white/85 max-w-2xl">
                      Power worldwide mobile top-ups with instant operator detection, guaranteed pricing, and secure
                      execution across 200+ markets.
                    </p>
                    <div className="flex flex-wrap gap-3 pt-2">
                      <button
                        className="rounded-full bg-white text-slate-900 px-5 py-2 text-sm font-semibold shadow"
                        onClick={() => { setAuthMessage(null); navigate('signup'); }}
                      >
                        Get started
                      </button>
                      <button
                        className="rounded-full border border-white/60 text-white px-5 py-2 text-sm font-semibold"
                        onClick={() => { setAuthMessage(null); navigate('login'); }}
                      >
                        Log in
                      </button>
                    </div>
                  </div>
                  <div className="bg-white/10 rounded-2xl p-6 border border-white/20">
                    <div className="text-xs uppercase tracking-[0.2em] text-white/70 font-semibold">Live coverage</div>
                    <div className="mt-4 space-y-3">
                      <div className="flex items-center justify-between text-sm text-white/90">
                        <span>Operators connected</span>
                        <span className="font-semibold">650+</span>
                      </div>
                      <div className="flex items-center justify-between text-sm text-white/90">
                        <span>Markets served</span>
                        <span className="font-semibold">200+</span>
                      </div>
                      <div className="flex items-center justify-between text-sm text-white/90">
                        <span>Avg. confirmation time</span>
                        <span className="font-semibold">&lt; 4 sec</span>
                      </div>
                    </div>
                    <div className="mt-6 rounded-xl bg-white/10 p-4 text-sm text-white/80">
                      Always-on routing with automatic failover and real-time pricing validation.
                    </div>
                  </div>
                </div>
              </header>

              <section className="grid md:grid-cols-3 gap-4">
                {[
                  { title: 'Global Reach', body: 'Connect to prepaid operators across Asia, Africa, Europe, and the Americas.' },
                  { title: 'Verified Pricing', body: 'Use fixed SKU denominators with transparent send/receive amounts.' },
                  { title: 'Secure Execution', body: 'OAuth-secured confirmation with full audit trail and distributor refs.' },
                ].map((item) => (
                  <div key={item.title} className="ding-card p-6 border border-slate-200 bg-white">
                    <p className="text-sm font-semibold text-slate-900">{item.title}</p>
                    <p className="text-sm text-slate-500 mt-2">{item.body}</p>
                  </div>
                ))}
              </section>

              <section className="ding-card p-8 border border-slate-200 bg-white space-y-6">
                <div className="flex items-center justify-between">
                  <h2 className="text-2xl font-semibold text-slate-900">How it works</h2>
                  <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">3 steps</span>
                </div>
                <div className="grid md:grid-cols-3 gap-6">
                  {[
                    { step: '01', title: 'Lookup', body: 'Detect the operator and country from a mobile number.' },
                    { step: '02', title: 'Select', body: 'Choose a SKU with fixed USD send value and local receive amount.' },
                    { step: '03', title: 'Confirm', body: 'Execute the top-up with a unique distributor reference.' },
                  ].map((item) => (
                    <div key={item.step} className="space-y-2">
                      <div className="text-xs font-semibold text-slate-400">{item.step}</div>
                      <div className="text-lg font-semibold text-slate-900">{item.title}</div>
                      <div className="text-sm text-slate-500">{item.body}</div>
                    </div>
                  ))}
                </div>
                <div className="rounded-2xl bg-slate-50 border border-slate-200 p-6">
                  <div className="grid md:grid-cols-3 gap-4 items-center">
                    {[
                      { title: 'Lookup', desc: 'Operator match' },
                      { title: 'Select', desc: 'SKU denomination' },
                      { title: 'Confirm', desc: 'Instant execution' },
                    ].map((item) => (
                      <div key={item.title} className="group relative rounded-2xl border border-slate-200 bg-white p-5 shadow-sm hover:shadow-lg transition">
                        <div className="absolute -right-3 -top-3 h-14 w-14 rounded-full bg-ding-blue/10 blur-2xl opacity-0 group-hover:opacity-100 transition" />
                        <div className="flex items-center justify-between">
                          <span className="text-xs uppercase tracking-[0.2em] text-slate-400">{item.title}</span>
                          <span className="h-3 w-3 rounded-full bg-emerald-400 shadow ring-4 ring-emerald-100" />
                        </div>
                        <p className="mt-3 text-lg font-semibold text-slate-900">{item.desc}</p>
                        <div className="mt-4 h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                          <div className="h-full w-1/2 bg-gradient-to-r from-ding-blue to-slate-900 transition-all duration-300 group-hover:w-full" />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </section>

              <section className="grid md:grid-cols-[1.1fr_0.9fr] gap-6">
                <div className="ding-card p-8 border border-slate-200 bg-white space-y-4">
                  <h2 className="text-2xl font-semibold text-slate-900">About DingConnect</h2>
                  <p className="text-sm text-slate-500">
                    DingConnect powers reliable global top-ups with a focus on compliance, operator integrity, and
                    transparent denominations. Our platform bridges distributors and mobile operators through a secure,
                    low-latency network that scales worldwide.
                  </p>
                  <ul className="text-sm text-slate-500 space-y-2">
                    <li>• 24/7 transaction monitoring and settlement reporting</li>
                    <li>• Operator-certified SKU catalog with fixed USD sends</li>
                    <li>• Multi-region infrastructure and automatic failover</li>
                  </ul>
                </div>
                <div className="ding-card p-8 border border-slate-200 bg-white space-y-4">
                  <h2 className="text-2xl font-semibold text-slate-900">Global footprint</h2>
                  <div className="rounded-2xl bg-slate-900 text-white p-6 space-y-4">
                    <div className="text-xs uppercase tracking-[0.2em] text-white/60">Worldwide</div>
                    <div className="text-2xl font-semibold">Active in 200+ markets</div>
                    <div className="text-sm text-white/70">
                      Local receive values, real-time routing, and instant confirmations for customers across the globe.
                    </div>
                  </div>
                </div>
              </section>

              <section className="ding-card p-8 border border-slate-200 bg-white space-y-6">
                <div className="flex items-center justify-between">
                  <h2 className="text-2xl font-semibold text-slate-900">Team</h2>
                  <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Operations</span>
                </div>
                <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4">
                  {[
                    { name: 'Abdullah Al Ghalib', role: 'Head of Product Strategy' },
                    { name: 'Momen Fahmid', role: 'Lead Backend Engineer' },
                    { name: 'Shahbaz Sadik', role: 'Payments & Compliance' },
                    { name: 'Junaid Ifti', role: 'Frontend Experience Lead' },
                    { name: 'Shahadat Akash', role: 'Operator Success Manager' },
                    { name: 'Fahim Shahriar', role: 'Infrastructure & Reliability' },
                    { name: 'Imam Mahdi', role: 'Quality & Automation' },
                  ].map((member) => (
                    <div key={member.name} className="rounded-2xl border border-slate-200 p-4 bg-slate-50/60">
                      <img
                        src={teamAvatar}
                        alt={member.name}
                        className="h-12 w-12 rounded-full object-cover bg-white border border-slate-200 mb-3"
                      />
                      <div className="text-sm font-semibold text-slate-900">{member.name}</div>
                      <div className="text-xs text-slate-500">{member.role}</div>
                    </div>
                  ))}
                </div>
              </section>

              <section className="ding-card p-8 border border-slate-200 bg-white space-y-4">
                <h2 className="text-2xl font-semibold text-slate-900">Contact</h2>
                <p className="text-sm text-slate-500">
                  Reach our global support team for onboarding, operator connectivity, or integration questions.
                </p>
                <div className="grid md:grid-cols-3 gap-4 text-sm text-slate-600">
                  <div>
                    <p className="text-xs uppercase tracking-wide text-slate-400">Email</p>
                    <p>support@dingconnect.com</p>
                  </div>
                  <div>
                    <p className="text-xs uppercase tracking-wide text-slate-400">Global hotline</p>
                    <p>+1 (415) 555-0110</p>
                  </div>
                  <div>
                    <p className="text-xs uppercase tracking-wide text-slate-400">HQ</p>
                    <p>Dhaka / Ireland</p>
                  </div>
                </div>
              </section>
              <footer className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
                <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                  <div className="text-sm text-slate-500">
                    <div className="text-lg font-semibold text-slate-900">DingConnect</div>
                    <div>© 2026. All rights reserved.</div>
                  </div>
                  <div className="flex flex-wrap gap-4 text-sm text-slate-500">
                    <button type="button" className="hover:text-slate-900">Privacy notice</button>
                    <button type="button" className="hover:text-slate-900">Privacy Notice</button>
                    <button type="button" className="hover:text-slate-900">Terms &amp; conditions</button>
                    <button type="button" className="hover:text-slate-900">Cookies</button>
                  </div>
                  <button
                    type="button"
                    className="inline-flex items-center gap-2 rounded-full bg-slate-900 text-white px-4 py-2 text-sm font-semibold shadow"
                  >
                    <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-white/10">?</span>
                    Help
                  </button>
                </div>
              </footer>
            </div>
          ) : null}

          {view === 'signup' ? (
            <div className="ding-card p-6 md:p-8 max-w-2xl w-full relative">
              <button
                type="button"
                className="absolute right-6 top-6 text-xs font-semibold text-slate-500 hover:text-slate-900"
                onClick={() => navigate('home')}
              >
                Back to home
              </button>
              <h2 className="text-2xl font-semibold text-slate-900">Create your account</h2>
              <p className="text-sm text-slate-500 mt-1">Sign up to unlock top-up services.</p>
              <form className="mt-6 space-y-4" onSubmit={handleSignup}>
                <div>
                  <label className="ding-label">Full name</label>
                  <input
                    className="ding-input mt-1"
                    value={signupName}
                    onChange={(e) => setSignupName(e.target.value)}
                    placeholder="Your name"
                  />
                </div>
                <div>
                  <label className="ding-label">Email</label>
                  <input
                    className="ding-input mt-1"
                    type="email"
                    value={signupEmail}
                    onChange={(e) => setSignupEmail(e.target.value)}
                    placeholder="you@example.com"
                  />
                </div>
                <div>
                  <label className="ding-label">Password</label>
                  <input
                    className="ding-input mt-1"
                    type="password"
                    value={signupPassword}
                    onChange={(e) => setSignupPassword(e.target.value)}
                    placeholder="Create a password"
                  />
                </div>
                {authMessage ? <p className="text-sm text-amber-700">{authMessage}</p> : null}
                <div className="flex items-center gap-3">
                  <button className="rounded-xl bg-slate-900 text-white px-5 py-2.5 text-sm font-semibold">
                    Sign up
                  </button>
                  <button
                    type="button"
                    className="text-sm font-semibold text-slate-600"
                    onClick={() => navigate('login')}
                  >
                    Already have an account? Log in
                  </button>
                </div>
              </form>
            </div>
          ) : null}

          {view === 'login' ? (
            <div className="ding-card p-6 md:p-8 max-w-2xl w-full relative">
              <button
                type="button"
                className="absolute right-6 top-6 text-xs font-semibold text-slate-500 hover:text-slate-900"
                onClick={() => navigate('home')}
              >
                Back to home
              </button>
              <h2 className="text-2xl font-semibold text-slate-900">Welcome back</h2>
              <p className="text-sm text-slate-500 mt-1">Log in with your signup details.</p>
              <form className="mt-6 space-y-4" onSubmit={handleLogin}>
                <div>
                  <label className="ding-label">Email</label>
                  <input
                    className="ding-input mt-1"
                    type="email"
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    placeholder="you@example.com"
                  />
                </div>
                <div>
                  <label className="ding-label">Password</label>
                  <input
                    className="ding-input mt-1"
                    type="password"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="Your password"
                  />
                </div>
                {authMessage ? <p className="text-sm text-amber-700">{authMessage}</p> : null}
                <div className="flex items-center gap-3">
                  <button className="rounded-xl bg-slate-900 text-white px-5 py-2.5 text-sm font-semibold">
                    Log in
                  </button>
                  <button
                    type="button"
                    className="text-sm font-semibold text-slate-600"
                    onClick={() => navigate('signup')}
                  >
                    New here? Create an account
                  </button>
                </div>
              </form>
            </div>
          ) : null}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen pb-12">
      <div className="max-w-5xl mx-auto px-4 py-6 space-y-6">
        <header className="rounded-3xl bg-ding-gradient text-white p-8 shadow-card space-y-2">
          <p className="uppercase text-xs tracking-[0.2em] font-semibold text-white/70">DingConnect</p>
          <h1 className="text-3xl md:text-4xl font-bold">Instant mobile top-ups, globally trusted.</h1>
          <p className="text-white/80 max-w-3xl">
            DingConnect connects you to verified operators worldwide with fast, secure, and transparent recharge journeys.
          </p>
          <button
            className="rounded-full bg-white/15 text-white px-4 py-2 text-xs font-semibold border border-white/20"
            onClick={handleLogout}
          >
            Log out
          </button>
        </header>

        <div className="ding-card p-6 md:p-8 space-y-6 border border-slate-200 shadow-[0_12px_36px_-24px_rgba(15,23,42,0.45)] bg-white">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.2em] text-emerald-700">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                Lookup
              </div>
              <p className="text-sm text-slate-500 max-w-2xl">
                Detect the operator by number and pull available top-up products instantly.
              </p>
            </div>
            {isLookupLoading ? (
              <span className="text-xs font-semibold text-slate-700 bg-slate-100 border border-slate-200 rounded-full px-3 py-1">
                Checking...
              </span>
            ) : null}
          </div>

          <div className="grid md:grid-cols-[1.1fr_1.3fr_auto] items-end gap-4">
            <div className="space-y-2">
              <label className="text-xs font-semibold uppercase tracking-wide text-slate-500">Country</label>
              <select
                className="ding-input mt-1 border-slate-200 focus:border-slate-400 focus:ring-slate-200 bg-white"
                value={selectedCountryIso}
                onChange={(e) => setSelectedCountryIso(e.target.value)}
              >
                {countries.map((opt) => {
                  const dial = (opt.InternationalDialingInformation ?? []).find((d) => d?.Prefix);
                  const codeLabel = dial?.Prefix ? `+${dial.Prefix}` : '';
                  return (
                    <option key={opt.CountryIso} value={opt.CountryIso}>
                      {opt.CountryName} {codeLabel ? `(${codeLabel})` : ''}
                    </option>
                  );
                })}
              </select>
            </div>
            <div className="space-y-2">
              <label className="text-xs font-semibold uppercase tracking-wide text-slate-500">Phone number</label>
              <input
                className="ding-input mt-1 border-slate-200 focus:border-slate-400 focus:ring-slate-200 bg-white"
                value={phoneLocal}
                onChange={(e) => setPhoneLocal(e.target.value.replace(/\D/g, ''))}
                placeholder="1705020857"
              />
            </div>
            <div className="flex items-end">
              <button
                onClick={handleLookup}
                className="w-full md:w-auto rounded-xl bg-slate-900 text-white px-6 py-3 text-sm font-semibold shadow hover:-translate-y-0.5 hover:shadow-lg transition"
                disabled={isLookupLoading}
              >
                {isLookupLoading ? 'Searching...' : 'Lookup'}
              </button>
            </div>
          </div>
          <p className="text-xs text-slate-500">Full: +{selectedDial?.Prefix ?? ''}{phoneLocal}</p>

          {matches.length > 0 ? (
            <div className="border border-ding-purple/30 bg-ding-purple/5 rounded-xl p-4">
              <p className="text-sm font-semibold text-slate-800">Multiple operators detected</p>
              <p className="text-xs text-slate-600 mb-2">Choose one to continue to products.</p>
              <div className="grid md:grid-cols-[2fr_auto] gap-3">
                <select
                  className="ding-input"
                  value={selectedMatchKey}
                  onChange={(e) => setSelectedMatchKey(e.target.value)}
                  disabled={isLookupLoading}
                >
                  {matches.map((match) => {
                    const optionLabel = `${match.ProviderName ?? match.ProviderCode} — ${match.CountryIso}${
                      match.RegionCode ? ` / ${match.RegionCode}` : ''
                    }`;
                    const key = buildMatchKey(match);
                    return (
                      <option key={key} value={key}>
                        {optionLabel}
                      </option>
                    );
                  })}
                </select>
                <button
                  onClick={handleSubmitMatchSelection}
                  className="rounded-xl bg-ding-ink text-white px-4 py-2.5 text-sm font-semibold shadow hover:-translate-y-0.5 hover:shadow-lg transition"
                  disabled={!selectedMatchKey || isLookupLoading}
                >
                  Select
                </button>
              </div>
            </div>
          ) : null}
          {userMessage ? <p className="text-sm text-amber-700">{userMessage}</p> : null}
        </div>

        {lookupResult ? (
          <div className="space-y-4">
            <div className="ding-card p-5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              {provider?.LogoUrl ? (
                <img src={provider.LogoUrl} alt={provider.Name ?? provider.Code} className="h-12 w-12 rounded-full object-contain bg-white border" />
              ) : (
                <div className="h-12 w-12 rounded-full bg-ding-purple/10 text-ding-purple flex items-center justify-center font-semibold">
                  {provider?.Code ? provider.Code.slice(0, 3).toUpperCase() : 'OP'}
                </div>
              )}
              <div>
                <p className="text-sm text-slate-500">Products</p>
                {provider ? (
                  <>
                    <p className="font-semibold text-slate-900">{provider.Name ?? provider.Code}</p>
                    <p className="text-xs text-slate-500">
                      {provider.Code} | {provider.CountryIso}
                      {provider.RegionCode ? ` - ${provider.RegionCode}` : ''}
                    </p>
                  </>
                ) : detected ? (
                  <p className="font-semibold text-slate-900">
                    {detected.ProviderCode} | {detected.CountryIso}
                    {detected.RegionCode ? ` - ${detected.RegionCode}` : ''}
                  </p>
                ) : (
                  <p className="text-sm text-slate-500">Run a lookup to see products.</p>
                )}
              </div>
            </div>
            <span className="text-xs font-semibold text-slate-500">Products: {products.length}</span>
            </div>

            {products.length === 0 ? (
              <div className="ding-card p-5 text-sm text-slate-500">No products available for this operator.</div>
            ) : (
              <div className="grid gap-3 md:grid-cols-2">
                {products.map((product) => {
                  const descriptionKey = product.LocalizationKey || product.SkuCode;
                  return (
                    <ProductCard
                      key={product.SkuCode}
                      product={product}
                      description={descriptionMap[descriptionKey]}
                      onSelect={handleProductSelect}
                    />
                  );
                })}
              </div>
            )}
          </div>
        ) : null}

        {step === 'checkout' ? (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm px-4">
            <div className="relative w-full max-w-2xl">
              <button
                type="button"
                aria-label="Close checkout"
                onClick={() => setStep('products')}
                className="absolute -top-3 -right-3 h-9 w-9 rounded-full bg-white shadow-lg border border-slate-200 text-slate-600 hover:text-slate-900 hover:shadow-xl transition"
              >
                x
              </button>
              <CheckoutPanel
                product={selectedProduct}
                description={descriptionMap[selectedProduct?.LocalizationKey || selectedProduct?.SkuCode]}
                sendValue={sendValue}
                onChangeSendValue={setSendValue}
                onConfirm={handleConfirm}
                isConfirming={confirmMutation.isPending}
                confirmationResponse={confirmationResponse}
              />
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}

export default App;
