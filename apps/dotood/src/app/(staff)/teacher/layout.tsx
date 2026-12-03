/**
 * The teacher's own pages. The empty marker opens the sidebar column in the shell before the sidebar itself has streamed in
 * (the `sidebar:` variant in globals.css), so the page does not move. Roles are checked by each page.
 */
export default function TeacherLayout({ children }: LayoutProps<"/teacher">) {
  return (
    <>
      <span data-sidebar className="sr-only" />
      {children}
    </>
  );
}
