export const SUPPORTED_INTERFACE_LOCALE = {korean: 'ko', english: 'en'} as const;
export type InterfaceLocale = typeof SUPPORTED_INTERFACE_LOCALE[keyof typeof SUPPORTED_INTERFACE_LOCALE];

export function isInterfaceLocale(currentLocaleCode: string): currentLocaleCode is InterfaceLocale {
  return currentLocaleCode === SUPPORTED_INTERFACE_LOCALE.korean || currentLocaleCode === SUPPORTED_INTERFACE_LOCALE.english;
}
