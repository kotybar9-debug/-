import { useCallback, useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import {
  type CategorySlug,
  type NotificationItem,
  type PublicTechnician,
  type ServiceCategory,
  type UserProfile,
} from './lib/types.ts';
import { apiFetch, setSessionToken } from './lib/api.ts';
import { Navbar, type AppView } from './components/Navbar.tsx';
import { DemoBar } from './components/DemoBar.tsx';
import { HomePage } from './components/HomePage.tsx';
import { AuthPages } from './components/AuthPages.tsx';
import { RequestFormPage } from './components/RequestFormPage.tsx';
import { RequestDetailView } from './components/RequestDetailView.tsx';
import { CustomerDashboard } from './components/CustomerDashboard.tsx';
import { TechnicianDashboard } from './components/TechnicianDashboard.tsx';
import { AdminDashboard } from './components/AdminDashboard.tsx';
import { TechnicianProfileModal } from './components/TechnicianProfileModal.tsx';
import { NotificationsPanel } from './components/NotificationsPanel.tsx';
import {
  MobileBottomNav,
  type CustomerSection,
  type TechnicianSection,
} from './components/MobileBottomNav.tsx';

interface HomeOverviewData {
  categories: ServiceCategory[];
  featuredTechnicians: PublicTechnician[];
  testimonials: Array<{
    id: number;
    rating: number;
    comment: string;
    createdAt: string;
    customerName: string;
    accountType: string;
    companyName: string | null;
    isDemo: boolean;
  }>;
  stats: {
    approvedTechnicians: number;
    completedRequests: number;
    registeredCustomers: number;
  };
}

export default function App() {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [activeView, setActiveView] = useState<AppView>('home');
  const [customerSection, setCustomerSection] = useState<CustomerSection>('home');
  const [technicianSection, setTechnicianSection] = useState<TechnicianSection>('home');
  const [selectedRequestId, setSelectedRequestId] = useState<number | null>(null);
  const [requestInitialCategory, setRequestInitialCategory] = useState<CategorySlug>('plumbing');
  const [viewTechId, setViewTechId] = useState<number | null>(null);

  const [overview, setOverview] = useState<HomeOverviewData | null>(null);
  const [overviewLoading, setOverviewLoading] = useState(true);

  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [notifOpen, setNotifOpen] = useState(false);

  const [demoLoadingKey, setDemoLoadingKey] = useState<string | null>(null);
  const [globalError, setGlobalError] = useState('');

  const loadOverview = useCallback(async () => {
    setOverviewLoading(true);
    try {
      const res = await fetch('/api/public/overview');
      if (res.ok) {
        const data = await res.json();
        setOverview(data);
      }
    } catch {
      // handled gracefully by fallback categories
    } finally {
      setOverviewLoading(false);
    }
  }, []);

  const loadNotifications = useCallback(async () => {
    try {
      const res = await apiFetch('/api/notifications');
      if (res.ok) {
        const data = await res.json();
        setNotifications(data.notifications || []);
        setUnreadNotifications(data.unreadCount || 0);
      }
    } catch {
      // ignore if unauthenticated
    }
  }, []);

  useEffect(() => {
    loadOverview();
    (async () => {
      try {
        const res = await apiFetch('/api/auth/me');
        if (res.ok) {
          const data = await res.json();
          if (data.user) {
            setUser(data.user);
          }
        }
      } catch {
        // stay unauthenticated
      } finally {
        setAuthLoading(false);
      }
    })();
  }, [loadOverview]);

  useEffect(() => {
    if (user) {
      loadNotifications();
    } else {
      setNotifications([]);
      setUnreadNotifications(0);
    }
  }, [user, loadNotifications]);

  const navigate = useCallback((view: AppView, sectionId?: string) => {
    setActiveView(view);
    setGlobalError('');
    if (view === 'home' && sectionId) {
      setTimeout(() => {
        const el = document.getElementById(sectionId);
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  const handleRequestService = (category?: CategorySlug) => {
    if (category) setRequestInitialCategory(category);
    navigate('new-request');
  };

  const handleSelectCustomerSection = (section: CustomerSection) => {
    setCustomerSection(section);
    navigate('dashboard');
  };

  const handleSelectTechnicianSection = (section: TechnicianSection) => {
    setTechnicianSection(section);
    navigate('dashboard');
  };

  const handleAuthSuccess = (authedUser: UserProfile) => {
    setUser(authedUser);
    setCustomerSection('home');
    setTechnicianSection('home');
    setGlobalError('');
    navigate('dashboard');
    loadOverview();
  };

  const handleSwitchDemo = async (
    accountKey: 'customer' | 'business' | 'plumber' | 'ac' | 'admin',
  ) => {
    setDemoLoadingKey(accountKey);
    setGlobalError('');
    try {
      const res = await fetch('/api/auth/demo-session', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'SAYANATI-Client',
        },
        credentials: 'include',
        body: JSON.stringify({ accountKey }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'تعذر تشغيل الحساب التجريبي.');
      setSessionToken(data.token);
      setUser(data.user);
      setCustomerSection('home');
      setTechnicianSection('home');
      setSelectedRequestId(null);
      navigate('dashboard');
      loadOverview();
    } catch (err) {
      setGlobalError(err instanceof Error ? err.message : 'تعذر تبديل الحساب التجريبي.');
    } finally {
      setDemoLoadingKey(null);
    }
  };

  const handleLogout = async () => {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore
    }
    setSessionToken(null);
    setUser(null);
    setCustomerSection('home');
    setTechnicianSection('home');
    setSelectedRequestId(null);
    navigate('home');
  };

  const handleOpenRequest = (requestId: number) => {
    setSelectedRequestId(requestId);
    navigate('request-detail');
  };

  const handleMarkAllRead = async () => {
    try {
      await apiFetch('/api/notifications/read-all', { method: 'POST' });
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadNotifications(0);
    } catch {
      // ignore
    }
  };

  const handleSelectNotification = async (notif: NotificationItem) => {
    setNotifOpen(false);
    if (!notif.isRead) {
      try {
        await apiFetch(`/api/notifications/${notif.id}/read`, { method: 'PATCH' });
        setNotifications((prev) =>
          prev.map((n) => (n.id === notif.id ? { ...n, isRead: true } : n)),
        );
        setUnreadNotifications((c) => Math.max(0, c - 1));
      } catch {
        // ignore
      }
    }
    if (notif.relatedRequestId) {
      handleOpenRequest(notif.relatedRequestId);
    } else {
      navigate('dashboard');
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#F7F8FA] flex flex-col items-center justify-center gap-3 text-[#142B45]">
        <Loader2 className="h-7 w-7 animate-spin text-[#1769AA]" />
        <p className="font-display font-bold text-sm">جاري تجهيز صيانتي...</p>
      </div>
    );
  }

  return (
    <div dir="rtl" className="min-h-screen flex flex-col bg-[#F7F8FA] text-[#172B3A]">
      <DemoBar
        currentUser={user}
        loadingKey={demoLoadingKey}
        onSwitchDemo={handleSwitchDemo}
      />

      <Navbar
        user={user}
        activeView={activeView}
        customerSection={customerSection}
        technicianSection={technicianSection}
        unreadNotifications={unreadNotifications}
        onNavigate={navigate}
        onSelectCustomerSection={handleSelectCustomerSection}
        onSelectTechnicianSection={handleSelectTechnicianSection}
        onOpenNotifications={() => {
          loadNotifications();
          setNotifOpen(true);
        }}
        onLogout={handleLogout}
      />

      {globalError && (
        <div className="max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-4">
          <div className="p-3.5 rounded-xl bg-rose-50/80 text-rose-800 text-sm border border-rose-200/80">
            {globalError}
          </div>
        </div>
      )}

      <main className={`flex-1 ${user && user.role !== 'admin' ? 'pb-16 md:pb-0' : ''}`}>
        {activeView === 'home' && (
          <HomePage
            overview={overview}
            loading={overviewLoading}
            onRequestService={handleRequestService}
            onNavigate={navigate}
            onViewTechnician={(id) => setViewTechId(id)}
          />
        )}

        {(activeView === 'login' ||
          activeView === 'register-customer' ||
          activeView === 'register-technician') && (
          <AuthPages
            mode={activeView}
            onNavigate={navigate}
            onAuthSuccess={handleAuthSuccess}
          />
        )}

        {activeView === 'new-request' && (
          <RequestFormPage
            user={user}
            initialCategory={requestInitialCategory}
            onCancel={() => navigate(user ? 'dashboard' : 'home')}
            onRequireLogin={() => navigate('register-customer')}
            onCreated={(id) => {
              loadNotifications();
              handleOpenRequest(id);
            }}
          />
        )}

        {activeView === 'request-detail' && selectedRequestId && user && (
          <RequestDetailView
            requestId={selectedRequestId}
            user={user}
            onBack={() => navigate('dashboard')}
            onViewTechnician={(id) => setViewTechId(id)}
            onRefreshNotifications={loadNotifications}
          />
        )}

        {activeView === 'dashboard' && user && (
          <>
            {user.role === 'customer' && (
              <CustomerDashboard
                user={user}
                section={customerSection}
                unreadNotifications={unreadNotifications}
                onChangeSection={setCustomerSection}
                onNewRequest={handleRequestService}
                onOpenRequest={handleOpenRequest}
                onOpenNotifications={() => {
                  loadNotifications();
                  setNotifOpen(true);
                }}
                onProfileUpdated={(u) => setUser(u)}
                onLogout={handleLogout}
              />
            )}
            {user.role === 'technician' && (
              <TechnicianDashboard
                user={user}
                section={technicianSection}
                onChangeSection={setTechnicianSection}
                onOpenRequest={handleOpenRequest}
                onProfileUpdated={(u) => setUser(u)}
                onLogout={handleLogout}
              />
            )}
            {user.role === 'admin' && (
              <AdminDashboard user={user} onOpenRequest={handleOpenRequest} />
            )}
          </>
        )}

        {activeView === 'dashboard' && !user && (
          <AuthPages
            mode="login"
            onNavigate={navigate}
            onAuthSuccess={handleAuthSuccess}
          />
        )}
      </main>

      {user && (user.role === 'customer' || user.role === 'technician') && (
        <MobileBottomNav
          role={user.role}
          activeSection={
            activeView === 'dashboard'
              ? user.role === 'customer'
                ? customerSection
                : technicianSection
              : ''
          }
          unreadNotifications={unreadNotifications}
          onSelectCustomerSection={handleSelectCustomerSection}
          onSelectTechnicianSection={handleSelectTechnicianSection}
          onOpenNotifications={() => {
            loadNotifications();
            setNotifOpen(true);
          }}
        />
      )}

      <TechnicianProfileModal
        technicianId={viewTechId}
        onClose={() => setViewTechId(null)}
      />

      <NotificationsPanel
        open={notifOpen}
        notifications={notifications}
        onClose={() => setNotifOpen(false)}
        onMarkAllRead={handleMarkAllRead}
        onSelectNotification={handleSelectNotification}
      />
    </div>
  );
}
