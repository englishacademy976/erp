/**
 * The director's area. The empty marker gives the shell its wide sidebar (`data-director` in globals.css) before the sidebar itself
 * has streamed in, so the page does not move. Roles are checked by each page.
 */
export default function DirectorLayout({ children }: LayoutProps<"/director">) {
  return (
    <>
      <span data-director className="sr-only" />
      {children}
    </>
  );
}
