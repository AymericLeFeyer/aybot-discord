import { useRef } from 'react';
import { cx } from 'vibe-design';
import { MAX_MESSAGE_LENGTH, MESSAGE_PLACEHOLDERS } from '@/domain/subscription/services/message';

interface MessageEditorProps {
  id: string;
  value: string;
  onChange: (value: string) => void;
}

export function MessageEditor({ id, value, onChange }: MessageEditorProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  /** Insère le placeholder à la position du curseur. */
  const insert = (placeholder: string) => {
    const textarea = textareaRef.current;
    const start = textarea?.selectionStart ?? value.length;
    const end = textarea?.selectionEnd ?? value.length;
    onChange(value.slice(0, start) + placeholder + value.slice(end));
    requestAnimationFrame(() => {
      textarea?.focus();
      textarea?.setSelectionRange(start + placeholder.length, start + placeholder.length);
    });
  };

  return (
    <div className="space-y-2">
      <textarea
        id={id}
        ref={textareaRef}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        rows={4}
        maxLength={MAX_MESSAGE_LENGTH}
        className="block w-full resize-y font-mono text-xs leading-relaxed"
      />
      <div className="flex flex-wrap items-center gap-1.5">
        {MESSAGE_PLACEHOLDERS.map((placeholder) => (
          <button
            key={placeholder.key}
            type="button"
            className="chip border-line text-muted transition hover:border-hud/60 hover:text-hud"
            onClick={() => insert(placeholder.key)}
            title={`Insérer ${placeholder.key} (${placeholder.label.toLowerCase()})`}
          >
            {placeholder.key}
          </button>
        ))}
        <span
          className={cx(
            'num ml-auto text-[11px] text-muted',
            value.length > MAX_MESSAGE_LENGTH * 0.9 && 'text-bad',
          )}
        >
          {value.length}/{MAX_MESSAGE_LENGTH}
        </span>
      </div>
    </div>
  );
}
