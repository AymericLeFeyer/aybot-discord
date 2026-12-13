import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { TriangleAlert } from 'lucide-react';
import { HudPop } from 'vibe-design';

/**
 * Demande de confirmation d'une action irréversible, en fenêtre HUD au centre de l'écran
 * (dans <body> : un panneau flouté autour enfermerait sinon la position fixe).
 */
export function ConfirmDialog({
  title,
  children,
  confirmLabel,
  onConfirm,
  onCancel,
}: {
  title: string;
  children: ReactNode;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return createPortal(
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4 backdrop-blur-sm"
      onClick={onCancel}
      onKeyDown={(e) => e.key === 'Escape' && onCancel()}
    >
      <div onClick={(e) => e.stopPropagation()}>
        <HudPop
          title={title}
          color="var(--bad)"
          icon={TriangleAlert}
          onClose={onCancel}
          className="w-[380px]"
        >
          <div className="text-sm text-text/90">{children}</div>
          <div className="mt-4 flex justify-end gap-2">
            <button type="button" className="btn" onClick={onCancel} autoFocus>
              Annuler
            </button>
            <button
              type="button"
              className="btn border-bad/50 bg-bad/10 text-bad hover:border-bad hover:bg-bad/20 hover:text-bad"
              onClick={onConfirm}
            >
              {confirmLabel}
            </button>
          </div>
        </HudPop>
      </div>
    </div>,
    document.body,
  );
}
