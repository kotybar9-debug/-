import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { useSiyanatiStore, type CreateOrderInput } from './siyanati/useSiyanatiStore.ts';
import type {
  AppNotification,
  ClientType,
  MainTab,
  ServiceId,
  ServiceOrder,
  StoreCategoryId,
  TechnicianProfile,
} from './siyanati/types.ts';
import { TopHeader } from './components/siyanati/TopHeader.tsx';
import { HomeView } from './components/siyanati/HomeView.tsx';
import { ServiceRequestModal } from './components/siyanati/ServiceRequestModal.tsx';
import { DispatchOffersView } from './components/siyanati/DispatchOffersView.tsx';
import { OrdersView } from './components/siyanati/OrdersView.tsx';
import { B2BDashboardView } from './components/siyanati/B2BDashboardView.tsx';
import { StoresMarketplaceView } from './components/siyanati/StoresMarketplaceView.tsx';
import { TechniciansDirectoryView } from './components/siyanati/TechniciansDirectoryView.tsx';
import { TechnicianModeView } from './components/siyanati/TechnicianModeView.tsx';
import { AdminDashboardView } from './components/siyanati/AdminDashboardView.tsx';
import { AuthModal } from './components/siyanati/AuthModal.tsx';
import { MenuDrawer } from './components/siyanati/MenuDrawer.tsx';
import { NotificationsDrawer } from './components/siyanati/NotificationsDrawer.tsx';
import { BottomNav } from './components/siyanati/BottomNav.tsx';
import { InvoiceModal } from './components/siyanati/InvoiceModal.tsx';
import { OfflineIndicator } from './components/siyanati/PWAInstallButton.tsx';

export default function App() {
  const store = useSiyanatiStore();

  const [activeTab, setActiveTab] = useState<MainTab>('home');
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [storeCategory, setStoreCategory] = useState<StoreCategoryId | 'all'>('all');

  const [requestModalOpen, setRequestModalOpen] = useState(false);
  const [reqInitService, setReqInitService] = useState<ServiceId>('plumbing');
  const [reqInitClientType, setReqInitClientType] = useState<ClientType>('individual');
  const [reqInitBizLocId, setReqInitBizLocId] = useState<string | undefined>(undefined);
  const [reqPrefTechName, setReqPrefTechName] = useState<string | undefined>(undefined);

  const [menuOpen, setMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [authInitMode, setAuthInitMode] = useState<'login' | 'signup'>('login');
  const [authInitRole, setAuthInitRole] = useState<'client' | 'technician'>('client');
  const [invoiceOrder, setInvoiceOrder] = useState<ServiceOrder | null>(null);
  const [toastMsg, setToastMsg] = useState('');
  const [gmpQuotaExceeded, setGmpQuotaExceeded] = useState(false);

  const openAuthModal = (
    mode: 'login' | 'signup' = 'login',
    role: 'client' | 'technician' = 'client',
  ) => {
    setAuthInitMode(mode);
    setAuthInitRole(role);
    setAuthOpen(true);
  };

  useEffect(() => {
    const handleQuotaExceeded = () => setGmpQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handleQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', handleQuotaExceeded);
  }, []);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
  }, []);

  useEffect(() => {
    if (!toastMsg) return;
    const t = window.setTimeout(() => setToastMsg(''), 3200);
    return () => window.clearTimeout(t);
  }, [toastMsg]);

  const openRequestFlow = (opts?: {
    serviceId?: ServiceId;
    clientType?: ClientType;
    businessLocationId?: string;
    preferredTechnicianName?: string;
  }) => {
    if (!store.pricingSettings.acceptingOrders) {
      showToast('تم إيقاف استقبال الطلبات الجديدة مؤقتاً من إدارة التطبيق');
      return;
    }
    setReqInitService(opts?.serviceId ?? 'plumbing');
    setReqInitClientType(opts?.clientType ?? 'individual');
    setReqInitBizLocId(opts?.businessLocationId);
    setReqPrefTechName(opts?.preferredTechnicianName);
    setRequestModalOpen(true);
  };

  const handleSubmitOrder = (input: CreateOrderInput) => {
    const created = store.createServiceOrder(input);
    setRequestModalOpen(false);
    setSelectedOrderId(created.id);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    showToast(`تم إرسال طلب الصيانة (${created.orderNumber}) بنجاح`);
  };

  const handleSelectNotification = (notif: AppNotification) => {
    store.markNotificationRead(notif.id);
    setNotifOpen(false);
    if (notif.relatedOrderId) {
      store.setRole('client');
      setSelectedOrderId(notif.relatedOrderId);
    }
  };

  const handleHireTechnician = (tech: TechnicianProfile) => {
    openRequestFlow({
      serviceId: tech.serviceId,
      preferredTechnicianName: tech.nameAr,
    });
  };

  const goTab = (tab: MainTab) => {
    setSelectedOrderId(null);
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const selectedOrder = selectedOrderId
    ? store.orders.find((o) => o.id === selectedOrderId) ?? null
    : null;

  return (
    <div dir="rtl" className="min-h-screen bg-[#FBF8F9] text-[#241016] flex flex-col">
      {gmpQuotaExceeded && (
        <div
          dir="ltr"
          className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm"
        >
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}
      <TopHeader
        role={store.role}
        unreadCount={store.unreadCount}
        currentUser={store.currentUser}
        services={store.enabledServices}
        technicians={store.approvedTechnicians}
        onOpenMenu={() => setMenuOpen(true)}
        onOpenAuth={() => openAuthModal('login', store.role === 'technician' ? 'technician' : 'client')}
        onOpenNotifications={() => setNotifOpen(true)}
        onSelectService={(serviceId) => openRequestFlow({ serviceId })}
        onSelectTechnician={handleHireTechnician}
        onSelectStoreCategory={(catId) => {
          store.setRole('client');
          setStoreCategory(catId);
          goTab('stores');
        }}
        onGoHome={() => {
          store.setRole('client');
          goTab('home');
        }}
      />

      <main className="flex-1">
        {store.role === 'admin' ? (
          <AdminDashboardView
            services={store.services}
            technicians={store.technicians}
            users={store.users}
            orders={store.orders}
            pricingSettings={store.pricingSettings}
            onUpdateService={store.updateServiceConfig}
            onUpdatePricing={store.updatePricingSettings}
            onSetTechApproval={store.setTechnicianApproval}
            onToggleUserStatus={store.toggleUserStatus}
            onUpdateOrderStatus={store.updateOrderStatus}
            onOpenInvoice={(ord) => setInvoiceOrder(ord)}
            onExitAdmin={() => {
              store.setRole('client');
              goTab('home');
            }}
            onToast={showToast}
          />
        ) : store.role === 'technician' ? (
          <TechnicianModeView
            orders={store.orders}
            available={store.techAvailable}
            onToggleAvailable={store.toggleTechAvailable}
            onAcceptRequest={store.technicianAcceptRequest}
            onUpdateStatus={store.updateOrderStatus}
            onSwitchBackToClient={() => {
              store.setRole('client');
              goTab('home');
            }}
            onToast={showToast}
          />
        ) : selectedOrder ? (
          <DispatchOffersView
            order={selectedOrder}
            onBack={() => setSelectedOrderId(null)}
            onAcceptOffer={(orderId, offer) => {
              store.acceptOffer(orderId, offer);
              showToast(`تم قبول عرض ${offer.technicianName} — يمكنك الآن تتبع الطلب`);
            }}
            onAdvanceStatus={(orderId, nextStatus) => {
              store.updateOrderStatus(orderId, nextStatus);
              showToast('تم تحديث حالة الطلب بنجاح');
            }}
            onOpenInvoice={(ord) => setInvoiceOrder(ord)}
            onRateOrder={store.rateOrder}
            onToast={showToast}
          />
        ) : activeTab === 'home' ? (
          <HomeView
            activeOrders={store.activeOrders}
            slaEnabled={store.slaEnabled}
            services={store.enabledServices}
            technicians={store.approvedTechnicians}
            acceptingOrders={store.pricingSettings.acceptingOrders}
            onOrderNow={(serviceId) => openRequestFlow({ serviceId })}
            onOpenTechnicians={() => goTab('technicians')}
            onOpenStores={(catId) => {
              setStoreCategory(catId ?? 'all');
              goTab('stores');
            }}
            onOpenB2B={() => goTab('b2b')}
            onOpenOrderTracking={(orderId) => {
              setSelectedOrderId(orderId);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onSelectTechnician={handleHireTechnician}
          />
        ) : activeTab === 'orders' ? (
          <OrdersView
            activeOrders={store.activeOrders}
            historyOrders={store.historyOrders}
            storeOrders={store.storeOrders}
            onOpenTracking={(orderId) => {
              setSelectedOrderId(orderId);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onOpenInvoice={(ord) => setInvoiceOrder(ord)}
            onNewRequest={() => openRequestFlow()}
          />
        ) : activeTab === 'b2b' ? (
          <B2BDashboardView
            locations={store.locations}
            orders={store.orders}
            slaEnabled={store.slaEnabled}
            onToggleSla={store.toggleSla}
            onAddLocation={store.addBusinessLocation}
            onRemoveLocation={store.removeBusinessLocation}
            onRequestForLocation={(locationId) =>
              openRequestFlow({
                clientType: 'business',
                businessLocationId: locationId,
              })
            }
            onBack={() => goTab('home')}
            onToast={showToast}
          />
        ) : activeTab === 'stores' ? (
          <StoresMarketplaceView
            initialCategory={storeCategory}
            cart={store.cart}
            onAddToCart={store.addToCart}
            onUpdateQty={store.updateCartQty}
            onCheckout={store.checkoutCart}
            onBack={() => goTab('home')}
            onToast={showToast}
          />
        ) : (
          <TechniciansDirectoryView
            services={store.enabledServices}
            technicians={store.approvedTechnicians}
            onBack={() => goTab('home')}
            onHireTechnician={handleHireTechnician}
          />
        )}
      </main>

      {store.role !== 'admin' && (
        <BottomNav
          activeTab={activeTab}
          menuOpen={menuOpen}
          activeOrdersCount={store.activeOrders.length}
          onSelectHome={() => {
            store.setRole('client');
            goTab('home');
          }}
          onSelectOrders={() => {
            store.setRole('client');
            goTab('orders');
          }}
          onOpenMenu={() => setMenuOpen(true)}
        />
      )}

      <ServiceRequestModal
        key={`${reqInitService}-${reqInitClientType}-${reqInitBizLocId ?? 'none'}-${reqPrefTechName ?? 'none'}-${requestModalOpen ? '1' : '0'}`}
        open={requestModalOpen}
        initialServiceId={reqInitService}
        initialClientType={reqInitClientType}
        initialBusinessLocationId={reqInitBizLocId}
        preferredTechnicianName={reqPrefTechName}
        businessLocations={store.locations}
        services={store.enabledServices}
        pricingSettings={store.pricingSettings}
        onClose={() => setRequestModalOpen(false)}
        onSubmit={handleSubmitOrder}
      />

      <MenuDrawer
        open={menuOpen}
        role={store.role}
        currentUser={store.currentUser}
        pendingTechsCount={store.pendingTechsCount}
        onClose={() => setMenuOpen(false)}
        onToggleRole={(next) => {
          store.setRole(next);
          setSelectedOrderId(null);
        }}
        onNavigateTab={goTab}
        onOpenAuth={(mode, authRole) => openAuthModal(mode, authRole)}
        onLogout={store.logout}
        onResetDemo={store.resetDemoData}
        onToast={showToast}
      />

      <AuthModal
        key={`${authInitMode}-${authInitRole}-${authOpen ? '1' : '0'}`}
        open={authOpen}
        initialMode={authInitMode}
        initialRole={authInitRole}
        services={store.enabledServices}
        onClose={() => setAuthOpen(false)}
        onLogin={store.loginWithPassword}
        onRegisterClient={store.registerClient}
        onRegisterTechnician={store.registerTechnician}
        onQuickDemoLogin={store.quickDemoLogin}
        onOpenAdminFromPending={() => {
          store.setRole('admin');
          setSelectedOrderId(null);
          showToast('تم فتح لوحة الإدارة لمراجعة طلب الفني');
        }}
        onToast={showToast}
      />

      <NotificationsDrawer
        open={notifOpen}
        notifications={store.notifications}
        onClose={() => setNotifOpen(false)}
        onMarkAllRead={store.markAllNotificationsRead}
        onSelectNotification={handleSelectNotification}
      />

      <InvoiceModal order={invoiceOrder} onClose={() => setInvoiceOrder(null)} />

      <OfflineIndicator />

      {/* Subtle Toast Notification */}
      {toastMsg && (
        <div
          role="status"
          className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 max-w-[92vw] px-4 py-3 rounded-2xl bg-[#4A0714] text-white text-xs sm:text-sm font-bold shadow-xl flex items-center gap-2 animate-slide-up no-print"
        >
          <CheckCircle2 className="h-4 w-4 text-[#F5E6E8] shrink-0" />
          <span className="truncate">{toastMsg}</span>
        </div>
      )}
    </div>
  );
}
