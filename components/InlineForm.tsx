'use client';
import { useState } from 'react';

export function InlineForm({
  label,
  children,
  defaultOpen = false,
}: {
  label: string;
  children: React.ReactNode;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="surface mb-4">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center justify-between px-5 py-3 hover:bg-surface-2 text-left"
      >
        <span className="font-bold text-[14px]">{label}</span>
        <span className="text-bone-400 text-[18px] leading-none">{open ? '−' : '+'}</span>
      </button>
      {open && <div className="px-5 pb-5 pt-2 hairline border-t">{children}</div>}
    </div>
  );
}
