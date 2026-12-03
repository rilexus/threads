import styled from "styled-components";
import { isLanguage, languageNames, languages } from "../../../shared/i18n";
import { useI18n } from "../i18n";

const Label = styled.label`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.space(1)};
  font-size: 13px;
  color: ${({ theme }) => theme.colors.textSecondary};
`;

const Select = styled.select`
  min-height: 32px;
  padding: 0 ${({ theme }) => theme.space(2)};
  border: 1px solid ${({ theme }) => theme.colors.border};
  border-radius: 6px;
  background: ${({ theme }) => theme.colors.background};
  color: ${({ theme }) => theme.colors.text};
  font: inherit;

  &:focus-visible {
    outline: 2px solid ${({ theme }) => theme.colors.accent};
    outline-offset: 1px;
  }
`;

// The value of the option that follows the system language.
const SYSTEM = "system";

/**
 * Chooses the app's language. Each language is listed by its own name, so
 * people can find theirs whatever language the app is in.
 */
export function LanguagePicker() {
  const { t, setting, language, setLanguage } = useI18n();

  return (
    <Label>
      {t.settings.language}
      <Select
        value={setting ?? SYSTEM}
        onChange={(event) => {
          const value = event.target.value;
          setLanguage(isLanguage(value) ? value : null).catch((error) =>
            console.error("Couldn't save the language setting.", error),
          );
        }}
      >
        <option value={SYSTEM}>
          {t.settings.systemLanguage} ({languageNames[language]})
        </option>
        {languages.map((code) => (
          <option key={code} value={code} lang={code}>
            {languageNames[code]}
          </option>
        ))}
      </Select>
    </Label>
  );
}
