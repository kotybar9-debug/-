export type UserRole = 'customer' | 'technician' | 'admin';
export type AccountType = 'individual' | 'business';
export type CategorySlug = 'plumbing' | 'electrical' | 'ac';
export type RequestStatus =
  | 'pending'
  | 'receiving_offers'
  | 'assigned'
  | 'in_progress'
  | 'completed'
  | 'cancelled';
export type OfferStatus = 'pending' | 'accepted' | 'rejected' | 'withdrawn';
export type VerificationStatus = 'pending' | 'approved' | 'rejected';
export type AvailabilityStatus = 'available' | 'busy' | 'offline';
export type PriorityType = 'normal' | 'urgent';

export interface ServiceCategory {
  id: number;
  slug: CategorySlug;
  nameAr: string;
  nameEn: string;
  descriptionAr: string;
  imageUrl: string;
  isActive: boolean;
  sortOrder: number;
}

export interface TechnicianProfileData {
  id: number;
  specialty: CategorySlug;
  yearsExperience: number;
  bio: string;
  serviceAreas: string[];
  availabilityStatus: AvailabilityStatus;
  verificationStatus: VerificationStatus;
  verificationNote: string | null;
  ratingAvg: number;
  reviewsCount: number;
  completedJobsCount: number;
}

export interface UserProfile {
  id: number;
  uid: string;
  email: string | null;
  phone: string;
  fullName: string;
  role: UserRole;
  accountType: AccountType;
  companyName: string | null;
  city: string;
  avatarUrl: string | null;
  isActive: boolean;
  isDemo: boolean;
  technicianProfile?: TechnicianProfileData | null;
}

export interface PublicTechnician {
  id: number;
  fullName: string;
  city: string;
  avatarUrl: string | null;
  isDemo: boolean;
  specialty: CategorySlug;
  yearsExperience: number;
  bio: string;
  serviceAreas: string[];
  availabilityStatus: AvailabilityStatus;
  verificationStatus: VerificationStatus;
  ratingAvg: number;
  reviewsCount: number;
  completedJobsCount: number;
  recentReviews?: Array<{
    id: number;
    rating: number;
    comment: string;
    customerName: string;
    createdAt: string;
  }>;
}

export interface RequestOffer {
  id: number;
  requestId: number;
  technicianId: number;
  price: number;
  estimatedTime: string;
  message: string;
  status: OfferStatus;
  createdAt: string;
  technician: {
    id: number;
    fullName: string;
    avatarUrl: string | null;
    city: string;
    specialty: CategorySlug;
    yearsExperience: number;
    bio: string;
    verificationStatus: VerificationStatus;
    ratingAvg: number;
    reviewsCount: number;
    completedJobsCount: number;
  };
}

export interface RequestAttachment {
  id: number;
  requestId: number | null;
  fileType: 'audio' | 'image' | 'video';
  originalFilename: string;
  mimeType: string;
  fileSize: number;
  durationSeconds: number | null;
  url: string;
  createdAt: string;
}

export interface AttachmentCounts {
  audio: number;
  image: number;
  video: number;
  total: number;
}

export interface ConversationSummary {
  id: number;
  requestId: number;
  requestNumber: string;
  problemType: string;
  categorySlug: CategorySlug;
  requestStatus: RequestStatus;
  otherPartyName: string;
  otherPartyAvatar: string | null;
  otherPartyRole: UserRole;
  lastMessageBody: string | null;
  lastMessageAt: string | null;
  unreadCount: number;
}

export interface MaintenanceRequestItem {
  id: number;
  requestNumber: string;
  customerId: number;
  customerName?: string;
  customerAccountType?: AccountType;
  customerCompanyName?: string | null;
  categoryId: number;
  categorySlug: CategorySlug;
  problemType: string;
  description: string;
  photos: string[];
  attachmentCounts?: AttachmentCounts;
  city: string;
  address: string;
  locationNotes: string | null;
  priority: PriorityType;
  preferredDate: string | null;
  preferredTime: string | null;
  contactPhone: string;
  status: RequestStatus;
  assignedTechnicianId: number | null;
  assignedTechnicianName?: string | null;
  assignedTechnicianPhone?: string | null;
  assignedTechnicianAvatar?: string | null;
  acceptedOfferId: number | null;
  acceptedPrice: number | null;
  technicianCompletedAt: string | null;
  customerConfirmedAt: string | null;
  offersCount?: number;
  myOffer?: RequestOffer | null;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ChatMessage {
  id: number;
  conversationId: number;
  senderId: number;
  senderName: string;
  senderRole: UserRole;
  body: string;
  isRead: boolean;
  createdAt: string;
}

export interface ReviewItem {
  id: number;
  requestId: number;
  customerId: number;
  customerName?: string;
  technicianId: number;
  rating: number;
  comment: string;
  createdAt: string;
}

export interface NotificationItem {
  id: number;
  userId: number;
  title: string;
  body: string;
  type: string;
  relatedRequestId: number | null;
  isRead: boolean;
  createdAt: string;
}

export interface ComplaintItem {
  id: number;
  requestId: number | null;
  requestNumber: string | null;
  reporterId: number;
  reporterName: string;
  reporterRole: UserRole;
  subject: string;
  details: string;
  status: 'open' | 'in_review' | 'resolved';
  adminNote: string | null;
  createdAt: string;
}

export const CATEGORY_LABELS: Record<CategorySlug, string> = {
  plumbing: 'السباكة',
  electrical: 'الكهرباء',
  ac: 'التكييف',
};

export const STATUS_LABELS: Record<RequestStatus, string> = {
  pending: 'بانتظار العروض',
  receiving_offers: 'تم استلام العروض',
  assigned: 'تم اختيار الفني',
  in_progress: 'قيد التنفيذ',
  completed: 'مكتمل',
  cancelled: 'ملغي',
};

export const PROPERTY_TYPES = [
  'منزل',
  'فندق',
  'مطعم',
  'مكتب',
  'مبنى تجاري',
  'عقار آخر',
] as const;

export const STATUS_STYLES: Record<RequestStatus, string> = {
  pending: 'bg-slate-100 text-slate-700',
  receiving_offers: 'bg-[#1769AA]/10 text-[#1769AA]',
  assigned: 'bg-[#142B45]/10 text-[#142B45]',
  in_progress: 'bg-amber-50 text-amber-800',
  completed: 'bg-[#19A7A1]/15 text-[#0F6E6A]',
  cancelled: 'bg-rose-50 text-rose-700',
};

export const VERIFICATION_LABELS: Record<VerificationStatus, string> = {
  pending: 'بانتظار الاعتماد',
  approved: 'معتمد',
  rejected: 'مرفوض',
};

export const AVAILABILITY_LABELS: Record<AvailabilityStatus, string> = {
  available: 'متاح لاستقبال الطلبات',
  busy: 'مشغول حالياً',
  offline: 'غير متاح',
};

export const ROLE_LABELS: Record<UserRole, string> = {
  customer: 'عميل',
  technician: 'فني صيانة',
  admin: 'الإدارة',
};

export const PROBLEM_SUGGESTIONS: Record<CategorySlug, string[]> = {
  plumbing: [
    'تسرب مياه أسفل المغسلة',
    'انسداد تصريف المياه',
    'استبدال خلاط أو صنبور',
    'عطل في سخان المياه',
    'ضعف ضغط المياه',
  ],
  electrical: [
    'هبوط متكرر في قاطع الكهرباء',
    'عطل في أفياش أو مفاتيح الإنارة',
    'تركيب وحدات إنارة جديدة',
    'فحص لوحة التوزيع الكهربائية',
    'انقطاع جزئي في الكهرباء',
  ],
  ac: [
    'تنظيف وغسيل مكيف سبليت',
    'ضعف تبريد أو تعبئة فريون',
    'تسرب مياه من الوحدة الداخلية',
    'عطل في صوت أو حركة المكيف',
    'صيانة دورية لمكيفات المنشأة',
  ],
};

export const CITIES = [
  'الرياض',
  'جدة',
  'الدمام',
  'الخبر',
  'مكة المكرمة',
  'المدينة المنورة',
  'أبها',
  'تبوك',
  'بريدة',
  'الطائف',
];

export const ESTIMATED_TIME_OPTIONS = [
  'خلال ساعة',
  'خلال ساعتين',
  'خلال 4 ساعات',
  'في نفس اليوم',
  'يوم الغد',
  'خلال 48 ساعة',
];

export function formatDateAr(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('ar-SA', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function formatDateTimeAr(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('ar-SA', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}
