'use client';

import { useFormStatus } from 'react-dom';

/** Shows that the form is being sent, and stops a second tap while the network is slow. */
export function SubmitButton({ children, pendingText, className = 'button button-primary' }: {
  children: React.ReactNode;
  pendingText: string;
  className?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button className={className} type="submit" disabled={pending} aria-busy={pending}>
      {pending ? pendingText : children}
    </button>
  );
}
