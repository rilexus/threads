import { MAX_REPLY_LENGTH, type AutoReplySettings } from "../../../shared/agent";
import { useI18n } from "../i18n";
import { Checkbox } from "./Checkbox";
import { RightPanel } from "./RightPanel";
import { TextArea } from "./TextArea";

interface AutoReplyPanelProps {
  /** Null while the settings load. */
  settings: AutoReplySettings | null;
  onChange: (settings: AutoReplySettings) => void;
  collapsed: boolean;
  onToggle: () => void;
}

/**
 * A column on the right edge of the Assistant section. With auto reply on,
 * the assistant replies with the text to every post it finds, without asking.
 */
export function AutoReplyPanel({ settings, onChange, collapsed, onToggle }: AutoReplyPanelProps) {
  const { t } = useI18n();
  const hasText = (settings?.text.trim() ?? "") !== "";

  return (
    <RightPanel
      title={t.autoReply.title}
      widthKey="autoReplyPanelWidth"
      collapsed={collapsed}
      onToggle={onToggle}
      showLabel={t.autoReply.show}
      hideLabel={t.autoReply.hide}
      resizeLabel={t.autoReply.resize}
    >
      {settings && (
        <>
          <Checkbox
            label={t.autoReply.enable}
            // Without text there's nothing to reply with, so it can't be on.
            checked={settings.enabled && hasText}
            disabled={!hasText}
            hint={hasText ? t.autoReply.enableHint : t.autoReply.needsText}
            onChange={(enabled) => onChange({ ...settings, enabled })}
          />
          <Checkbox
            label={t.autoReply.vary}
            checked={settings.vary}
            disabled={!hasText}
            hint={t.autoReply.varyHint}
            onChange={(vary) => onChange({ ...settings, vary })}
          />
          <TextArea
            label={t.autoReply.text}
            placeholder={t.autoReply.placeholder}
            hint={t.autoReply.count(settings.text.length, MAX_REPLY_LENGTH)}
            maxLength={MAX_REPLY_LENGTH}
            value={settings.text}
            onChange={(text) => onChange({ ...settings, text })}
          />
        </>
      )}
    </RightPanel>
  );
}
