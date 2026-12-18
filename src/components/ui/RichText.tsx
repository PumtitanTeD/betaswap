import { Fragment } from 'react';
import { Link } from 'react-router-dom';

/**
 * Renders user text safely: everything is a React text node (no innerHTML) and
 * `@handle` tokens become local profile links. URL schemes are never inferred
 * from message text.
 */
export function RichText({ text, className }: { text: string; className?: string }) {
  const parts = text.split(/(@[a-z0-9_]{2,32})/gi);
  return (
    <span className={className}>
      {parts.map((part, index) =>
        /^@[a-z0-9_]{2,32}$/i.test(part) ? (
          <Link
            key={`${part}-${index}`}
            to={`/users/${part.slice(1).toLowerCase()}`}
            className="rounded bg-brand-soft px-0.5 font-medium text-brand-ink hover:underline"
          >
            {part}
          </Link>
        ) : (
          <Fragment key={index}>{part}</Fragment>
        ),
      )}
    </span>
  );
}
