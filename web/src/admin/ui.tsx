import { useEffect, useRef, type ButtonHTMLAttributes, type ReactNode } from 'react';

const VARIANTS = {
  primary: 'bg-primary text-primary-foreground hover:brightness-110',
  go: 'bg-emerald-600 text-white hover:bg-emerald-500',
  plain: 'border border-border bg-secondary hover:bg-accent',
  danger: 'border border-destructive/50 bg-destructive/15 text-[#ff8d85] hover:bg-destructive/30',
};

export function Button({
  variant = 'plain',
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof VARIANTS }) {
  return (
    <button
      type="button"
      {...props}
      className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors disabled:pointer-events-none disabled:opacity-40 ${VARIANTS[variant]} ${className}`}
    />
  );
}

/** A button that asks for an Excel file. */
export function ExcelButton({ label, disabled, title, onFile }: {
  label: string;
  disabled?: boolean;
  title?: string;
  onFile(file: File): void;
}) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <>
      <Button disabled={disabled} title={title} onClick={() => ref.current?.click()}>{label}</Button>
      <input
        ref={ref}
        type="file"
        accept=".xlsx"
        hidden
        aria-label={label}
        onChange={(e) => {
          const file = e.target.files?.[0];
          // Cleared so the same file can be picked again after fixing it.
          e.target.value = '';
          if (file) onFile(file);
        }}
      />
    </>
  );
}

export const inputClass =
  'rounded-lg border border-border bg-background px-3 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-primary';

export function Panel({ title, actions, children }: { title: string; actions?: ReactNode; children: ReactNode }) {
  return (
    <section className="rounded-xl border border-border bg-card p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-bold">{title}</h2>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
      {children}
    </section>
  );
}

export function ConfirmDialog(props: {
  title: string;
  confirmLabel: string;
  children: ReactNode;
  onConfirm(): void;
  onCancel(): void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => ref.current?.showModal(), []);
  return (
    <dialog
      ref={ref}
      onCancel={props.onCancel}
      className="m-auto w-[min(28rem,calc(100vw-2rem))] rounded-xl border border-border bg-card p-5 text-foreground shadow-2xl backdrop:bg-black/70"
    >
      <h3 className="font-bold">{props.title}</h3>
      <div className="mt-2 text-sm text-muted-foreground">{props.children}</div>
      <div className="mt-5 flex justify-end gap-2">
        <Button onClick={props.onCancel}>Batal</Button>
        <Button variant="danger" onClick={props.onConfirm}>{props.confirmLabel}</Button>
      </div>
    </dialog>
  );
}
