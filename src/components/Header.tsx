import { useState } from 'react';
import { Menu, X } from 'lucide-react';
import type { AppView } from '../lib/types';
import { useAuth } from './AuthContext';

interface HeaderProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
}

const NAV_ITEMS: readonly { id: AppView; label: string }[] = [
  { id: 'home', label: 'Studio' },
  { id: 'book', label: 'Book' },
  { id: 'blog', label: 'Blog' },
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'account', label: 'Account' },
];

function BrandLogoMark() {
  return (
    <svg
      width="32"
      height="32"
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect x="0.75" y="0.75" width="34.5" height="34.5" fill="#18181B" stroke="#7C5A3B" strokeWidth="1.5" />
      <path d="M9.5 28V16.5C9.5 11.8056 13.3056 8 18 8C22.6944 8 26.5 11.8056 26.5 16.5V28" stroke="#F9F8F6" strokeWidth="1.25" strokeOpacity="0.4" />
      <path d="M12.5 13.5H23.5M18 13.5V25.5" stroke="#F9F8F6" strokeWidth="1.75" strokeLinecap="square" />
      <circle cx="18" cy="28" r="1.25" fill="#7C5A3B" />
    </svg>
  );
}

export function Header({ activeView, onNavigate }: HeaderProps) {
  const { user, profile, signingIn, signInWithGoogle, signOut } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const go = (view: AppView) => {
    onNavigate(view);
    setMobileOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const firstName = (profile?.displayName || user?.displayName || user?.email?.split('@')[0] || 'Account').split(' ')[0];
  const initial = firstName.charAt(0).toUpperCase();

  const handleAuthClick = async () => {
    if (user) {
      go('account');
      return;
    }
    const signedIn = await signInWithGoogle();
    if (signedIn) {
      setMobileOpen(false);
    }
  };

  return (
    <header className="sticky top-0 z-40 bg-[#F9F8F6]/95 backdrop-blur-sm border-b border-[#E4E0D8]">
      <div className="max-w-[1200px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Brand Logo Mark + Wordmark */}
        <button
          type="button"
          onClick={() => go('home')}
          className="inline-flex items-center gap-3 whitespace-nowrap shrink-0 cursor-pointer group"
        >
          <BrandLogoMark />
          <span className="font-display text-2xl font-semibold tracking-tight text-[#18181B] group-hover:text-[#7C5A3B] transition-colors">
            Thato Hair Salon
          </span>
        </button>

        {/* Zone 2: 5 concise single-line navigation links */}
        <nav className="hidden md:flex items-center gap-7" aria-label="Primary navigation">
          {NAV_ITEMS.map((item) => {
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => go(item.id)}
                className={`text-sm font-medium whitespace-nowrap shrink-0 py-1 border-b transition-colors cursor-pointer ${
                  active
                    ? 'text-[#18181B] border-[#7C5A3B]'
                    : 'text-[#52525B] border-transparent hover:text-[#18181B] hover:border-[#E4E0D8]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Sign up / Log in button next to menu bar */}
        <div className="hidden md:flex items-center shrink-0">
          {user ? (
            <button
              type="button"
              onClick={() => go('account')}
              className="inline-flex items-center gap-2.5 px-3.5 py-1.5 text-xs font-semibold tracking-wide text-[#18181B] bg-white border border-[#E4E0D8] hover:border-[#7C5A3B] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={firstName}
                  referrerPolicy="no-referrer"
                  className="w-5 h-5 object-cover"
                />
              ) : (
                <span className="w-5 h-5 bg-[#18181B] text-white inline-flex items-center justify-center text-[11px] font-semibold">
                  {initial}
                </span>
              )}
              <span className="max-w-[110px] truncate">{firstName}</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={signingIn}
              onClick={() => void handleAuthClick()}
              className="px-5 py-2 text-xs font-semibold tracking-wide text-white bg-[#18181B] hover:bg-[#7C5A3B] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {signingIn ? 'Signing in...' : 'Sign up / Log in'}
            </button>
          )}
        </div>

        {/* Mobile Auth + Menu trigger */}
        <div className="md:hidden flex items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={signingIn}
            onClick={() => void handleAuthClick()}
            className={`px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              user
                ? 'bg-white border border-[#E4E0D8] text-[#18181B]'
                : 'bg-[#18181B] text-white hover:bg-[#7C5A3B] disabled:opacity-50'
            }`}
          >
            {user ? firstName : signingIn ? 'Signing in...' : 'Log in'}
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label="Toggle navigation menu"
            aria-expanded={mobileOpen}
            className="p-2 -mr-2 text-[#18181B] hover:text-[#7C5A3B] transition-colors cursor-pointer"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="md:hidden bg-[#F9F8F6] border-b border-[#E4E0D8] px-6 py-4 space-y-1">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => go(item.id)}
              className={`block w-full text-left py-2.5 text-sm font-medium border-b border-[#E4E0D8]/60 last:border-b-0 cursor-pointer ${
                activeView === item.id ? 'text-[#7C5A3B]' : 'text-[#18181B]'
              }`}
            >
              {item.label}
            </button>
          ))}
          <div className="pt-3 mt-2 border-t border-[#E4E0D8]">
            {user ? (
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  void signOut();
                }}
                className="w-full py-2.5 text-sm font-medium text-[#B91C1C] text-left cursor-pointer"
              >
                Sign out
              </button>
            ) : (
              <button
                type="button"
                disabled={signingIn}
                onClick={() => void handleAuthClick()}
                className="w-full py-2.5 text-xs font-semibold bg-[#18181B] text-white hover:bg-[#7C5A3B] transition-colors cursor-pointer"
              >
                {signingIn ? 'Signing in...' : 'Sign up / Log in'}
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
