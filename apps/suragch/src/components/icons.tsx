import type { ReactNode, SVGProps } from "react";

export type IconProps = SVGProps<SVGSVGElement>;
export type Icon = (props: IconProps) => ReactNode;

// The portal's own icons: one solid shape per section, the same in the menu and on the section's cards.
const solid = (shape: ReactNode): Icon =>
  function SolidIcon(props) {
    return (
      <svg aria-hidden viewBox="0 0 24 24" fill="currentColor" fillRule="evenodd" {...props}>
        {shape}
      </svg>
    );
  };

export const HomeIcon = solid(
  <path
    d={
      "M13.6 3.2a2.6 2.6 0 0 0-3.2 0L4 8.2c-.6.5-1 1.3-1 2.1V18a3 3 0 0 0 3 3h12a3 3 0 0 0 3-3v-7.7c0-.8-.4-1.6-1-2.1l-6.4-5Z" +
      "M12 13.2a2.4 2.4 0 0 0-2.4 2.4V21h4.8v-5.4a2.4 2.4 0 0 0-2.4-2.4Z"
    }
  />,
);

export const WordsIcon = solid(
  <path
    d={
      "M11.1 6.3C9.3 5 7 4.3 4.2 4.3c-.7 0-1.2.5-1.2 1.2v11.6c0 .7.5 1.2 1.2 1.2 2.7 0 5 .7 6.9 2V6.3Z" +
      "M12.9 6.3c1.8-1.3 4.1-2 6.9-2 .7 0 1.2.5 1.2 1.2v11.6c0 .7-.5 1.2-1.2 1.2-2.7 0-5 .7-6.9 2V6.3Z"
    }
  />,
);

export const HomeworkIcon = solid(
  <path
    d={
      "M9 2.5h6a1.5 1.5 0 0 1 1.5 1.3h.5a3 3 0 0 1 3 3V18.5a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V6.8a3 3 0 0 1 3-3h.5A1.5 1.5 0 0 1 9 2.5Z" +
      "M8.4 9.5a.9.9 0 0 0 0 1.8h7.2a.9.9 0 0 0 0-1.8H8.4ZM8.4 14a.9.9 0 0 0 0 1.8h4.2a.9.9 0 0 0 0-1.8H8.4Z"
    }
  />,
);

export const CalendarIcon = solid(
  <path
    d={
      "M7.5 2.5a1 1 0 0 1 1 1v.9h7v-.9a1 1 0 1 1 2 0v.9H18a3 3 0 0 1 3 3v.9H3v-.9a3 3 0 0 1 3-3h.5v-.9a1 1 0 0 1 1-1Z" +
      "M3 10.2h18V18.5a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3v-8.3ZM15.8 14.6a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3Z"
    }
  />,
);

export const ProgressIcon = solid(
  <>
    <rect x="3" y="12.5" width="4.8" height="8.5" rx="1.7" />
    <rect x="9.6" y="7.5" width="4.8" height="13.5" rx="1.7" />
    <rect x="16.2" y="3" width="4.8" height="18" rx="1.7" />
  </>,
);

export const MedalIcon = solid(
  <>
    <circle cx="12" cy="8.8" r="6.3" />
    <path d="M7.9 15.6a8 8 0 0 0 8.2 0l1.1 5.2c.1.6-.5 1.1-1 .8L12 19.7l-4.2 1.9c-.5.3-1.1-.2-1-.8l1.1-5.2Z" />
  </>,
);

export const RequestIcon = solid(
  <path
    d={
      "M6 3.5h12a3.5 3.5 0 0 1 3.5 3.5v7a3.5 3.5 0 0 1-3.5 3.5h-5l-4 3.2c-.6.5-1.6.1-1.6-.8v-2.4H6A3.5 3.5 0 0 1 2.5 14V7A3.5 3.5 0 0 1 6 3.5Z" +
      "M7.9 7.5a.9.9 0 0 0 0 1.8h8.2a.9.9 0 0 0 0-1.8H7.9ZM7.9 11.5a.9.9 0 0 0 0 1.8h5a.9.9 0 0 0 0-1.8h-5Z"
    }
  />,
);

export const PersonIcon = solid(
  <>
    <circle cx="12" cy="7.8" r="4.6" />
    <path d="M3.8 19c0-3.2 3.7-5.2 8.2-5.2s8.2 2 8.2 5.2c0 1.3-1 2.3-2.3 2.3H6.1A2.3 2.3 0 0 1 3.8 19Z" />
  </>,
);

/** A lesson: a graduate's cap. */
export const LessonIcon = solid(
  <path
    d={
      "M11.2 3.2 2.6 7.1c-.8.4-.8 1.5 0 1.9l8.6 3.9c.5.2 1.1.2 1.6 0l8.6-3.9c.8-.4.8-1.5 0-1.9l-8.6-3.9c-.5-.2-1.1-.2-1.6 0Z" +
      "M5.5 12.2v4.1c0 .6.3 1.2.9 1.5 3.5 2.2 7.7 2.2 11.2 0 .6-.3.9-.9.9-1.5v-4.1l-4.9 2.2c-1 .5-2.2.5-3.2 0l-4.9-2.2Z"
    }
  />,
);
