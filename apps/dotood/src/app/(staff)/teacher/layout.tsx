/**
 * The teacher's own pages. The empty marker gives the page their look (`data-teacher` in globals.css) before the rail has
 * streamed in, so nothing moves. Roles are checked by each page.
 */
export default function TeacherLayout({ children }: LayoutProps<"/teacher">) {
  return (
    <>
      <span data-teacher className="sr-only" />
      {children}
    </>
  );
}
