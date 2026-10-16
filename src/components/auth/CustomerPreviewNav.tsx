import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { isCustomerPreviewUser, WAITLIST_MODE } from '@/config/waitlistMode';

/** Visible only to the prelaunch test accounts, using their own signed-in session. */
export default function CustomerPreviewNav() {
  const { user, loading } = useAuth();
  const { pathname } = useLocation();
  if (!WAITLIST_MODE || loading || !isCustomerPreviewUser(user?.email) ||
      !['/admin', '/dashboard', '/shop', '/chat', '/gift', '/waitlist'].includes(pathname)) return null;

  return (
    <nav aria-label="Customer preview" className="fixed bottom-20 right-3 z-40 max-w-[calc(100vw-1.5rem)] rounded-xl border border-orange-300 bg-white p-3 text-slate-900 shadow-lg dark:bg-slate-900 dark:text-white">
      <p className="mb-2 text-xs font-semibold">Customer preview · Waitlist stays on</p>
      <div className="flex flex-wrap gap-3 text-sm">
        {[
          ['/dashboard', 'Dashboard'], ['/chat', 'Chat'], ['/gift', 'Gifts'],
          ...(user?.email?.trim().toLowerCase() === 'kipmilton71@gmail.com' ? [['/admin', 'Admin']] : []),
        ].map(([to, label]) => (
          <Link key={to} to={to} aria-current={pathname === to ? 'page' : undefined}
            className="rounded px-1 underline underline-offset-4 hover:text-orange-600 focus-visible:outline focus-visible:outline-2">
            {label}
          </Link>
        ))}
      </div>
    </nav>
  );
}
