import { MagnifyingGlass } from "@phosphor-icons/react/dist/ssr";

export function EmptyState({ title, body, action }: { title: string; body: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-[2rem] border border-dashed border-border-strong px-6 py-16 text-center">
      <span className="grid size-12 place-items-center rounded-2xl bg-surface-2 text-fg-muted">
        <MagnifyingGlass size={20} />
      </span>
      <h3 className="mt-4 font-semibold">{title}</h3>
      <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-fg-muted">{body}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
