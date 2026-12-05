export type LocaleCode = 'en' | 'kn' | 'hi' | 'ta' | 'te' | 'mr';

export interface LanguageOption {
  code: LocaleCode;
  englishName: string;
  nativeLabel: string;
  intlLocale: string;
}

export const SUPPORTED_LANGUAGES: LanguageOption[] = [
  { code: 'en', englishName: 'English', nativeLabel: 'English', intlLocale: 'en-IN' },
  { code: 'kn', englishName: 'Kannada', nativeLabel: 'ಕನ್ನಡ', intlLocale: 'kn-IN' },
  { code: 'hi', englishName: 'Hindi', nativeLabel: 'हिन्दी', intlLocale: 'hi-IN' },
  { code: 'ta', englishName: 'Tamil', nativeLabel: 'தமிழ்', intlLocale: 'ta-IN' },
  { code: 'te', englishName: 'Telugu', nativeLabel: 'తెలుగు', intlLocale: 'te-IN' },
  { code: 'mr', englishName: 'Marathi', nativeLabel: 'मराठी', intlLocale: 'mr-IN' },
];
