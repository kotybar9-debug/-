export interface CountryCodeOption {
  iso: string;
  dialCode: string;
  nameAr: string;
  minDigits: number;
  maxDigits: number;
  placeholder: string;
  sampleStart?: string[];
}

export const COUNTRY_CODES: CountryCodeOption[] = [
  {
    iso: 'YE',
    dialCode: '+967',
    nameAr: 'اليمن',
    minDigits: 9,
    maxDigits: 9,
    placeholder: '77xxxxxxx',
    sampleStart: ['7'],
  },
  {
    iso: 'SA',
    dialCode: '+966',
    nameAr: 'السعودية',
    minDigits: 9,
    maxDigits: 9,
    placeholder: '5xxxxxxxx',
    sampleStart: ['5'],
  },
  {
    iso: 'AE',
    dialCode: '+971',
    nameAr: 'الإمارات',
    minDigits: 9,
    maxDigits: 9,
    placeholder: '5xxxxxxxx',
    sampleStart: ['5'],
  },
  {
    iso: 'OM',
    dialCode: '+968',
    nameAr: 'عُمان',
    minDigits: 8,
    maxDigits: 8,
    placeholder: '9xxxxxxx',
  },
  {
    iso: 'JO',
    dialCode: '+962',
    nameAr: 'الأردن',
    minDigits: 9,
    maxDigits: 9,
    placeholder: '7xxxxxxxx',
    sampleStart: ['7'],
  },
  {
    iso: 'EG',
    dialCode: '+20',
    nameAr: 'مصر',
    minDigits: 10,
    maxDigits: 10,
    placeholder: '1xxxxxxxxx',
    sampleStart: ['1'],
  },
  {
    iso: 'KW',
    dialCode: '+965',
    nameAr: 'الكويت',
    minDigits: 8,
    maxDigits: 8,
    placeholder: '5xxxxxxx',
  },
  {
    iso: 'BH',
    dialCode: '+973',
    nameAr: 'البحرين',
    minDigits: 8,
    maxDigits: 8,
    placeholder: '3xxxxxxx',
  },
  {
    iso: 'QA',
    dialCode: '+974',
    nameAr: 'قطر',
    minDigits: 8,
    maxDigits: 8,
    placeholder: '5xxxxxxx',
  },
];

export const DEFAULT_COUNTRY_CODE = '+967';

export interface NormalizedPhoneResult {
  valid: boolean;
  e164: string;
  localDigits: string;
  localWithZero: string;
  error?: string;
}

/**
 * Normalizes Arabic-Indic digits to ASCII digits and strips whitespace/punctuation.
 */
export function normalizeDigits(input: string): string {
  const arabicIndic = '٠١٢٣٤٥٦٧٨٩';
  const extArabic = '۰۱۲۳۴۵۶۷۸۹';
  let out = '';
  for (const ch of input) {
    const idx1 = arabicIndic.indexOf(ch);
    const idx2 = extArabic.indexOf(ch);
    if (idx1 !== -1) out += String(idx1);
    else if (idx2 !== -1) out += String(idx2);
    else if (/\d/.test(ch)) out += ch;
  }
  return out;
}

export function normalizeAndValidatePhone(
  dialCode: string,
  rawLocal: string,
): NormalizedPhoneResult {
  const country = COUNTRY_CODES.find((c) => c.dialCode === dialCode);
  if (!country) {
    return {
      valid: false,
      e164: '',
      localDigits: '',
      localWithZero: '',
      error: 'رمز الدولة المختار غير مدعوم.',
    };
  }

  let digits = normalizeDigits(rawLocal.trim());
  const dialDigits = dialCode.replace('+', '');
  if (digits.startsWith('00' + dialDigits)) {
    digits = digits.slice(2 + dialDigits.length);
  } else if (digits.startsWith(dialDigits) && digits.length > country.maxDigits) {
    digits = digits.slice(dialDigits.length);
  }
  // Strip single leading trunk zero (e.g., 0771234567 -> 771234567, 0501234567 -> 501234567)
  if (digits.startsWith('0')) {
    digits = digits.slice(1);
  }

  if (digits.length < country.minDigits || digits.length > country.maxDigits) {
    return {
      valid: false,
      e164: '',
      localDigits: '',
      localWithZero: '',
      error: `رقم الجوال غير صحيح لدولة ${country.nameAr} (يجب أن يتكون من ${country.minDigits} أرقام).`,
    };
  }

  if (country.sampleStart && !country.sampleStart.some((p) => digits.startsWith(p))) {
    return {
      valid: false,
      e164: '',
      localDigits: '',
      localWithZero: '',
      error: `رقم الجوال غير صحيح لدولة ${country.nameAr}. مثال: ${country.placeholder}`,
    };
  }

  return {
    valid: true,
    e164: `${dialCode}${digits}`,
    localDigits: digits,
    localWithZero: `0${digits}`,
  };
}
