export type ServiceId =
  | 'plumbing'
  | 'painting'
  | 'ac'
  | 'electrical'
  | 'tiles'
  | 'carpentry';

export type StoreCategoryId =
  | 'electrical_lighting'
  | 'ceramics_porcelain'
  | 'paints_decor'
  | 'wood_hardware';

export type ClientType = 'individual' | 'business';
export type EmergencyLevel = 'emergency' | 'scheduled';
export type AppRole = 'client' | 'technician' | 'admin';
export type TechApprovalStatus = 'pending' | 'approved' | 'rejected' | 'suspended';

export type OrderStatus =
  | 'matching'
  | 'accepted'
  | 'on_the_way'
  | 'in_progress'
  | 'completed';

export type MainTab = 'home' | 'orders' | 'b2b' | 'stores' | 'technicians';

export interface ServiceCategory {
  id: ServiceId;
  nameAr: string;
  shortDesc: string;
  basePrice: number;
  warrantyDays: number;
  issues: string[];
  imageUrl?: string;
  enabled?: boolean;
}

export interface StoreCategory {
  id: StoreCategoryId;
  nameAr: string;
  shortDesc: string;
  storeCount: number;
}

export interface StoreProduct {
  id: string;
  storeId: string;
  storeName: string;
  categoryId: StoreCategoryId;
  nameAr: string;
  unit: string;
  price: number;
  inStock: boolean;
  rating: number;
  brand: string;
}

export interface HardwareStore {
  id: string;
  nameAr: string;
  categoryId: StoreCategoryId;
  district: string;
  rating: number;
  reviewsCount: number;
  deliveryTime: string;
  verified: boolean;
  distanceKm: number;
}

export interface TechnicianProfile {
  id: string;
  nameAr: string;
  serviceId: ServiceId;
  specialtyLabel: string;
  rating: number;
  reviewsCount: number;
  completedJobs: number;
  yearsExperience: number;
  distanceKm: number;
  baseQuote: number;
  etaMinutes: number;
  district: string;
  avatarUrl?: string;
  verified: boolean;
  bio: string;
  approvalStatus?: TechApprovalStatus;
  phone?: string;
  nationalIdRef?: string;
  documents?: string[];
  reviewNote?: string;
  submittedAt?: string;
}

export interface ManagedUser {
  id: string;
  nameAr: string;
  phone: string;
  city: string;
  userType: 'individual' | 'business' | 'technician';
  ordersCount: number;
  totalSpentYer: number;
  joinedAt: string;
  status: 'active' | 'suspended';
  note?: string;
}

export interface PlatformPricingSettings {
  commissionPercent: number;
  emergencyPercent: number;
  salesTaxPercent: number;
  businessFactorPercent: number;
  acceptingOrders: boolean;
}

export interface AuthAccount {
  id: string;
  username: string;
  role: 'client' | 'technician';
  nameAr: string;
  phone: string;
  city: string;
  clientType?: ClientType;
  userId: string;
  technicianId?: string;
  passwordSalt: string;
  passwordHash: string;
  createdAt: string;
}

export interface SessionUser {
  id: string;
  username: string;
  role: 'client' | 'technician';
  nameAr: string;
  phone: string;
  city: string;
  clientType?: ClientType;
  userId: string;
  technicianId?: string;
  isDemo?: boolean;
}

export interface TechOffer {
  id: string;
  technicianId: string;
  technicianName: string;
  avatarUrl?: string;
  rating: number;
  reviewsCount: number;
  distanceKm: number;
  price: number;
  etaMinutes: number;
  note: string;
  warrantyDays: number;
}

export interface ServiceOrder {
  id: string;
  orderNumber: string;
  serviceId: ServiceId;
  serviceNameAr: string;
  clientType: ClientType;
  businessLocationId?: string;
  businessLocationName?: string;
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
  status: OrderStatus;
  createdAt: string;
  cost: number;
  vatAmount: number;
  totalWithVat: number;
  acceptedOffer?: TechOffer;
  offers: TechOffer[];
  warrantyDays: number;
  warrantyCode: string;
  invoiceNumber: string;
  rated?: number;
}

export interface BusinessLocation {
  id: string;
  nameAr: string;
  type: 'فندق' | 'مطعم' | 'مكتب' | 'منشأة تجارية';
  district: string;
  address: string;
  managerName: string;
  phone: string;
  monthlySpend: number;
  activeRequests: number;
}

export interface CartItem {
  productId: string;
  nameAr: string;
  storeName: string;
  unit: string;
  price: number;
  quantity: number;
}

export interface StoreOrder {
  id: string;
  orderNumber: string;
  items: CartItem[];
  subtotal: number;
  vatAmount: number;
  total: number;
  createdAt: string;
  status: 'قيد التجهيز' | 'في الطريق' | 'تم التسليم';
}

export interface AppNotification {
  id: string;
  title: string;
  body: string;
  timeAgo: string;
  read: boolean;
  relatedOrderId?: string;
}

export interface PromoSlide {
  id: string;
  eyebrow: string;
  title: string;
  subtitle: string;
  ctaLabel: string;
  targetService?: ServiceId;
  gradientClass: string;
  imageUrl?: string;
}

export interface TrackingStepMeta {
  status: Exclude<OrderStatus, 'matching'>;
  labelAr: string;
  descAr: string;
}

export const TRACKING_STEPS: TrackingStepMeta[] = [
  {
    status: 'accepted',
    labelAr: 'تم قبول الطلب',
    descAr: 'تم تأكيد الموعد وتخصيص الفني المعتمد',
  },
  {
    status: 'on_the_way',
    labelAr: 'الفني في الطريق',
    descAr: 'يتجه الفني حالياً إلى موقعك مع كامل الأدوات',
  },
  {
    status: 'in_progress',
    labelAr: 'جاري العمل',
    descAr: 'يقوم الفني بتنفيذ أعمال الصيانة والفحص',
  },
  {
    status: 'completed',
    labelAr: 'تم الإنجاز',
    descAr: 'اكتملت الخدمة وتم إصدار الفاتورة وشهادة الضمان',
  },
];

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  matching: 'جاري استلام العروض',
  accepted: 'تم قبول الطلب',
  on_the_way: 'الفني في الطريق',
  in_progress: 'جاري العمل',
  completed: 'تم الإنجاز',
};

export const TAX_RATE = 0.05;
export const TAX_LABEL = 'ضريبة المبيعات (5%)';
export const CURRENCY_CODE = 'ر.ي';

export const DISTRICT_PRESETS: Array<{ label: string; coords: string }> = [
  { label: 'حي حدة، صنعاء', coords: '15.3270, 44.1910' },
  { label: 'حي السبعين، صنعاء', coords: '15.3183, 44.2066' },
  { label: 'حي الأصبحي، صنعاء', coords: '15.2995, 44.2127' },
  { label: 'حي خور مكسر، عدن', coords: '12.8168, 45.0372' },
  { label: 'حي كريتر، عدن', coords: '12.7797, 45.0367' },
  { label: 'شارع جمال، تعز', coords: '13.5779, 44.0170' },
  { label: 'حي الحوك، الحديدة', coords: '14.7979, 42.9545' },
  { label: 'حي الديس، المكلا', coords: '14.5425, 49.1242' },
];

export const formatSar = (value: number): string => {
  return `${Math.round(value).toLocaleString('en-US')} ر.ي`;
};
