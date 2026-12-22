import { useEffect, useState } from 'react';
import { AccountView } from './components/AccountView';
import { AuthProvider } from './components/AuthContext';
import { BlogView } from './components/BlogView';
import { BookingView } from './components/BookingView';
import { DashboardView } from './components/DashboardView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { HomeView } from './components/HomeView';
import { LiveChatWidget } from './components/LiveChatWidget';
import type { AppView } from './lib/types';

const VALID_VIEWS: readonly AppView[] = ['home', 'book', 'blog', 'dashboard', 'account'];

function getViewFromHash(): AppView {
  const hash = window.location.hash.replace('#', '') as AppView;
  return VALID_VIEWS.includes(hash) ? hash : 'home';
}

function StudioShell() {
  const [activeView, setActiveView] = useState<AppView>(getViewFromHash);
  const [selectedServiceId, setSelectedServiceId] = useState<string | undefined>(undefined);
  const [chatOpen, setChatOpen] = useState(false);

  useEffect(() => {
    const onHashChange = () => setActiveView(getViewFromHash());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigate = (view: AppView) => {
    setActiveView(view);
    window.location.hash = view === 'home' ? '' : view;
  };

  const handleBookService = (serviceId: string) => {
    setSelectedServiceId(serviceId);
    navigate('book');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F9F8F6] text-[#18181B]">
      <Header activeView={activeView} onNavigate={navigate} />

      <main className="flex-1">
        {activeView === 'home' && (
          <HomeView
            onNavigate={navigate}
            onBookService={handleBookService}
            onOpenChat={() => setChatOpen(true)}
          />
        )}
        {activeView === 'book' && (
          <BookingView initialServiceId={selectedServiceId} onNavigate={navigate} />
        )}
        {activeView === 'blog' && <BlogView />}
        {activeView === 'dashboard' && <DashboardView />}
        {activeView === 'account' && (
          <AccountView onNavigate={navigate} onOpenChat={() => setChatOpen(true)} />
        )}
      </main>

      <Footer onNavigate={navigate} />
      <LiveChatWidget open={chatOpen} onToggle={setChatOpen} />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <StudioShell />
      </AuthProvider>
    </ErrorBoundary>
  );
}
