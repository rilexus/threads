import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  getMessages,
  resolveLanguage,
  type Language,
  type LanguageState,
  type Messages,
} from "../../shared/i18n";
import { InvokeChannel } from "../../shared/ipc";

interface I18n extends LanguageState {
  /** The interface's messages in the current language. */
  t: Messages;
  /** Saves the language setting. Null follows the system language. */
  setLanguage: (setting: Language | null) => Promise<void>;
}

const I18nContext = createContext<I18n | null>(null);

/** Provides the current language and its messages to the interface. */
export function I18nProvider({ children }: { children: ReactNode }) {
  // Guess from the browser's languages until main reports the saved setting,
  // so the first paint is usually already in the right language.
  const [state, setState] = useState<LanguageState>(() => ({
    setting: null,
    language: resolveLanguage(navigator.languages),
  }));

  useEffect(() => {
    window.api
      .invoke(InvokeChannel.SettingsGetLanguage)
      .then(setState)
      .catch((error) => console.error("Couldn't load the language setting.", error));
  }, []);

  // Screen readers and hyphenation follow the document's language.
  useEffect(() => {
    document.documentElement.lang = state.language;
  }, [state.language]);

  const setLanguage = useCallback(async (setting: Language | null) => {
    setState(await window.api.invoke(InvokeChannel.SettingsSetLanguage, setting));
  }, []);

  const value = useMemo(
    () => ({ ...state, t: getMessages(state.language), setLanguage }),
    [state, setLanguage],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

/** Returns the current language, its messages, and a way to change it. */
export function useI18n(): I18n {
  const i18n = useContext(I18nContext);
  if (!i18n) throw new Error("useI18n must be used inside I18nProvider.");
  return i18n;
}
