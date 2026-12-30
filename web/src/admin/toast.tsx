import { create } from 'zustand';

interface Toast {
  id: number;
  kind: 'success' | 'error';
  title: string;
  detail?: string;
}

const useToasts = create<{ items: Toast[] }>(() => ({ items: [] }));
let nextId = 1;

function push(kind: Toast['kind'], title: string, detail?: string) {
  const id = nextId++;
  useToasts.setState(({ items }) => ({ items: [...items.slice(-3), { id, kind, title, detail }] }));
  setTimeout(
    () => useToasts.setState(({ items }) => ({ items: items.filter((t) => t.id !== id) })),
    kind === 'error' ? 12000 : 3000,
  );
}

export const toast = {
  success: (title: string, detail?: string) => push('success', title, detail),
  error: (title: string, detail?: string) => push('error', title, detail),
};

/** Runs an action and shows the server's message if it fails. */
export async function attempt(action: () => Promise<unknown>, done?: string): Promise<boolean> {
  try {
    await action();
    if (done) toast.success(done);
    return true;
  } catch (error) {
    toast.error('Gagal', error instanceof Error ? error.message : String(error));
    return false;
  }
}

export function Toasts() {
  const items = useToasts((s) => s.items);
  return (
    <div className="fixed right-4 bottom-4 z-[100] grid w-80 gap-2" role="status">
      {items.map((t) => (
        <div
          key={t.id}
          className={`rounded-lg border bg-card p-3 text-sm shadow-xl ${
            t.kind === 'error' ? 'border-destructive' : 'border-emerald-600'
          }`}
        >
          <p className="font-bold">{t.title}</p>
          {t.detail && <p className="mt-0.5 break-words text-xs whitespace-pre-line text-muted-foreground">{t.detail}</p>}
        </div>
      ))}
    </div>
  );
}
