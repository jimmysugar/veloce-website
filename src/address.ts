// Address validation for the registration form.
// Rules are country-aware: the shape of a postal code (and of a state / province)
// depends on the country the customer typed.

export type AddressFields = {
  street: string;
  city: string;
  state: string;
  country: string;
  zip: string;
};

export type AddressErrors = Partial<Record<keyof AddressFields, string>>;

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]/g, "");

// Common ways customers write a country -> ISO-ish code we key rules on.
const COUNTRY_ALIASES: Record<string, string> = {
  us: "US", usa: "US", unitedstates: "US", unitedstatesofamerica: "US", america: "US", "usofa": "US",
  ca: "CA", canada: "CA",
  gb: "GB", uk: "GB", unitedkingdom: "GB", greatbritain: "GB", britain: "GB", england: "GB",
  scotland: "GB", wales: "GB", northernireland: "GB",
  ie: "IE", ireland: "IE", eire: "IE",
  au: "AU", australia: "AU",
  nz: "NZ", newzealand: "NZ",
  in: "IN", india: "IN", bharat: "IN",
  ca2: "CA",
  ng: "NG", nigeria: "NG",
  gh: "GH", ghana: "GH",
  za: "ZA", southafrica: "ZA",
  ke: "KE", kenya: "KE",
  eg: "EG", egypt: "EG",
  ma: "MA", morocco: "MA",
  br: "BR", brazil: "BR",
  mx: "MX", mexico: "MX",
  ar: "AR", argentina: "AR",
  ph: "PH", philippines: "PH",
  my: "MY", malaysia: "MY",
  sg: "SG", singapore: "SG",
  jp: "JP", japan: "JP",
  cn: "CN", china: "CN",
  kr: "KR", "southkorea": "KR", korea: "KR",
  de: "DE", germany: "DE", deutschland: "DE",
  fr: "FR", france: "FR",
  it: "IT", italy: "IT",
  es: "ES", spain: "ES", espana: "ES",
  pt: "PT", portugal: "PT",
  nl: "NL", netherlands: "NL", holland: "NL",
  be: "BE", belgium: "BE",
  lu: "LU", luxembourg: "LU",
  ch: "CH", switzerland: "CH", suisse: "CH",
  at: "AT", austria: "AT",
  se: "SE", sweden: "SE",
  no: "NO", norway: "NO",
  dk: "DK", denmark: "DK",
  fi: "FI", finland: "FI",
  pl: "PL", poland: "PL",
  cz: "CZ", czechia: "CZ", czechrepublic: "CZ",
  gr: "GR", greece: "GR",
  hu: "HU", hungary: "HU",
  ro: "RO", romania: "RO",
  tr: "TR", turkey: "TR", Türkiye: "TR", turkiye: "TR",
  ru: "RU", russia: "RU",
  ae: "AE", unitedarabemirates: "AE",
  sa: "SA", saudiarabia: "SA",
  il: "IL", israel: "IL",
  pk: "PK", pakistan: "PK",
  bd: "BD", bangladesh: "BD",
  th: "TH", thailand: "TH",
  vn: "VN", vietnam: "VN",
  id: "ID", indonesia: "ID",
  hk: "HK", hongkong: "HK",
};

export const resolveCountry = (raw: string): string => COUNTRY_ALIASES[norm(raw)] ?? "";

type PostalRule = { test: (v: string) => boolean; example: string };

const digits = (n: number) => (v: string) => /^\d+$/.test(v) && v.length === n;

const POSTAL_RULES: Record<string, PostalRule> = {
  US: { test: (v) => /^\d{5}(-\d{4})?$/.test(v), example: "73301 (or 73301-1234)" },
  CA: { test: (v) => /^[A-Za-z]\d[A-Za-z][ -]?\d[A-Za-z]\d$/.test(v), example: "K1A 0B1" },
  GB: { test: (v) => /^[A-Za-z]{1,2}\d[A-Za-z\d]? ?\d[A-Za-z]{2}$/.test(v), example: "SW1A 1AA" },
  IE: { test: (v) => /^[A-Za-z0-9]{7}$/.test(v), example: "D01 F5P2" },
  AU: { test: digits(4), example: "2000" },
  NZ: { test: digits(4), example: "6011" },
  IN: { test: digits(6), example: "560001" },
  NG: { test: digits(6), example: "100001" },
  PK: { test: digits(5), example: "75500" },
  BD: { test: digits(5), example: "1000" },
  GH: { test: (v) => /^[A-Za-z0-9][A-Za-z0-9 -]{3,12}$/.test(v), example: "AK-039-7167" },
  ZA: { test: digits(4), example: "8001" },
  KE: { test: digits(5), example: "00100" },
  EG: { test: digits(5), example: "11511" },
  MA: { test: digits(5), example: "20000" },
  BR: { test: (v) => /^\d{5}-?\d{3}$/.test(v), example: "01310-100" },
  MX: { test: digits(5), example: "01000" },
  AR: { test: (v) => /^\d{4}(-?\d{4})?$/.test(v), example: "C1002 or 1002" },
  PH: { test: digits(4), example: "1000" },
  MY: { test: digits(5), example: "50050" },
  SG: { test: digits(6), example: "018956" },
  JP: { test: (v) => /^\d{3}-?\d{4}$/.test(v), example: "100-0001" },
  CN: { test: digits(6), example: "100000" },
  KR: { test: digits(5), example: "03140" },
  TH: { test: digits(5), example: "10100" },
  VN: { test: digits(6), example: "100000" },
  ID: { test: digits(5), example: "10110" },
  IL: { test: (v) => /^\d{5}(\d{2})?$/.test(v), example: "9100000 or 91000" },
  SA: { test: digits(5), example: "12271" },
  AE: { test: (v) => /^[A-Za-z0-9 -]{3,10}$/.test(v), example: "00000 (no national code)" },
  CH: { test: digits(4), example: "8001" },
  AT: { test: digits(4), example: "1010" },
  DE: { test: digits(5), example: "10115" },
  FR: { test: digits(5), example: "75001" },
  IT: { test: digits(5), example: "00100" },
  ES: { test: digits(5), example: "28001" },
  PT: { test: (v) => /^\d{4}-?\d{3}$/.test(v), example: "1000-175" },
  NL: { test: (v) => /^\d{4} ?[A-Za-z]{2}$/.test(v), example: "1011 AB" },
  BE: { test: digits(4), example: "1000" },
  LU: { test: digits(4), example: "1011" },
  SE: { test: (v) => /^\d{3} ?\d{2}$/.test(v), example: "111 29" },
  NO: { test: digits(4), example: "0010" },
  DK: { test: digits(4), example: "1050" },
  FI: { test: digits(5), example: "00100" },
  PL: { test: (v) => /^\d{2}-?\d{3}$/.test(v), example: "00-001" },
  CZ: { test: (v) => /^\d{3} ?\d{2}$/.test(v), example: "110 00" },
  GR: { test: digits(5), example: "10431" },
  HU: { test: digits(4), example: "1011" },
  RO: { test: digits(6), example: "010011" },
  TR: { test: digits(5), example: "34010" },
  RU: { test: digits(6), example: "101000" },
};

const DEFAULT_POSTAL: PostalRule = {
  test: (v) => /^[A-Za-z0-9][A-Za-z0-9 -]{2,9}$/.test(v),
  example: "3–10 letters or digits",
};

export const postalHint = (country: string) =>
  (POSTAL_RULES[resolveCountry(country)] ?? DEFAULT_POSTAL).example;

const US_STATES = [
  "Alabama","Alaska","Arizona","Arkansas","California","Colorado","Connecticut","Delaware","Florida","Georgia",
  "Hawaii","Idaho","Illinois","Indiana","Iowa","Kansas","Kentucky","Louisiana","Maine","Maryland","Massachusetts",
  "Michigan","Minnesota","Mississippi","Missouri","Montana","Nebraska","Nevada","New Hampshire","New Jersey",
  "New Mexico","New York","North Carolina","North Dakota","Ohio","Oklahoma","Oregon","Pennsylvania","Rhode Island",
  "South Carolina","South Dakota","Tennessee","Texas","Utah","Vermont","Virginia","Washington","West Virginia",
  "Wisconsin","Wyoming","District of Columbia","Puerto Rico","Guam","U.S. Virgin Islands","American Samoa",
  "Northern Mariana Islands",
];
const US_CODES = ["AL","AK","AZ","AR","CA","CO","CT","DE","FL","GA","HI","ID","IL","IN","IA","KS","KY","LA","ME","MD",
  "MA","MI","MN","MS","MO","MT","NE","NV","NH","NJ","NM","NY","NC","ND","OH","OK","OR","PA","RI","SC","SD","TN","TX",
  "UT","VT","VA","WA","WV","WI","WY","DC","PR","GU","VI","AS","MP"];

const CA_REGIONS = ["Alberta","British Columbia","Manitoba","New Brunswick","Newfoundland and Labrador",
  "Northwest Territories","Nova Scotia","Nunavut","Ontario","Prince Edward Island","Quebec","Saskatchewan","Yukon",
  "AB","BC","MB","NB","NL","NT","NS","NU","ON","PE","QC","SK","YT"];

const AU_REGIONS = ["New South Wales","Queensland","South Australia","Tasmania","Victoria","Western Australia",
  "Australian Capital Territory","Northern Territory","NSW","QLD","SA","TAS","VIC","WA","ACT","NT"];

const IN_REGIONS = ["Andaman and Nicobar Islands","Andhra Pradesh","Arunachal Pradesh","Assam","Bihar","Chandigarh",
  "Chhattisgarh","Dadra and Nagar Haveli and Daman and Diu","Delhi","Goa","Gujarat","Haryana","Himachal Pradesh",
  "Jammu and Kashmir","Jharkhand","Karnataka","Kerala","Ladakh","Lakshadweep","Madhya Pradesh","Maharashtra",
  "Manipur","Meghalaya","Mizoram","Nagaland","Odisha","Puducherry","Punjab","Rajasthan","Sikkim","Tamil Nadu",
  "Telangana","Tripura","Uttar Pradesh","Uttarakhand","West Bengal","AN","AP","AR","AS","BR","CH","CG","DN","DD","DL",
  "GA","GJ","HR","HP","JK","JH","KA","KL","LA","LD","MP","MH","MN","ML","MZ","NL","OD","PY","PB","RJ","SK","TN","TS",
  "TR","UP","UK","WB"];

const REGION_RULES: Record<string, string[]> = {
  US: [...US_STATES, ...US_CODES],
  CA: CA_REGIONS,
  AU: AU_REGIONS,
  IN: IN_REGIONS,
};

const NAME_OK = /^[A-Za-zÀ-ÿ][A-Za-zÀ-ÿ .,'’-]{1,}$/;

const hasLetter = (v: string) => /[A-Za-zÀ-ÿ]/.test(v);

export function validateAddress(f: AddressFields): AddressErrors {
  const e: AddressErrors = {};

  const street = f.street.trim();
  if (!street) e.street = "Street address is required.";
  else if (street.length < 4) e.street = "Use at least 4 characters, e.g. 12 Main Street.";
  else if (street.length > 120) e.street = "Street address must be 120 characters or fewer.";
  else if (!hasLetter(street)) e.street = "Street address must include a street name.";
  else if (/[<>{}[\]{}|\\]/.test(street)) e.street = "Street address can’t contain those characters.";

  const city = f.city.trim();
  if (!city) e.city = "City is required.";
  else if (city.length < 2) e.city = "City must be at least 2 characters.";
  else if (city.length > 60) e.city = "City must be 60 characters or fewer.";
  else if (!NAME_OK.test(city)) e.city = "City can only contain letters, spaces, hyphens and apostrophes.";

  const state = f.state.trim();
  const code = resolveCountry(f.country);
  const regions = REGION_RULES[code];
  if (!state) e.state = "State, province or region is required.";
  else if (state.length < 2) e.state = "Must be at least 2 characters.";
  else if (state.length > 60) e.state = "Must be 60 characters or fewer.";
  else if (!NAME_OK.test(state)) e.state = "Can only contain letters, spaces, hyphens and periods.";
  else if (regions && !regions.some((r) => norm(r) === norm(state)))
    e.state = `Not a state or province in ${f.country.trim()}.`;

  const country = f.country.trim();
  if (!country) e.country = "Country is required.";
  else if (country.length < 2) e.country = "Country must be at least 2 characters.";
  else if (country.length > 60) e.country = "Country must be 60 characters or fewer.";
  else if (!NAME_OK.test(country)) e.country = "Country can only contain letters, spaces and hyphens.";

  const zip = f.zip.trim();
  const rule = POSTAL_RULES[code] ?? DEFAULT_POSTAL;
  if (!zip) e.zip = "Postal or ZIP code is required.";
  else if (zip.length > 12) e.zip = "Postal code must be 12 characters or fewer.";
  else if (!rule.test(zip))
    e.zip = code === "US"
      ? "US ZIP codes are 5 digits, or 5 digits plus 4 (e.g. 73301 or 73301-1234)."
      : `Doesn’t match the ${f.country.trim() || "your country"} format, e.g. ${rule.example}.`;

  return e;
}

export const addressIsComplete = (f: AddressFields) => Object.keys(validateAddress(f)).length === 0;
