import { Fragment, type ReactNode } from 'react';
import { renderMessage, type PreviewValues } from '@/domain/subscription/services/message';

/** Rendu minimal du markdown Discord : **gras**, *italique*, liens et @mentions. */
function formatDiscord(text: string): ReactNode[] {
  const tokens = text.split(/(\*\*[^*]+\*\*|\*[^*\s][^*]*\*|https?:\/\/\S+|@everyone|@here)/g);
  return tokens.map((token, index) => {
    if (/^\*\*[^*]+\*\*$/.test(token)) return <strong key={index}>{token.slice(2, -2)}</strong>;
    if (/^\*[^*]+\*$/.test(token)) return <em key={index}>{token.slice(1, -1)}</em>;
    if (/^https?:\/\//.test(token)) {
      return (
        <span key={index} className="break-all text-hud">
          {token}
        </span>
      );
    }
    if (token === '@everyone' || token === '@here') {
      return (
        <span key={index} className="rounded bg-discord/15 px-0.5 text-discord">
          {token}
        </span>
      );
    }
    return <Fragment key={index}>{token}</Fragment>;
  });
}

interface MessagePreviewProps {
  template: string;
  values: PreviewValues;
}

/** Aperçu du message tel qu'il apparaîtra dans le salon Discord. */
export function MessagePreview({ template, values }: MessagePreviewProps) {
  const rendered = renderMessage(template, values);
  return (
    <div className="rounded-md border border-line bg-panel-2 p-3">
      <div className="flex gap-3">
        <img src="/logo.svg" alt="" className="size-9 shrink-0 rounded-full" />
        <div className="min-w-0 text-sm">
          <div className="mb-0.5 flex items-baseline gap-2">
            <span className="font-semibold">AyBot</span>
            <span className="rounded bg-discord px-1 text-[0.625rem] font-semibold text-white">
              APP
            </span>
            <span className="text-xs text-muted">Aujourd’hui</span>
          </div>
          <p className="whitespace-pre-wrap break-words text-text/90">
            {rendered.trim() ? (
              formatDiscord(rendered)
            ) : (
              <span className="italic text-muted">Message vide</span>
            )}
          </p>
        </div>
      </div>
    </div>
  );
}
