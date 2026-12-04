/**
 * The engineer's console. The empty marker gives the shell its wide sidebar and dark screen (`data-console` in globals.css) before the
 * sidebar itself has streamed in, so the page neither moves nor changes colour. Roles are checked by each page.
 */
export default function SystemLayout({ children }: LayoutProps<"/system">) {
  return (
    <>
      <span data-console className="sr-only" />
      {children}
    </>
  );
}
