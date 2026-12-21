import {
  boolean,
  integer,
  jsonb,
  pgTable,
  real,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const serviceCategories = pgTable('service_categories', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(), // 'plumbing' | 'electrical' | 'ac'
  nameAr: text('name_ar').notNull(),
  nameEn: text('name_en').notNull(),
  descriptionAr: text('description_ar').notNull(),
  imageUrl: text('image_url').notNull(),
  isActive: boolean('is_active').notNull().default(true),
  sortOrder: integer('sort_order').notNull().default(1),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const profiles = pgTable('profiles', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(), // Firebase UID or generated internal UID
  email: text('email'),
  phone: text('phone').notNull().default(''),
  passwordHash: text('password_hash'),
  fullName: text('full_name').notNull(),
  role: text('role').notNull().default('customer'), // 'customer' | 'technician' | 'admin'
  accountType: text('account_type').notNull().default('individual'), // 'individual' | 'business'
  companyName: text('company_name'),
  city: text('city').notNull().default('الرياض'),
  avatarUrl: text('avatar_url'),
  isActive: boolean('is_active').notNull().default(true),
  isDemo: boolean('is_demo').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const technicianProfiles = pgTable('technician_profiles', {
  id: serial('id').primaryKey(),
  profileId: integer('profile_id')
    .notNull()
    .unique()
    .references(() => profiles.id, { onDelete: 'cascade' }),
  specialty: text('specialty').notNull(), // 'plumbing' | 'electrical' | 'ac'
  yearsExperience: integer('years_experience').notNull().default(1),
  bio: text('bio').notNull().default(''),
  serviceAreas: jsonb('service_areas').$type<string[]>().notNull().default([]),
  availabilityStatus: text('availability_status').notNull().default('available'), // 'available' | 'busy' | 'offline'
  verificationStatus: text('verification_status').notNull().default('pending'), // 'pending' | 'approved' | 'rejected'
  verificationNote: text('verification_note'),
  ratingAvg: real('rating_avg').notNull().default(0),
  reviewsCount: integer('reviews_count').notNull().default(0),
  completedJobsCount: integer('completed_jobs_count').notNull().default(0),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const maintenanceRequests = pgTable('maintenance_requests', {
  id: serial('id').primaryKey(),
  requestNumber: text('request_number').notNull().unique(),
  customerId: integer('customer_id')
    .notNull()
    .references(() => profiles.id, { onDelete: 'cascade' }),
  categoryId: integer('category_id')
    .notNull()
    .references(() => serviceCategories.id),
  categorySlug: text('category_slug').notNull(), // 'plumbing' | 'electrical' | 'ac'
  problemType: text('problem_type').notNull(),
  description: text('description').notNull(),
  photos: jsonb('photos').$type<string[]>().notNull().default([]),
  city: text('city').notNull(),
  address: text('address').notNull(),
  locationNotes: text('location_notes'),
  priority: text('priority').notNull().default('normal'), // 'normal' | 'urgent'
  preferredDate: text('preferred_date'),
  preferredTime: text('preferred_time'),
  contactPhone: text('contact_phone').notNull(),
  status: text('status').notNull().default('pending'), // 'pending' | 'receiving_offers' | 'assigned' | 'in_progress' | 'completed' | 'cancelled'
  assignedTechnicianId: integer('assigned_technician_id').references(() => profiles.id),
  acceptedOfferId: integer('accepted_offer_id'),
  acceptedPrice: integer('accepted_price'),
  technicianCompletedAt: timestamp('technician_completed_at'),
  customerConfirmedAt: timestamp('customer_confirmed_at'),
  isDemo: boolean('is_demo').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const technicianOffers = pgTable(
  'technician_offers',
  {
    id: serial('id').primaryKey(),
    requestId: integer('request_id')
      .notNull()
      .references(() => maintenanceRequests.id, { onDelete: 'cascade' }),
    technicianId: integer('technician_id')
      .notNull()
      .references(() => profiles.id, { onDelete: 'cascade' }),
    price: integer('price').notNull(),
    estimatedTime: text('estimated_time').notNull(),
    message: text('message').notNull().default(''),
    status: text('status').notNull().default('pending'), // 'pending' | 'accepted' | 'rejected' | 'withdrawn'
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('unique_request_technician_offer').on(table.requestId, table.technicianId),
  ],
);

export const conversations = pgTable('conversations', {
  id: serial('id').primaryKey(),
  requestId: integer('request_id')
    .notNull()
    .unique()
    .references(() => maintenanceRequests.id, { onDelete: 'cascade' }),
  customerId: integer('customer_id')
    .notNull()
    .references(() => profiles.id, { onDelete: 'cascade' }),
  technicianId: integer('technician_id')
    .notNull()
    .references(() => profiles.id, { onDelete: 'cascade' }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const messages = pgTable('messages', {
  id: serial('id').primaryKey(),
  conversationId: integer('conversation_id')
    .notNull()
    .references(() => conversations.id, { onDelete: 'cascade' }),
  senderId: integer('sender_id')
    .notNull()
    .references(() => profiles.id, { onDelete: 'cascade' }),
  body: text('body').notNull(),
  isRead: boolean('is_read').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const reviews = pgTable('reviews', {
  id: serial('id').primaryKey(),
  requestId: integer('request_id')
    .notNull()
    .unique()
    .references(() => maintenanceRequests.id, { onDelete: 'cascade' }),
  customerId: integer('customer_id')
    .notNull()
    .references(() => profiles.id, { onDelete: 'cascade' }),
  technicianId: integer('technician_id')
    .notNull()
    .references(() => profiles.id, { onDelete: 'cascade' }),
  rating: integer('rating').notNull(),
  comment: text('comment').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const notifications = pgTable('notifications', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .notNull()
    .references(() => profiles.id, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  body: text('body').notNull(),
  type: text('type').notNull(), // 'new_offer' | 'offer_accepted' | 'new_message' | 'status_update' | 'verification' | 'complaint'
  relatedRequestId: integer('related_request_id'),
  isRead: boolean('is_read').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const complaints = pgTable('complaints', {
  id: serial('id').primaryKey(),
  requestId: integer('request_id').references(() => maintenanceRequests.id, { onDelete: 'set null' }),
  reporterId: integer('reporter_id')
    .notNull()
    .references(() => profiles.id, { onDelete: 'cascade' }),
  subject: text('subject').notNull(),
  details: text('details').notNull(),
  status: text('status').notNull().default('open'), // 'open' | 'in_review' | 'resolved'
  adminNote: text('admin_note'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const sessions = pgTable('sessions', {
  id: serial('id').primaryKey(),
  tokenHash: text('token_hash').notNull().unique(),
  profileId: integer('profile_id')
    .notNull()
    .references(() => profiles.id, { onDelete: 'cascade' }),
  expiresAt: timestamp('expires_at').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const otpCodes = pgTable('otp_codes', {
  id: serial('id').primaryKey(),
  phoneE164: text('phone_e164').notNull(),
  otpHash: text('otp_hash').notNull(),
  purpose: text('purpose').notNull(), // 'login' | 'register_customer' | 'register_technician'
  attempts: integer('attempts').notNull().default(0),
  maxAttempts: integer('max_attempts').notNull().default(5),
  expiresAt: timestamp('expires_at').notNull(),
  consumedAt: timestamp('consumed_at'),
  requestIp: text('request_ip'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const requestAttachments = pgTable('request_attachments', {
  id: serial('id').primaryKey(),
  requestId: integer('request_id').references(() => maintenanceRequests.id, { onDelete: 'cascade' }),
  fileType: text('file_type').notNull(), // 'audio' | 'image' | 'video'
  storagePath: text('storage_path').notNull().unique(),
  originalFilename: text('original_filename').notNull(),
  mimeType: text('mime_type').notNull(),
  fileSize: integer('file_size').notNull(),
  durationSeconds: real('duration_seconds'),
  uploadedBy: integer('uploaded_by')
    .notNull()
    .references(() => profiles.id, { onDelete: 'cascade' }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

