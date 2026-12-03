/** The academy mark and name for the portal's sign-in pages. */
export function Brand() {
  return (
    <div className="flex items-center gap-3">
      <span aria-hidden className="grid size-11 place-items-center rounded-2xl bg-accent text-[20px] font-bold text-white">
        E
      </span>
      <span className="leading-tight">
        <span className="block text-[15px] font-semibold text-ink">Англи Хэлний Академи</span>
        <span className="block text-[13px] text-ink-muted">Сурагчийн портал</span>
      </span>
    </div>
  );
}
