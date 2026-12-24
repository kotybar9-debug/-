import { useCallback, useEffect, useState } from 'react';
import {
  DEFAULT_PRICING_SETTINGS,
  INITIAL_BUSINESS_LOCATIONS,
  INITIAL_MANAGED_USERS,
  INITIAL_NOTIFICATIONS,
  INITIAL_ORDERS,
  SERVICE_CATEGORIES,
  TECHNICIANS,
  generateOffersForOrder,
} from './mockData.ts';
import {
  generateSaltHex,
  hashPassword,
  isValidUsername,
  normalizeUsername,
  verifyPassword,
} from './authUtils.ts';
import {
  TAX_RATE,
  type AppNotification,
  type AppRole,
  type AuthAccount,
  type BusinessLocation,
  type CartItem,
  type ClientType,
  type EmergencyLevel,
  type ManagedUser,
  type OrderStatus,
  type PlatformPricingSettings,
  type ServiceCategory,
  type ServiceId,
  type ServiceOrder,
  type SessionUser,
  type StoreOrder,
  type StoreProduct,
  type TechApprovalStatus,
  type TechOffer,
  type TechnicianProfile,
} from './types.ts';

const STORAGE_KEY = 'siyanati_burgundy_ye_v2';

interface PersistedState {
  orders: ServiceOrder[];
  locations: BusinessLocation[];
  notifications: AppNotification[];
  cart: CartItem[];
  storeOrders: StoreOrder[];
  slaEnabled: boolean;
  role: AppRole;
  techAvailable: boolean;
  services: ServiceCategory[];
  technicians: TechnicianProfile[];
  users: ManagedUser[];
  pricingSettings: PlatformPricingSettings;
  accounts: AuthAccount[];
}

const DEFAULT_STATE: PersistedState = {
  orders: INITIAL_ORDERS,
  locations: INITIAL_BUSINESS_LOCATIONS,
  notifications: INITIAL_NOTIFICATIONS,
  cart: [],
  storeOrders: [],
  slaEnabled: true,
  role: 'client',
  techAvailable: true,
  services: SERVICE_CATEGORIES.map((s) => ({ ...s, enabled: true })),
  technicians: TECHNICIANS,
  users: INITIAL_MANAGED_USERS,
  pricingSettings: DEFAULT_PRICING_SETTINGS,
  accounts: [],
};

function loadInitialState(): PersistedState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_STATE;
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    const validRole: AppRole =
      parsed.role === 'technician' || parsed.role === 'admin' ? parsed.role : 'client';
    return {
      orders: Array.isArray(parsed.orders) ? parsed.orders : INITIAL_ORDERS,
      locations: Array.isArray(parsed.locations) ? parsed.locations : INITIAL_BUSINESS_LOCATIONS,
      notifications: Array.isArray(parsed.notifications) ? parsed.notifications : INITIAL_NOTIFICATIONS,
      cart: Array.isArray(parsed.cart) ? parsed.cart : [],
      storeOrders: Array.isArray(parsed.storeOrders) ? parsed.storeOrders : [],
      slaEnabled: typeof parsed.slaEnabled === 'boolean' ? parsed.slaEnabled : true,
      role: validRole,
      techAvailable: typeof parsed.techAvailable === 'boolean' ? parsed.techAvailable : true,
      services:
        Array.isArray(parsed.services) && parsed.services.length > 0
          ? parsed.services
          : DEFAULT_STATE.services,
      technicians:
        Array.isArray(parsed.technicians) && parsed.technicians.length > 0
          ? parsed.technicians
          : TECHNICIANS,
      users:
        Array.isArray(parsed.users) && parsed.users.length > 0
          ? parsed.users
          : INITIAL_MANAGED_USERS,
      pricingSettings: parsed.pricingSettings
        ? { ...DEFAULT_PRICING_SETTINGS, ...parsed.pricingSettings }
        : DEFAULT_PRICING_SETTINGS,
      accounts: Array.isArray(parsed.accounts) ? parsed.accounts : [],
    };
  } catch {
    return DEFAULT_STATE;
  }
}

export interface RegisterClientInput {
  nameAr: string;
  username: string;
  phone: string;
  city: string;
  clientType: ClientType;
  password: string;
}

export interface RegisterTechnicianInput {
  nameAr: string;
  username: string;
  phone: string;
  serviceId: ServiceId;
  district: string;
  yearsExperience: number;
  nationalIdRef?: string;
  bio: string;
  documents: string[];
  password: string;
}

export interface AuthResult {
  ok: boolean;
  error?: string;
  pendingApproval?: boolean;
  user?: SessionUser;
}

export interface CreateOrderInput {
  serviceId: ServiceId;
  clientType: ClientType;
  businessLocationId?: string;
  issueType: string;
  emergencyLevel: EmergencyLevel;
  scheduledDate?: string;
  scheduledTime?: string;
  description: string;
  photos: string[];
  locationLabel: string;
  street?: string;
  landmark?: string;
  coordinatesLabel: string;
  preferredTechnicianName?: string;
}

export function useSiyanatiStore() {
  const [state, setState] = useState<PersistedState>(loadInitialState);
  const [currentUser, setCurrentUser] = useState<SessionUser | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore storage quota errors on large base64 images
    }
  }, [state]);

  const addNotification = useCallback((notif: Omit<AppNotification, 'id' | 'read'>) => {
    setState((prev) => ({
      ...prev,
      notifications: [
        {
          ...notif,
          id: `n-${Date.now()}`,
          read: false,
        },
        ...prev.notifications,
      ].slice(0, 20),
    }));
  }, []);

  const createServiceOrder = useCallback(
    (input: CreateOrderInput): ServiceOrder => {
      const service =
        state.services.find((s) => s.id === input.serviceId) ?? state.services[0] ?? SERVICE_CATEGORIES[0];
      const bizLoc = input.businessLocationId
        ? state.locations.find((l) => l.id === input.businessLocationId)
        : undefined;

      const offers = generateOffersForOrder(
        input.serviceId,
        input.emergencyLevel,
        input.clientType,
        state.services,
        state.technicians,
        state.pricingSettings,
      );

      if (input.preferredTechnicianName && offers[0]) {
        offers[0] = {
          ...offers[0],
          technicianName: input.preferredTechnicianName,
          note: 'الفني الذي اخترته متاح وجاهز لتنفيذ طلبك فوراً.',
        };
      }

      const taxRate = (state.pricingSettings?.salesTaxPercent ?? TAX_RATE * 100) / 100;
      const estimated = offers[0]?.price ?? service.basePrice;
      const vat = Number((estimated * taxRate).toFixed(2));
      const num = 2050 + state.orders.length;

      const newOrder: ServiceOrder = {
        id: `ord-${Date.now()}`,
        orderNumber: `SY-${num}`,
        serviceId: input.serviceId,
        serviceNameAr: service.nameAr,
        clientType: input.clientType,
        businessLocationId: bizLoc?.id,
        businessLocationName: bizLoc?.nameAr,
        issueType: input.issueType,
        emergencyLevel: input.emergencyLevel,
        scheduledDate: input.scheduledDate,
        scheduledTime: input.scheduledTime,
        description:
          input.description.trim() ||
          `طلب ${service.nameAr} — ${input.issueType}`,
        photos: input.photos.slice(0, 4),
        locationLabel: bizLoc ? bizLoc.district : input.locationLabel,
        street: input.street?.trim() || undefined,
        landmark: input.landmark?.trim() || undefined,
        coordinatesLabel: input.coordinatesLabel,
        status: 'matching',
        createdAt: 'الآن',
        cost: estimated,
        vatAmount: vat,
        totalWithVat: Number((estimated + vat).toFixed(2)),
        offers,
        warrantyDays: service.warrantyDays,
        warrantyCode: `WR-${Math.floor(10000 + Math.random() * 90000)}`,
        invoiceNumber: `INV-2026-${num}`,
      };

      setState((prev) => ({
        ...prev,
        orders: [newOrder, ...prev.orders],
        locations: bizLoc
          ? prev.locations.map((l) =>
              l.id === bizLoc.id ? { ...l, activeRequests: l.activeRequests + 1 } : l,
            )
          : prev.locations,
        notifications: [
          {
            id: `n-${Date.now()}`,
            title: `تم إرسال طلب ${service.nameAr} (${newOrder.orderNumber})`,
            body: `وصلتك ${offers.length} عروض أسعار من فنيين معتمدين بالقرب منك.`,
            timeAgo: 'الآن',
            read: false,
            relatedOrderId: newOrder.id,
          },
          ...prev.notifications,
        ].slice(0, 20),
      }));

      return newOrder;
    },
    [state.locations, state.orders.length, state.services, state.technicians, state.pricingSettings],
  );

  const acceptOffer = useCallback((orderId: string, offer: TechOffer) => {
    const vat = Number((offer.price * TAX_RATE).toFixed(2));
    setState((prev) => ({
      ...prev,
      orders: prev.orders.map((o) =>
        o.id === orderId
          ? {
              ...o,
              status: 'accepted',
              acceptedOffer: offer,
              cost: offer.price,
              vatAmount: vat,
              totalWithVat: Number((offer.price + vat).toFixed(2)),
            }
          : o,
      ),
      notifications: [
        {
          id: `n-${Date.now()}`,
          title: 'تم قبول عرض الفني بنجاح',
          body: `${offer.technicianName} جاهز لتنفيذ الطلب بسعر ${offer.price.toLocaleString('en-US')} ر.ي.`,
          timeAgo: 'الآن',
          read: false,
          relatedOrderId: orderId,
        },
        ...prev.notifications,
      ].slice(0, 20),
    }));
  }, []);

  const updateOrderStatus = useCallback((orderId: string, nextStatus: OrderStatus) => {
    const labelMap: Record<OrderStatus, string> = {
      matching: 'جاري البحث عن فنيين',
      accepted: 'تم قبول الطلب',
      on_the_way: 'الفني في الطريق إليك',
      in_progress: 'بدأ الفني تنفيذ العمل',
      completed: 'تم إنجاز الطلب وإصدار الفاتورة',
    };
    setState((prev) => {
      const target = prev.orders.find((o) => o.id === orderId);
      return {
        ...prev,
        orders: prev.orders.map((o) =>
          o.id === orderId ? { ...o, status: nextStatus } : o,
        ),
        locations:
          nextStatus === 'completed' && target?.businessLocationId
            ? prev.locations.map((l) =>
                l.id === target.businessLocationId
                  ? {
                      ...l,
                      activeRequests: Math.max(0, l.activeRequests - 1),
                      monthlySpend: l.monthlySpend + target.totalWithVat,
                    }
                  : l,
              )
            : prev.locations,
        notifications: target
          ? [
              {
                id: `n-${Date.now()}`,
                title: labelMap[nextStatus],
                body: `تحديث للطلب ${target.orderNumber} (${target.serviceNameAr}).`,
                timeAgo: 'الآن',
                read: false,
                relatedOrderId: orderId,
              },
              ...prev.notifications,
            ].slice(0, 20)
          : prev.notifications,
      };
    });
  }, []);

  const technicianAcceptRequest = useCallback((orderId: string, customPrice: number) => {
    const vat = Number((customPrice * TAX_RATE).toFixed(2));
    setState((prev) => {
      const target = prev.orders.find((o) => o.id === orderId);
      if (!target) return prev;
      const offer: TechOffer = {
        id: `off-tech-${Date.now()}`,
        technicianId: 'tech-1',
        technicianName: 'عبدالله التوهمي (أنت)',
        avatarUrl: '/src/assets/images/tech_portrait_1_1797818088238.jpg',
        rating: 4.9,
        reviewsCount: 186,
        distanceKm: 1.4,
        price: customPrice,
        etaMinutes: 15,
        note: 'تم قبول المهمة مباشرة من لوحة الفني.',
        warrantyDays: target.warrantyDays,
      };
      return {
        ...prev,
        orders: prev.orders.map((o) =>
          o.id === orderId
            ? {
                ...o,
                status: 'accepted',
                acceptedOffer: offer,
                cost: customPrice,
                vatAmount: vat,
                totalWithVat: Number((customPrice + vat).toFixed(2)),
              }
            : o,
        ),
        notifications: [
          {
            id: `n-${Date.now()}`,
            title: `قبلت الطلب ${target.orderNumber}`,
            body: `تواصل مع العميل وحدّث الحالة عند الانطلاق للموقع.`,
            timeAgo: 'الآن',
            read: false,
            relatedOrderId: orderId,
          },
          ...prev.notifications,
        ].slice(0, 20),
      };
    });
  }, []);

  const rateOrder = useCallback((orderId: string, stars: number) => {
    setState((prev) => ({
      ...prev,
      orders: prev.orders.map((o) => (o.id === orderId ? { ...o, rated: stars } : o)),
    }));
  }, []);

  const addBusinessLocation = useCallback((loc: Omit<BusinessLocation, 'id' | 'monthlySpend' | 'activeRequests'>) => {
    const newLoc: BusinessLocation = {
      ...loc,
      id: `loc-${Date.now()}`,
      monthlySpend: 0,
      activeRequests: 0,
    };
    setState((prev) => ({
      ...prev,
      locations: [newLoc, ...prev.locations],
    }));
    addNotification({
      title: 'تمت إضافة موقع جديد',
      body: `أُضيف "${loc.nameAr}" إلى حساب المنشآت الخاص بك.`,
      timeAgo: 'الآن',
    });
  }, [addNotification]);

  const removeBusinessLocation = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      locations: prev.locations.filter((l) => l.id !== id),
    }));
  }, []);

  const toggleSla = useCallback(() => {
    setState((prev) => ({
      ...prev,
      slaEnabled: !prev.slaEnabled,
    }));
  }, []);

  const setRole = useCallback((role: AppRole) => {
    setState((prev) => ({ ...prev, role }));
  }, []);

  const toggleTechAvailable = useCallback(() => {
    setState((prev) => ({ ...prev, techAvailable: !prev.techAvailable }));
  }, []);

  const markNotificationRead = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
    }));
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => ({ ...n, read: true })),
    }));
  }, []);

  const addToCart = useCallback((product: StoreProduct) => {
    setState((prev) => {
      const existing = prev.cart.find((c) => c.productId === product.id);
      const nextCart = existing
        ? prev.cart.map((c) =>
            c.productId === product.id ? { ...c, quantity: c.quantity + 1 } : c,
          )
        : [
            ...prev.cart,
            {
              productId: product.id,
              nameAr: product.nameAr,
              storeName: product.storeName,
              unit: product.unit,
              price: product.price,
              quantity: 1,
            },
          ];
      return { ...prev, cart: nextCart };
    });
  }, []);

  const updateCartQty = useCallback((productId: string, delta: number) => {
    setState((prev) => ({
      ...prev,
      cart: prev.cart
        .map((c) =>
          c.productId === productId ? { ...c, quantity: c.quantity + delta } : c,
        )
        .filter((c) => c.quantity > 0),
    }));
  }, []);

  const checkoutCart = useCallback(() => {
    setState((prev) => {
      if (prev.cart.length === 0) return prev;
      const subtotal = prev.cart.reduce((sum, i) => sum + i.price * i.quantity, 0);
      const vatAmount = Number((subtotal * TAX_RATE).toFixed(2));
      const newStoreOrder: StoreOrder = {
        id: `sord-${Date.now()}`,
        orderNumber: `ST-${500 + prev.storeOrders.length}`,
        items: prev.cart,
        subtotal,
        vatAmount,
        total: Number((subtotal + vatAmount).toFixed(2)),
        createdAt: 'الآن',
        status: 'قيد التجهيز',
      };
      return {
        ...prev,
        cart: [],
        storeOrders: [newStoreOrder, ...prev.storeOrders],
        notifications: [
          {
            id: `n-${Date.now()}`,
            title: `تم تأكيد طلب المواد (${newStoreOrder.orderNumber})`,
            body: `إجمالي الطلب ${newStoreOrder.total.toLocaleString('en-US')} ر.ي شاملاً ضريبة المبيعات.`,
            timeAgo: 'الآن',
            read: false,
          },
          ...prev.notifications,
        ].slice(0, 20),
      };
    });
  }, []);

  const updateServiceConfig = useCallback(
    (serviceId: ServiceId, patch: Partial<Pick<ServiceCategory, 'basePrice' | 'warrantyDays' | 'enabled'>>) => {
      setState((prev) => ({
        ...prev,
        services: prev.services.map((s) =>
          s.id === serviceId
            ? {
                ...s,
                basePrice:
                  patch.basePrice !== undefined
                    ? Math.max(1000, Math.round(patch.basePrice))
                    : s.basePrice,
                warrantyDays:
                  patch.warrantyDays !== undefined
                    ? Math.max(0, Math.round(patch.warrantyDays))
                    : s.warrantyDays,
                enabled: patch.enabled !== undefined ? patch.enabled : s.enabled ?? true,
              }
            : s,
        ),
      }));
    },
    [],
  );

  const updatePricingSettings = useCallback((patch: Partial<PlatformPricingSettings>) => {
    setState((prev) => ({
      ...prev,
      pricingSettings: {
        ...prev.pricingSettings,
        ...patch,
      },
    }));
  }, []);

  const setTechnicianApproval = useCallback(
    (techId: string, status: TechApprovalStatus, reviewNote?: string) => {
      setState((prev) => {
        const target = prev.technicians.find((t) => t.id === techId);
        const statusLabelMap: Record<TechApprovalStatus, string> = {
          approved: 'تم اعتماد وتفعيل الفني',
          rejected: 'تم رفض طلب انضمام الفني',
          suspended: 'تم تعليق حساب الفني',
          pending: 'تمت إعادة الملف للمراجعة',
        };
        return {
          ...prev,
          technicians: prev.technicians.map((t) =>
            t.id === techId
              ? {
                  ...t,
                  approvalStatus: status,
                  verified: status === 'approved',
                  reviewNote: reviewNote !== undefined ? reviewNote : t.reviewNote,
                }
              : t,
          ),
          notifications: target
            ? [
                {
                  id: `n-${Date.now()}`,
                  title: statusLabelMap[status],
                  body: `${target.nameAr} (${target.specialtyLabel})${reviewNote ? ` — ${reviewNote}` : ''}.`,
                  timeAgo: 'الآن',
                  read: false,
                },
                ...prev.notifications,
              ].slice(0, 20)
            : prev.notifications,
        };
      });
    },
    [],
  );

  const toggleUserStatus = useCallback((userId: string) => {
    setState((prev) => ({
      ...prev,
      users: prev.users.map((u) =>
        u.id === userId
          ? { ...u, status: u.status === 'active' ? 'suspended' : 'active' }
          : u,
      ),
    }));
  }, []);

  const registerClient = useCallback(
    async (input: RegisterClientInput): Promise<AuthResult> => {
      const cleanName = input.nameAr.trim();
      const cleanUser = normalizeUsername(input.username);
      const cleanPhone = input.phone.trim();
      if (cleanName.length < 2) {
        return { ok: false, error: 'يرجى إدخال الاسم الكامل بشكل صحيح.' };
      }
      if (!isValidUsername(cleanUser)) {
        return {
          ok: false,
          error: 'اسم المستخدم يجب أن يكون 3 إلى 24 حرفاً (أحرف إنجليزية أو أرقام أو _ . -).',
        };
      }
      if (input.password.length < 6) {
        return { ok: false, error: 'كلمة المرور يجب أن لا تقل عن 6 أحرف أو أرقام.' };
      }
      if (cleanPhone.length < 7) {
        return { ok: false, error: 'يرجى إدخال رقم جوال صحيح.' };
      }
      if (state.accounts.some((a) => normalizeUsername(a.username) === cleanUser)) {
        return { ok: false, error: 'اسم المستخدم مستخدم مسبقاً، يرجى اختيار اسم آخر.' };
      }

      const salt = generateSaltHex();
      const hash = await hashPassword(input.password, salt);
      const now = Date.now();
      const userId = `u-${now}`;
      const accountId = `acc-${now}`;
      const today = new Date().toISOString().slice(0, 10);

      const newManagedUser: ManagedUser = {
        id: userId,
        nameAr: cleanName,
        phone: cleanPhone,
        city: input.city,
        userType: input.clientType,
        ordersCount: 0,
        totalSpentYer: 0,
        joinedAt: today,
        status: 'active',
      };

      const newAccount: AuthAccount = {
        id: accountId,
        username: cleanUser,
        role: 'client',
        nameAr: cleanName,
        phone: cleanPhone,
        city: input.city,
        clientType: input.clientType,
        userId,
        passwordSalt: salt,
        passwordHash: hash,
        createdAt: today,
      };

      const session: SessionUser = {
        id: accountId,
        username: cleanUser,
        role: 'client',
        nameAr: cleanName,
        phone: cleanPhone,
        city: input.city,
        clientType: input.clientType,
        userId,
      };

      setState((prev) => ({
        ...prev,
        users: [newManagedUser, ...prev.users],
        accounts: [newAccount, ...prev.accounts],
        role: 'client',
        notifications: [
          {
            id: `n-${Date.now()}`,
            title: `مرحباً بك يا ${cleanName}`,
            body: `تم إنشاء حساب العميل (@${cleanUser}) بنجاح.`,
            timeAgo: 'الآن',
            read: false,
          },
          ...prev.notifications,
        ].slice(0, 20),
      }));
      setCurrentUser(session);
      return { ok: true, user: session };
    },
    [state.accounts],
  );

  const registerTechnician = useCallback(
    async (input: RegisterTechnicianInput): Promise<AuthResult> => {
      const cleanName = input.nameAr.trim();
      const cleanUser = normalizeUsername(input.username);
      const cleanPhone = input.phone.trim();
      if (cleanName.length < 2) {
        return { ok: false, error: 'يرجى إدخال الاسم الكامل بشكل صحيح.' };
      }
      if (!isValidUsername(cleanUser)) {
        return {
          ok: false,
          error: 'اسم المستخدم يجب أن يكون 3 إلى 24 حرفاً (أحرف إنجليزية أو أرقام أو _ . -).',
        };
      }
      if (input.password.length < 6) {
        return { ok: false, error: 'كلمة المرور يجب أن لا تقل عن 6 أحرف أو أرقام.' };
      }
      if (cleanPhone.length < 7) {
        return { ok: false, error: 'يرجى إدخال رقم جوال صحيح.' };
      }
      if (state.accounts.some((a) => normalizeUsername(a.username) === cleanUser)) {
        return { ok: false, error: 'اسم المستخدم مستخدم مسبقاً، يرجى اختيار اسم آخر.' };
      }

      const service =
        state.services.find((s) => s.id === input.serviceId) ??
        state.services[0] ??
        SERVICE_CATEGORIES[0];
      const salt = generateSaltHex();
      const hash = await hashPassword(input.password, salt);
      const now = Date.now();
      const techId = `tech-${now}`;
      const userId = `u-${now}`;
      const accountId = `acc-${now}`;
      const today = new Date().toISOString().slice(0, 10);
      const cityOnly = input.district.includes('،')
        ? input.district.split('،')[1].trim()
        : input.district;

      const newTech: TechnicianProfile = {
        id: techId,
        nameAr: cleanName,
        serviceId: service.id,
        specialtyLabel: `فني ${service.nameAr} معتمد`,
        rating: 0,
        reviewsCount: 0,
        completedJobs: 0,
        yearsExperience: Math.max(1, Math.min(40, Math.round(input.yearsExperience || 1))),
        distanceKm: 3.2,
        baseQuote: service.basePrice,
        etaMinutes: 25,
        district: input.district,
        verified: false,
        approvalStatus: 'pending',
        phone: cleanPhone,
        nationalIdRef: input.nationalIdRef?.trim() || 'غير مرفق',
        documents:
          input.documents.length > 0
            ? input.documents
            : ['صورة البطاقة الشخصية (طلب تسجيل جديد)'],
        submittedAt: 'الآن',
        bio:
          input.bio.trim() ||
          `فني ${service.nameAr} بخبرة ${input.yearsExperience || 1} سنوات في ${input.district}.`,
      };

      const newManagedUser: ManagedUser = {
        id: userId,
        nameAr: cleanName,
        phone: cleanPhone,
        city: cityOnly,
        userType: 'technician',
        ordersCount: 0,
        totalSpentYer: 0,
        joinedAt: today,
        status: 'active',
        note: 'حساب فني بانتظار مراجعة واعتماد الإدارة',
      };

      const newAccount: AuthAccount = {
        id: accountId,
        username: cleanUser,
        role: 'technician',
        nameAr: cleanName,
        phone: cleanPhone,
        city: cityOnly,
        userId,
        technicianId: techId,
        passwordSalt: salt,
        passwordHash: hash,
        createdAt: today,
      };

      setState((prev) => ({
        ...prev,
        technicians: [newTech, ...prev.technicians],
        users: [newManagedUser, ...prev.users],
        accounts: [newAccount, ...prev.accounts],
        notifications: [
          {
            id: `n-${Date.now()}`,
            title: `طلب انضمام فني جديد: ${cleanName}`,
            body: `تخصص ${service.nameAr} — يمكنك مراجعته واعتماده من لوحة الإدارة.`,
            timeAgo: 'الآن',
            read: false,
          },
          ...prev.notifications,
        ].slice(0, 20),
      }));

      return { ok: true, pendingApproval: true };
    },
    [state.accounts, state.services],
  );

  const loginWithPassword = useCallback(
    async (
      username: string,
      password: string,
      expectedRole: 'client' | 'technician',
    ): Promise<AuthResult> => {
      const cleanUser = normalizeUsername(username);
      if (!cleanUser || !password) {
        return { ok: false, error: 'يرجى إدخال اسم المستخدم وكلمة المرور.' };
      }

      const account = state.accounts.find((a) => normalizeUsername(a.username) === cleanUser);
      if (!account) {
        return {
          ok: false,
          error:
            'اسم المستخدم غير مسجل بعد. يمكنك إنشاء حساب جديد الآن أو استخدام الدخول التجريبي.',
        };
      }

      if (account.role !== expectedRole) {
        return {
          ok: false,
          error:
            account.role === 'technician'
              ? 'هذا الحساب مسجل كفني. يرجى التبديل إلى تبويب «فني صيانة» لتسجيل الدخول.'
              : 'هذا الحساب مسجل كعميل. يرجى التبديل إلى تبويب «عميل» لتسجيل الدخول.',
        };
      }

      const valid = await verifyPassword(password, account.passwordSalt, account.passwordHash);
      if (!valid) {
        return { ok: false, error: 'كلمة المرور غير صحيحة.' };
      }

      const managedUser = state.users.find((u) => u.id === account.userId);
      if (managedUser?.status === 'suspended') {
        return {
          ok: false,
          error: 'هذا الحساب موقوف مؤقتاً من قبل الإدارة. يرجى التواصل مع الدعم الفني.',
        };
      }

      if (account.role === 'technician' && account.technicianId) {
        const tech = state.technicians.find((t) => t.id === account.technicianId);
        const approval = tech?.approvalStatus ?? 'pending';
        if (approval === 'pending') {
          return {
            ok: false,
            pendingApproval: true,
            error:
              'طلب انضمامك لا يزال قيد مراجعة الإدارة. يمكنك اعتماده من «لوحة الإدارة ← اعتماد الفنيين».',
          };
        }
        if (approval === 'rejected') {
          return {
            ok: false,
            error: `تم رفض طلب الانضمام${tech?.reviewNote ? `: ${tech.reviewNote}` : '.'}`,
          };
        }
        if (approval === 'suspended') {
          return {
            ok: false,
            error: `تم تعليق حساب الفني مؤقتاً${tech?.reviewNote ? `: ${tech.reviewNote}` : '.'}`,
          };
        }
      }

      const session: SessionUser = {
        id: account.id,
        username: account.username,
        role: account.role,
        nameAr: account.nameAr,
        phone: account.phone,
        city: account.city,
        clientType: account.clientType,
        userId: account.userId,
        technicianId: account.technicianId,
      };
      setCurrentUser(session);
      setState((prev) => ({ ...prev, role: account.role }));
      return { ok: true, user: session };
    },
    [state.accounts, state.technicians, state.users],
  );

  const quickDemoLogin = useCallback(
    (targetRole: 'client' | 'technician'): AuthResult => {
      if (targetRole === 'technician') {
        const session: SessionUser = {
          id: 'demo-tech',
          username: 'tech_demo',
          role: 'technician',
          nameAr: 'عبدالله التوهمي',
          phone: '772233445',
          city: 'صنعاء',
          userId: 'u-6',
          technicianId: 'tech-1',
          isDemo: true,
        };
        setCurrentUser(session);
        setState((prev) => ({ ...prev, role: 'technician' }));
        return { ok: true, user: session };
      }

      const session: SessionUser = {
        id: 'demo-client',
        username: 'client_demo',
        role: 'client',
        nameAr: 'أحمد العماري',
        phone: '774128890',
        city: 'صنعاء',
        clientType: 'business',
        userId: 'u-1',
        isDemo: true,
      };
      setCurrentUser(session);
      setState((prev) => ({ ...prev, role: 'client' }));
      return { ok: true, user: session };
    },
    [],
  );

  const logout = useCallback(() => {
    setCurrentUser(null);
    setState((prev) => ({ ...prev, role: 'client' }));
  }, []);

  const resetDemoData = useCallback(() => {
    window.localStorage.removeItem(STORAGE_KEY);
    setCurrentUser(null);
    setState(DEFAULT_STATE);
  }, []);

  const activeOrders = state.orders.filter((o) => o.status !== 'completed');
  const historyOrders = state.orders.filter((o) => o.status === 'completed');
  const unreadCount = state.notifications.filter((n) => !n.read).length;
  const cartCount = state.cart.reduce((s, i) => s + i.quantity, 0);
  const pendingTechsCount = state.technicians.filter(
    (t) => (t.approvalStatus ?? (t.verified ? 'approved' : 'pending')) === 'pending',
  ).length;
  const approvedTechnicians = state.technicians.filter(
    (t) => (t.approvalStatus ?? (t.verified ? 'approved' : 'pending')) === 'approved',
  );
  const enabledServices = state.services.filter((s) => s.enabled !== false);

  return {
    ...state,
    currentUser,
    activeOrders,
    historyOrders,
    unreadCount,
    cartCount,
    pendingTechsCount,
    approvedTechnicians,
    enabledServices,
    createServiceOrder,
    acceptOffer,
    updateOrderStatus,
    technicianAcceptRequest,
    rateOrder,
    addBusinessLocation,
    removeBusinessLocation,
    toggleSla,
    setRole,
    toggleTechAvailable,
    markNotificationRead,
    markAllNotificationsRead,
    addToCart,
    updateCartQty,
    checkoutCart,
    updateServiceConfig,
    updatePricingSettings,
    setTechnicianApproval,
    toggleUserStatus,
    registerClient,
    registerTechnician,
    loginWithPassword,
    quickDemoLogin,
    logout,
    resetDemoData,
  };
}
