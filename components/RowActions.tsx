'use client';
import Link from 'next/link';
import { useTransition } from 'react';

export function RowActions({
  editHref,
  deleteAction,
  id,
  confirmLabel,
}: {
  editHref?: string;
  deleteAction?: (formData: FormData) => Promise<void>;
  id: number;
  confirmLabel?: string;
}) {
  const [pending, start] = useTransition();
  return (
    <div className="flex items-center gap-1.5 justify-end">
      {editHref && (
        <Link href={editHref} className="btn-icon" title="Modifier" aria-label="Modifier">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 20h9" />
            <path d="M16.5 3.5a2.121 2.121 0 1 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
          </svg>
        </Link>
      )}
      {deleteAction && (
        <form
          action={(fd) => {
            if (!confirm(confirmLabel || `Supprimer #${id} ?`)) return;
            start(() => deleteAction(fd));
          }}
        >
          <input type="hidden" name="id" value={id} />
          <button type="submit" disabled={pending} className="btn-icon danger" title="Supprimer" aria-label="Supprimer">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="3 6 5 6 21 6" />
              <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
              <path d="M10 11v6M14 11v6" />
              <path d="M9 6V4a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2" />
            </svg>
          </button>
        </form>
      )}
    </div>
  );
}
