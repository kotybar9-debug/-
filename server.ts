import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type Request, type Response } from 'express';
import * as dotenv from 'dotenv';
import { and, desc, eq, gte, inArray, isNull, lt, ne, or, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from './src/db/index.ts';
import {
  complaints,
  conversations,
  maintenanceRequests,
  messages,
  notifications,
  otpCodes,
  profiles,
  requestAttachments,
  reviews,
  serviceCategories,
  sessions,
  technicianOffers,
  technicianProfiles,
} from './src/db/schema.ts';
import { ensureSeedData } from './src/db/seed.ts';
import {
  classifyMimeType,
  getMaxBytesForType,
  MEDIA_LIMITS,
  normalizeMime,
} from './src/lib/mediaConfig.ts';
import {
  attachmentUpload,
  resolveSafeAttachmentPath,
  safeUnlink,
  sanitizeOriginalFilename,
  verifyFileMagicBytes,
} from './src/lib/mediaStorage.ts';
import { normalizeAndValidatePhone, normalizeDigits } from './src/lib/phone.ts';
import { isSmsProviderConfigured, sendOtpSms } from './src/lib/sms.ts';
import {
  ALLOWED_CATEGORIES,
  ALLOWED_CITIES,
  generateSessionToken,
  hashOtpCode,
  hashToken,
  isValidImageUrl,
  verifyOtpHash,
} from './src/lib/security.ts';
import {
  clearSessionCookie,
  extractBearerOrCookie,
  loadProfileById,
  optionalAuth,
  requireAuth,
  requireRole,
  setSessionCookie,
  type AuthRequest,
} from './src/middleware/auth.ts';

dotenv.config();

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '10mb' }));

const SESSION_DURATION_MS = 1000 * 60 * 60 * 24 * 7; // 7 days

// Helper to ensure seed data before first DB API response (lazy, no eager startup probe)
let seedChecked = false;
app.use('/api', async (_req, res, next) => {
  if (!seedChecked) {
    try {
      await ensureSeedData();
      seedChecked = true;
    } catch (error) {
      console.error('Database seed initialization error:', error);
      res.status(503).json({ error: 'تعذر تجهيز قاعدة البيانات حالياً. يرجى المحاولة بعد قليل.' });
      return;
    }
  }
  next();
});

async function createSessionForProfile(profileId: number, res: Response): Promise<string> {
  const { raw, hash } = generateSessionToken();
  const expiresAt = new Date(Date.now() + SESSION_DURATION_MS);
  await db.insert(sessions).values({ tokenHash: hash, profileId, expiresAt });
  setSessionCookie(res, raw, SESSION_DURATION_MS);
  return raw;
}

async function generateUniqueRequestNumber(): Promise<string> {
  const countRows = await db.select({ cnt: sql<number>`count(*)::int` }).from(maintenanceRequests);
  const base = 1001 + (countRows[0]?.cnt ?? 0);
  const suffix = crypto.randomInt(10, 99);
  const candidate = `SYN-${base}`;
  const existing = await db
    .select({ id: maintenanceRequests.id })
    .from(maintenanceRequests)
    .where(eq(maintenanceRequests.requestNumber, candidate))
    .limit(1);
  return existing[0] ? `SYN-${base}${suffix}` : candidate;
}

function handleServerError(res: Response, err: unknown, fallbackMessage: string) {
  console.error(fallbackMessage, err);
  res.status(500).json({ error: fallbackMessage });
}

// ============================================================
// PUBLIC ENDPOINTS
// ============================================================

app.get('/api/categories', async (_req, res) => {
  try {
    const rows = await db
      .select()
      .from(serviceCategories)
      .orderBy(serviceCategories.sortOrder);
    res.json({ categories: rows });
  } catch (err) {
    handleServerError(res, err, 'تعذر تحميل فئات الصيانة.');
  }
});

app.get('/api/public/overview', async (_req, res) => {
  try {
    const categories = await db
      .select()
      .from(serviceCategories)
      .where(eq(serviceCategories.isActive, true))
      .orderBy(serviceCategories.sortOrder);

    const featuredRows = await db
      .select({
        id: profiles.id,
        fullName: profiles.fullName,
        city: profiles.city,
        avatarUrl: profiles.avatarUrl,
        isDemo: profiles.isDemo,
        specialty: technicianProfiles.specialty,
        yearsExperience: technicianProfiles.yearsExperience,
        bio: technicianProfiles.bio,
        serviceAreas: technicianProfiles.serviceAreas,
        availabilityStatus: technicianProfiles.availabilityStatus,
        verificationStatus: technicianProfiles.verificationStatus,
        ratingAvg: technicianProfiles.ratingAvg,
        reviewsCount: technicianProfiles.reviewsCount,
        completedJobsCount: technicianProfiles.completedJobsCount,
      })
      .from(technicianProfiles)
      .innerJoin(profiles, eq(technicianProfiles.profileId, profiles.id))
      .where(
        and(
          eq(technicianProfiles.verificationStatus, 'approved'),
          eq(profiles.isActive, true),
        ),
      )
      .orderBy(desc(technicianProfiles.ratingAvg), desc(technicianProfiles.completedJobsCount))
      .limit(6);

    const reviewRows = await db
      .select({
        id: reviews.id,
        rating: reviews.rating,
        comment: reviews.comment,
        createdAt: reviews.createdAt,
        customerName: profiles.fullName,
        accountType: profiles.accountType,
        companyName: profiles.companyName,
        isDemo: profiles.isDemo,
      })
      .from(reviews)
      .innerJoin(profiles, eq(reviews.customerId, profiles.id))
      .orderBy(desc(reviews.createdAt))
      .limit(3);

    const [techCount] = await db
      .select({ cnt: sql<number>`count(*)::int` })
      .from(technicianProfiles)
      .where(eq(technicianProfiles.verificationStatus, 'approved'));

    const [completedCount] = await db
      .select({ cnt: sql<number>`count(*)::int` })
      .from(maintenanceRequests)
      .where(eq(maintenanceRequests.status, 'completed'));

    const [customerCount] = await db
      .select({ cnt: sql<number>`count(*)::int` })
      .from(profiles)
      .where(eq(profiles.role, 'customer'));

    res.json({
      categories,
      featuredTechnicians: featuredRows,
      testimonials: reviewRows,
      stats: {
        approvedTechnicians: techCount?.cnt ?? 0,
        completedRequests: completedCount?.cnt ?? 0,
        registeredCustomers: customerCount?.cnt ?? 0,
      },
    });
  } catch (err) {
    handleServerError(res, err, 'تعذر تحميل بيانات الصفحة الرئيسية.');
  }
});

app.get('/api/technicians/public/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'معرف الفني غير صحيح.' });
    return;
  }
  try {
    const rows = await db
      .select({
        id: profiles.id,
        fullName: profiles.fullName,
        city: profiles.city,
        avatarUrl: profiles.avatarUrl,
        isDemo: profiles.isDemo,
        specialty: technicianProfiles.specialty,
        yearsExperience: technicianProfiles.yearsExperience,
        bio: technicianProfiles.bio,
        serviceAreas: technicianProfiles.serviceAreas,
        availabilityStatus: technicianProfiles.availabilityStatus,
        verificationStatus: technicianProfiles.verificationStatus,
        ratingAvg: technicianProfiles.ratingAvg,
        reviewsCount: technicianProfiles.reviewsCount,
        completedJobsCount: technicianProfiles.completedJobsCount,
      })
      .from(profiles)
      .innerJoin(technicianProfiles, eq(technicianProfiles.profileId, profiles.id))
      .where(eq(profiles.id, id))
      .limit(1);

    if (!rows[0]) {
      res.status(404).json({ error: 'لم يتم العثور على ملف الفني.' });
      return;
    }

    const recentReviews = await db
      .select({
        id: reviews.id,
        rating: reviews.rating,
        comment: reviews.comment,
        createdAt: reviews.createdAt,
        customerName: profiles.fullName,
      })
      .from(reviews)
      .innerJoin(profiles, eq(reviews.customerId, profiles.id))
      .where(eq(reviews.technicianId, id))
      .orderBy(desc(reviews.createdAt))
      .limit(10);

    res.json({ technician: { ...rows[0], recentReviews } });
  } catch (err) {
    handleServerError(res, err, 'تعذر تحميل ملف الفني.');
  }
});

// ============================================================
// AUTH ENDPOINTS
// ============================================================

app.get('/api/auth/me', optionalAuth, (req: AuthRequest, res) => {
  res.json({ user: req.profile ?? null });
});

const OTP_EXPIRY_SECONDS = 5 * 60; // 5 minutes
const OTP_RESEND_COOLDOWN_SECONDS = 60;
const OTP_MAX_SENDS_PER_PHONE_PER_HOUR = 5;
const OTP_MAX_SENDS_PER_IP_PER_HOUR = 15;
const OTP_MAX_VERIFY_ATTEMPTS = 5;

// In-memory sliding window IP rate limiter (supplements per-phone DB rate limits)
const otpIpHits = new Map<string, number[]>();

function checkIpOtpRateLimit(ip: string): boolean {
  const now = Date.now();
  const hourAgo = now - 60 * 60 * 1000;
  const recent = (otpIpHits.get(ip) ?? []).filter((ts) => ts > hourAgo);
  if (recent.length >= OTP_MAX_SENDS_PER_IP_PER_HOUR) {
    otpIpHits.set(ip, recent);
    return false;
  }
  recent.push(now);
  otpIpHits.set(ip, recent);
  return true;
}

function buildPhoneMatchCondition(norm: { e164: string; localWithZero: string; localDigits: string }) {
  return or(
    eq(profiles.phone, norm.e164),
    eq(profiles.phone, norm.localWithZero),
    eq(profiles.phone, norm.localDigits),
  );
}

app.get('/api/auth/sms-status', (_req, res) => {
  res.json({ configured: isSmsProviderConfigured() });
});

const otpSendSchema = z.object({
  dialCode: z.string().trim().min(2).max(6),
  phone: z.string().trim().min(6, 'يرجى إدخال رقم الجوال').max(25),
  purpose: z.enum(['login', 'register_customer', 'register_technician']),
});

app.post('/api/auth/otp/send', async (req, res) => {
  const parsed = otpSendSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'بيانات رقم الجوال غير صحيحة.' });
    return;
  }

  const norm = normalizeAndValidatePhone(parsed.data.dialCode, parsed.data.phone);
  if (!norm.valid) {
    res.status(400).json({ error: norm.error || 'رقم الجوال غير صحيح.' });
    return;
  }

  const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
  if (!checkIpOtpRateLimit(clientIp)) {
    res.status(429).json({
      error: 'تم تجاوز الحد المسموح لطلبات رمز التحقق من هذا العنوان. يرجى المحاولة لاحقاً.',
    });
    return;
  }

  try {
    // Check account existence/uniqueness rules before dispatching SMS
    const existingRows = await db
      .select({ id: profiles.id, isActive: profiles.isActive })
      .from(profiles)
      .where(and(eq(profiles.isDemo, false), buildPhoneMatchCondition(norm)))
      .limit(1);

    const existingUser = existingRows[0];

    if (parsed.data.purpose === 'login') {
      if (!existingUser) {
        res.status(404).json({
          error: 'رقم الجوال غير مسجل لدينا. يرجى إنشاء حساب جديد كعميل أو فني صيانة.',
        });
        return;
      }
      if (!existingUser.isActive) {
        res.status(403).json({ error: 'تم تعليق هذا الحساب من قبل الإدارة.' });
        return;
      }
    } else if (existingUser) {
      res.status(409).json({
        error: 'رقم الجوال هذا مسجل مسبقاً. يرجى تسجيل الدخول بدلاً من إنشاء حساب جديد.',
      });
      return;
    }

    // Per-phone DB rate limiting (60s cooldown + max 5 codes per hour)
    const now = Date.now();
    const hourAgo = new Date(now - 60 * 60 * 1000);
    const recentOtps = await db
      .select({ createdAt: otpCodes.createdAt })
      .from(otpCodes)
      .where(and(eq(otpCodes.phoneE164, norm.e164), gte(otpCodes.createdAt, hourAgo)))
      .orderBy(desc(otpCodes.createdAt));

    if (recentOtps.length > 0) {
      const elapsedSeconds = Math.floor((now - new Date(recentOtps[0].createdAt).getTime()) / 1000);
      if (elapsedSeconds < OTP_RESEND_COOLDOWN_SECONDS) {
        const retryAfterSeconds = OTP_RESEND_COOLDOWN_SECONDS - elapsedSeconds;
        res.status(429).json({
          error: `يرجى الانتظار ${retryAfterSeconds} ثانية قبل طلب رمز تحقق جديد.`,
          retryAfterSeconds,
        });
        return;
      }
    }

    if (recentOtps.length >= OTP_MAX_SENDS_PER_PHONE_PER_HOUR) {
      res.status(429).json({
        error: 'تم تجاوز الحد الأقصى لإرسال رموز التحقق لهذا الرقم خلال ساعة. يرجى المحاولة لاحقاً.',
      });
      return;
    }

    // Never simulate OTP delivery or return/log verification codes
    if (!isSmsProviderConfigured()) {
      res.status(503).json({
        error:
          'خدمة إرسال الرسائل النصية (SMS) غير مفعّلة بعد على الخادم. يرجى إضافة بيانات مزود Twilio (TWILIO_ACCOUNT_SID و TWILIO_AUTH_TOKEN و TWILIO_FROM_NUMBER) في إعدادات الخادم لتفعيل التحقق الحقيقي.',
        smsConfigured: false,
      });
      return;
    }

    const code = crypto.randomInt(100000, 1000000).toString();
    const smsResult = await sendOtpSms(norm.e164, code);
    if (!smsResult.sent) {
      res.status(502).json({
        error: smsResult.error || 'تعذر إرسال رمز التحقق عبر الرسائل النصية حالياً.',
      });
      return;
    }

    const otpHash = hashOtpCode(norm.e164, code);
    const expiresAt = new Date(now + OTP_EXPIRY_SECONDS * 1000);

    await db.insert(otpCodes).values({
      phoneE164: norm.e164,
      otpHash,
      purpose: parsed.data.purpose,
      attempts: 0,
      maxAttempts: OTP_MAX_VERIFY_ATTEMPTS,
      expiresAt,
      requestIp: clientIp,
    });

    res.json({
      ok: true,
      phoneE164: norm.e164,
      expiresInSeconds: OTP_EXPIRY_SECONDS,
      resendCooldownSeconds: OTP_RESEND_COOLDOWN_SECONDS,
    });
  } catch (err) {
    handleServerError(res, err, 'تعذر إرسال رمز التحقق حالياً.');
  }
});

const otpVerifySchema = z.object({
  dialCode: z.string().trim().min(2).max(6),
  phone: z.string().trim().min(6, 'يرجى إدخال رقم الجوال').max(25),
  code: z.string().trim().min(4, 'يرجى إدخال رمز التحقق المكون من 6 أرقام').max(10),
  purpose: z.enum(['login', 'register_customer', 'register_technician']),
  // Registration fields (required when purpose !== 'login')
  fullName: z.string().trim().min(2, 'يرجى إدخال الاسم الكامل').max(120).optional(),
  city: z.string().trim().min(2).max(60).optional().default('صنعاء'),
  avatarUrl: z.string().optional().nullable(),
  // Technician-specific
  specialty: z.enum(ALLOWED_CATEGORIES).optional(),
  yearsExperience: z.coerce.number().int().min(0).max(60).optional(),
  bio: z.string().trim().max(1000).optional(),
  serviceAreas: z.array(z.string().trim().min(2).max(50)).max(10).optional(),
});

app.post('/api/auth/otp/verify', async (req, res) => {
  const parsed = otpVerifySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'بيانات التحقق غير مكتملة.' });
    return;
  }

  const data = parsed.data;
  const norm = normalizeAndValidatePhone(data.dialCode, data.phone);
  if (!norm.valid) {
    res.status(400).json({ error: norm.error || 'رقم الجوال غير صحيح.' });
    return;
  }

  const cleanCode = normalizeDigits(data.code);
  if (!/^\d{6}$/.test(cleanCode)) {
    res.status(400).json({ error: 'رمز التحقق يجب أن يتكون من 6 أرقام.' });
    return;
  }

  // Validate registration fields before consuming OTP
  if (data.purpose === 'register_customer' || data.purpose === 'register_technician') {
    if (!data.fullName || data.fullName.trim().length < 2) {
      res.status(400).json({ error: 'يرجى إدخال الاسم الكامل.' });
      return;
    }
    if (data.avatarUrl && !isValidImageUrl(data.avatarUrl)) {
      res.status(400).json({ error: 'صيغة الصورة الشخصية غير مدعومة.' });
      return;
    }
  }

  if (data.purpose === 'register_technician') {
    if (!data.specialty) {
      res.status(400).json({ error: 'يرجى اختيار التخصص الفني.' });
      return;
    }
    if (!data.serviceAreas || data.serviceAreas.length === 0) {
      res.status(400).json({ error: 'يرجى تحديد منطقة خدمة واحدة على الأقل.' });
      return;
    }
  }

  try {
    const otpRows = await db
      .select()
      .from(otpCodes)
      .where(
        and(
          eq(otpCodes.phoneE164, norm.e164),
          eq(otpCodes.purpose, data.purpose),
          isNull(otpCodes.consumedAt),
        ),
      )
      .orderBy(desc(otpCodes.createdAt))
      .limit(1);

    const latestOtp = otpRows[0];
    if (!latestOtp) {
      res.status(400).json({
        error: 'لا يوجد رمز تحقق نشط لهذا الرقم. يرجى طلب رمز تحقق جديد.',
      });
      return;
    }

    if (new Date(latestOtp.expiresAt).getTime() < Date.now()) {
      res.status(400).json({
        error: 'انتهت صلاحية رمز التحقق. يرجى طلب رمز جديد.',
      });
      return;
    }

    if (latestOtp.attempts >= latestOtp.maxAttempts) {
      res.status(429).json({
        error: 'تم تجاوز عدد المحاولات المسموح به لهذا الرمز. يرجى طلب رمز تحقق جديد.',
      });
      return;
    }

    if (!verifyOtpHash(norm.e164, cleanCode, latestOtp.otpHash)) {
      const nextAttempts = latestOtp.attempts + 1;
      await db
        .update(otpCodes)
        .set({ attempts: nextAttempts })
        .where(eq(otpCodes.id, latestOtp.id));
      const remaining = Math.max(0, latestOtp.maxAttempts - nextAttempts);
      res.status(400).json({
        error:
          remaining > 0
            ? `رمز التحقق غير صحيح. المحاولات المتبقية: ${remaining}.`
            : 'رمز التحقق غير صحيح وتم إقفال هذا الرمز. يرجى طلب رمز جديد.',
      });
      return;
    }

    // Atomically mark OTP as consumed to prevent replay
    const consumed = await db
      .update(otpCodes)
      .set({ consumedAt: new Date() })
      .where(and(eq(otpCodes.id, latestOtp.id), isNull(otpCodes.consumedAt)))
      .returning({ id: otpCodes.id });

    if (!consumed[0]) {
      res.status(409).json({ error: 'تم استخدام رمز التحقق هذا مسبقاً. يرجى طلب رمز جديد.' });
      return;
    }

    if (data.purpose === 'login') {
      const userRows = await db
        .select({ id: profiles.id, isActive: profiles.isActive })
        .from(profiles)
        .where(and(eq(profiles.isDemo, false), buildPhoneMatchCondition(norm)))
        .limit(1);

      const user = userRows[0];
      if (!user) {
        res.status(404).json({ error: 'لم يتم العثور على حساب مرتبط بهذا الرقم.' });
        return;
      }
      if (!user.isActive) {
        res.status(403).json({ error: 'تم تعليق هذا الحساب من قبل الإدارة.' });
        return;
      }

      const token = await createSessionForProfile(user.id, res);
      const fullProfile = await loadProfileById(user.id);
      res.json({ user: fullProfile, token });
      return;
    }

    // Registration: re-check uniqueness to avoid duplicate accounts on same phone
    const existingCheck = await db
      .select({ id: profiles.id })
      .from(profiles)
      .where(and(eq(profiles.isDemo, false), buildPhoneMatchCondition(norm)))
      .limit(1);

    if (existingCheck[0]) {
      res.status(409).json({
        error: 'رقم الجوال هذا مسجل مسبقاً. يرجى تسجيل الدخول بدلاً من إنشاء حساب جديد.',
      });
      return;
    }

    const assignedRole = data.purpose === 'register_technician' ? 'technician' : 'customer';

    const inserted = await db
      .insert(profiles)
      .values({
        uid: `phone-${crypto.randomUUID()}`,
        email: null,
        phone: norm.e164,
        passwordHash: null,
        fullName: data.fullName!.trim(),
        role: assignedRole,
        accountType: 'individual',
        companyName: null,
        city: data.city || 'صنعاء',
        avatarUrl: data.avatarUrl ?? null,
        isActive: true,
        isDemo: false,
      })
      .returning({ id: profiles.id });

    const profileId = inserted[0].id;

    if (assignedRole === 'technician') {
      await db.insert(technicianProfiles).values({
        profileId,
        specialty: data.specialty!,
        yearsExperience: data.yearsExperience ?? 1,
        bio: data.bio || '',
        serviceAreas: data.serviceAreas ?? [data.city || 'صنعاء'],
        availabilityStatus: 'available',
        verificationStatus: 'pending',
      });

      const admins = await db
        .select({ id: profiles.id })
        .from(profiles)
        .where(and(eq(profiles.role, 'admin'), eq(profiles.isDemo, false)));
      if (admins.length > 0) {
        await db.insert(notifications).values(
          admins.map((a) => ({
            userId: a.id,
            title: 'طلب اعتماد فني جديد',
            body: `سجّل الفني ${data.fullName!.trim()} وهو بانتظار المراجعة والاعتماد.`,
            type: 'verification',
            relatedRequestId: null,
          })),
        );
      }
    }

    const token = await createSessionForProfile(profileId, res);
    const fullProfile = await loadProfileById(profileId);
    res.status(201).json({ user: fullProfile, token });
  } catch (err) {
    handleServerError(res, err, 'حدث خطأ أثناء التحقق من الرمز.');
  }
});

const demoSwitchSchema = z.object({
  accountKey: z.enum(['customer', 'business', 'plumber', 'ac', 'admin']),
});

const DEMO_UID_MAP: Record<string, string> = {
  customer: 'demo-customer-individual',
  business: 'demo-customer-business',
  plumber: 'demo-tech-plumber',
  ac: 'demo-tech-ac',
  admin: 'demo-admin',
};

app.post('/api/auth/demo-session', async (req, res) => {
  const parsed = demoSwitchSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'الحساب التجريبي غير معروف.' });
    return;
  }
  const uid = DEMO_UID_MAP[parsed.data.accountKey];
  try {
    const rows = await db
      .select({ id: profiles.id, isActive: profiles.isActive })
      .from(profiles)
      .where(and(eq(profiles.uid, uid), eq(profiles.isDemo, true)))
      .limit(1);
    if (!rows[0]) {
      res.status(404).json({ error: 'الحساب التجريبي غير متوفر.' });
      return;
    }
    const token = await createSessionForProfile(rows[0].id, res);
    const fullProfile = await loadProfileById(rows[0].id);
    res.json({ user: fullProfile, token });
  } catch (err) {
    handleServerError(res, err, 'تعذر تشغيل الوضع التجريبي.');
  }
});

app.post('/api/auth/logout', async (req, res) => {
  try {
    const { token } = extractBearerOrCookie(req);
    if (token) {
      await db.delete(sessions).where(eq(sessions.tokenHash, hashToken(token)));
    }
  } catch (err) {
    console.error('Logout error:', err);
  }
  clearSessionCookie(res);
  res.json({ ok: true });
});

// ============================================================
// PROFILE UPDATES
// ============================================================

const updateProfileSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  phone: z.string().trim().min(6).max(25).optional(),
  city: z.string().trim().min(2).max(60).optional(),
  accountType: z.enum(['individual', 'business']).optional(),
  companyName: z.string().trim().max(120).optional().nullable(),
  avatarUrl: z.string().optional().nullable(),
  // Optional technician setup/update
  specialty: z.enum(ALLOWED_CATEGORIES).optional(),
  yearsExperience: z.coerce.number().int().min(0).max(60).optional(),
  bio: z.string().trim().max(1000).optional(),
  serviceAreas: z.array(z.string().trim().min(2).max(50)).max(10).optional(),
  availabilityStatus: z.enum(['available', 'busy', 'offline']).optional(),
});

app.patch('/api/profile', requireAuth, async (req: AuthRequest, res) => {
  const parsed = updateProfileSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'بيانات الملف الشخصي غير صحيحة.' });
    return;
  }

  const data = parsed.data;
  if (data.avatarUrl && !isValidImageUrl(data.avatarUrl)) {
    res.status(400).json({ error: 'صيغة الصورة الشخصية غير مدعومة.' });
    return;
  }

  try {
    const me = req.profile!;
    await db
      .update(profiles)
      .set({
        fullName: data.fullName ?? me.fullName,
        phone: data.phone ?? me.phone,
        city: data.city ?? me.city,
        accountType: me.role === 'customer' ? data.accountType ?? me.accountType : me.accountType,
        companyName: data.companyName !== undefined ? data.companyName : me.companyName,
        avatarUrl: data.avatarUrl !== undefined ? data.avatarUrl : me.avatarUrl,
        updatedAt: new Date(),
      })
      .where(eq(profiles.id, me.id));

    if (me.role === 'technician' && me.technicianProfile) {
      await db
        .update(technicianProfiles)
        .set({
          specialty: data.specialty ?? me.technicianProfile.specialty,
          yearsExperience: data.yearsExperience ?? me.technicianProfile.yearsExperience,
          bio: data.bio ?? me.technicianProfile.bio,
          serviceAreas: data.serviceAreas ?? me.technicianProfile.serviceAreas,
          availabilityStatus: data.availabilityStatus ?? me.technicianProfile.availabilityStatus,
          updatedAt: new Date(),
        })
        .where(eq(technicianProfiles.profileId, me.id));
    }

    const updated = await loadProfileById(me.id);
    res.json({ user: updated });
  } catch (err) {
    handleServerError(res, err, 'تعذر تحديث الملف الشخصي.');
  }
});

// ============================================================
// MULTIMEDIA ATTACHMENTS (PRIVATE, AUTHORIZED, RANGE-STREAMED)
// ============================================================

async function cleanupAbandonedDraftAttachments(): Promise<void> {
  try {
    const cutoff = new Date(Date.now() - 6 * 60 * 60 * 1000); // 6 hours
    const stale = await db
      .select({ id: requestAttachments.id, storagePath: requestAttachments.storagePath })
      .from(requestAttachments)
      .where(and(isNull(requestAttachments.requestId), lt(requestAttachments.createdAt, cutoff)));
    for (const item of stale) {
      safeUnlink(item.storagePath);
      await db.delete(requestAttachments).where(eq(requestAttachments.id, item.id));
    }
  } catch (err) {
    console.error('Cleanup abandoned attachments error:', err);
  }
}

async function canAccessRequestRecord(
  me: NonNullable<AuthRequest['profile']>,
  request: typeof maintenanceRequests.$inferSelect,
): Promise<boolean> {
  const isOwner = me.role === 'customer' && request.customerId === me.id;
  const isAssignedTech = me.role === 'technician' && request.assignedTechnicianId === me.id;
  const isAdminAllowed = me.role === 'admin' && (!me.isDemo || request.isDemo);
  if (isOwner || isAssignedTech || isAdminAllowed) return true;

  if (me.role === 'technician') {
    const tp = me.technicianProfile;
    if (
      tp &&
      tp.verificationStatus === 'approved' &&
      tp.specialty === request.categorySlug &&
      request.isDemo === me.isDemo
    ) {
      const areas = tp.serviceAreas ?? [];
      if (
        (areas.length === 0 || areas.includes(request.city)) &&
        ['pending', 'receiving_offers'].includes(request.status)
      ) {
        return true;
      }
    }
    const ownOffer = await db
      .select({ id: technicianOffers.id })
      .from(technicianOffers)
      .where(
        and(eq(technicianOffers.requestId, request.id), eq(technicianOffers.technicianId, me.id)),
      )
      .limit(1);
    if (ownOffer[0]) return true;
  }

  return false;
}

function serializeAttachment(row: typeof requestAttachments.$inferSelect) {
  return {
    id: row.id,
    requestId: row.requestId,
    fileType: row.fileType as 'audio' | 'image' | 'video',
    originalFilename: row.originalFilename,
    mimeType: row.mimeType,
    fileSize: row.fileSize,
    durationSeconds: row.durationSeconds,
    url: `/api/attachments/${row.id}`,
    createdAt: row.createdAt.toISOString(),
  };
}

app.post('/api/attachments', requireAuth, requireRole('customer'), (req: AuthRequest, res: Response) => {
  attachmentUpload.single('file')(req, res, async (uploadErr: unknown) => {
    if (uploadErr) {
      const msg =
        uploadErr instanceof Error && uploadErr.message.includes('File too large')
          ? `حجم الملف يتجاوز الحد الأقصى المسموح (${Math.round(MEDIA_LIMITS.maxVideoBytes / (1024 * 1024))} م.ب).`
          : uploadErr instanceof Error
            ? uploadErr.message
            : 'تعذر رفع الملف المرفق.';
      res.status(400).json({ error: msg });
      return;
    }

    const file = req.file;
    if (!file) {
      res.status(400).json({ error: 'يرجى اختيار ملف للرفع.' });
      return;
    }

    const me = req.profile!;
    const cleanMime = normalizeMime(file.mimetype);
    const fileType = classifyMimeType(cleanMime);
    if (!fileType) {
      safeUnlink(file.filename);
      res.status(400).json({ error: 'صيغة الملف غير مدعومة.' });
      return;
    }

    const maxBytes = getMaxBytesForType(fileType);
    if (file.size > maxBytes) {
      safeUnlink(file.filename);
      const maxMb = Math.round(maxBytes / (1024 * 1024));
      const labelAr = fileType === 'audio' ? 'التسجيل الصوتي' : fileType === 'image' ? 'الصورة' : 'الفيديو';
      res.status(400).json({
        error: `حجم ${labelAr} يتجاوز الحد المسموح (${maxMb} م.ب).`,
      });
      return;
    }

    const resolvedPath = resolveSafeAttachmentPath(file.filename);
    if (!resolvedPath || !verifyFileMagicBytes(resolvedPath, fileType)) {
      safeUnlink(file.filename);
      res.status(400).json({ error: 'محتوى الملف غير مطابق للصيغة المدعومة.' });
      return;
    }

    // Optional duration check (for audio/video)
    const rawDuration = req.body?.durationSeconds;
    const durationSeconds =
      rawDuration !== undefined && rawDuration !== '' && Number.isFinite(Number(rawDuration))
        ? Math.max(0, Number(rawDuration))
        : null;

    if (fileType === 'audio' && durationSeconds && durationSeconds > MEDIA_LIMITS.maxAudioDurationSeconds + 3) {
      safeUnlink(file.filename);
      res.status(400).json({
        error: `مدة التسجيل الصوتي يجب ألا تتجاوز ${Math.round(MEDIA_LIMITS.maxAudioDurationSeconds / 60)} دقائق.`,
      });
      return;
    }
    if (fileType === 'video' && durationSeconds && durationSeconds > MEDIA_LIMITS.maxVideoDurationSeconds + 5) {
      safeUnlink(file.filename);
      res.status(400).json({
        error: `مدة الفيديو يجب ألا تتجاوز ${MEDIA_LIMITS.maxVideoDurationSeconds} ثانية.`,
      });
      return;
    }

    // Optional requestId binding
    let linkedRequestId: number | null = null;
    if (req.body?.requestId) {
      const candidateId = Number(req.body.requestId);
      if (!Number.isInteger(candidateId) || candidateId <= 0) {
        safeUnlink(file.filename);
        res.status(400).json({ error: 'معرف الطلب غير صحيح.' });
        return;
      }
      const [reqRow] = await db
        .select()
        .from(maintenanceRequests)
        .where(eq(maintenanceRequests.id, candidateId))
        .limit(1);
      if (!reqRow || reqRow.customerId !== me.id) {
        safeUnlink(file.filename);
        res.status(403).json({ error: 'لا تملك صلاحية إضافة مرفقات لهذا الطلب.' });
        return;
      }
      linkedRequestId = reqRow.id;
    }

    try {
      // Opportunistically clean abandoned drafts
      void cleanupAbandonedDraftAttachments();

      // Check per-type count limits for user's draft or linked request
      const existingRows = await db
        .select({ fileType: requestAttachments.fileType })
        .from(requestAttachments)
        .where(
          linkedRequestId
            ? eq(requestAttachments.requestId, linkedRequestId)
            : and(eq(requestAttachments.uploadedBy, me.id), isNull(requestAttachments.requestId)),
        );
      const countOfType = existingRows.filter((r) => r.fileType === fileType).length;
      const maxCount =
        fileType === 'audio'
          ? MEDIA_LIMITS.maxAudiosPerRequest
          : fileType === 'image'
            ? MEDIA_LIMITS.maxImagesPerRequest
            : MEDIA_LIMITS.maxVideosPerRequest;
      if (countOfType >= maxCount) {
        safeUnlink(file.filename);
        res.status(400).json({ error: `تم الوصول للحد الأقصى لهذا النوع من المرفقات (${maxCount}).` });
        return;
      }

      const safeName = sanitizeOriginalFilename(
        file.originalname,
        `${fileType}-${Date.now()}${path.extname(file.filename)}`,
      );

      const [inserted] = await db
        .insert(requestAttachments)
        .values({
          requestId: linkedRequestId,
          fileType,
          storagePath: file.filename,
          originalFilename: safeName,
          mimeType: cleanMime,
          fileSize: file.size,
          durationSeconds,
          uploadedBy: me.id,
        })
        .returning();

      res.status(201).json({ attachment: serializeAttachment(inserted) });
    } catch (err) {
      safeUnlink(file.filename);
      handleServerError(res, err, 'تعذر حفظ المرفق حالياً.');
    }
  });
});

app.get('/api/attachments/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'معرف المرفق غير صحيح.' });
    return;
  }

  const me = req.profile!;
  try {
    const [att] = await db
      .select()
      .from(requestAttachments)
      .where(eq(requestAttachments.id, id))
      .limit(1);

    if (!att) {
      res.status(404).json({ error: 'المرفق غير موجود.' });
      return;
    }

    if (att.requestId === null) {
      if (att.uploadedBy !== me.id && !(me.role === 'admin' && !me.isDemo)) {
        res.status(403).json({ error: 'لا تملك صلاحية الوصول إلى هذا المرفق.' });
        return;
      }
    } else {
      const [request] = await db
        .select()
        .from(maintenanceRequests)
        .where(eq(maintenanceRequests.id, att.requestId))
        .limit(1);
      if (!request) {
        res.status(404).json({ error: 'الطلب المرتبط غير موجود.' });
        return;
      }
      const allowed = await canAccessRequestRecord(me, request);
      if (!allowed) {
        res.status(403).json({ error: 'لا تملك صلاحية الوصول إلى مرفقات هذا الطلب.' });
        return;
      }
    }

    const filePath = resolveSafeAttachmentPath(att.storagePath);
    if (!filePath || !fs.existsSync(filePath)) {
      res.status(404).json({ error: 'ملف المرفق غير متوفر على الخادم.' });
      return;
    }

    const stat = fs.statSync(filePath);
    const total = stat.size;
    const rangeHeader = req.headers.range;

    res.setHeader('Content-Type', att.mimeType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, max-age=3600');
    res.setHeader('Accept-Ranges', 'bytes');

    if (rangeHeader && /^bytes=\d*-\d*$/.test(rangeHeader)) {
      const parts = rangeHeader.replace(/bytes=/, '').split('-');
      const start = parts[0] ? Number.parseInt(parts[0], 10) : 0;
      const end = parts[1] ? Math.min(Number.parseInt(parts[1], 10), total - 1) : total - 1;
      if (Number.isNaN(start) || Number.isNaN(end) || start > end || start >= total) {
        res.status(416).setHeader('Content-Range', `bytes */${total}`).end();
        return;
      }
      res.status(206);
      res.setHeader('Content-Range', `bytes ${start}-${end}/${total}`);
      res.setHeader('Content-Length', end - start + 1);
      fs.createReadStream(filePath, { start, end }).pipe(res);
      return;
    }

    res.setHeader('Content-Length', total);
    fs.createReadStream(filePath).pipe(res);
  } catch (err) {
    handleServerError(res, err, 'تعذر تحميل المرفق.');
  }
});

app.delete('/api/attachments/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'معرف المرفق غير صحيح.' });
    return;
  }

  const me = req.profile!;
  try {
    const [att] = await db
      .select()
      .from(requestAttachments)
      .where(eq(requestAttachments.id, id))
      .limit(1);

    if (!att) {
      res.status(404).json({ error: 'المرفق غير موجود.' });
      return;
    }

    const isOwner = att.uploadedBy === me.id;
    const isAdmin = me.role === 'admin' && !me.isDemo;
    if (!isOwner && !isAdmin) {
      res.status(403).json({ error: 'لا تملك صلاحية حذف هذا المرفق.' });
      return;
    }

    await db.delete(requestAttachments).where(eq(requestAttachments.id, att.id));
    safeUnlink(att.storagePath);
    res.json({ ok: true });
  } catch (err) {
    handleServerError(res, err, 'تعذر حذف المرفق.');
  }
});

// ============================================================
// CONVERSATIONS INBOX
// ============================================================

app.get('/api/conversations', requireAuth, async (req: AuthRequest, res: Response) => {
  const me = req.profile!;
  try {
    const convRows =
      me.role === 'customer'
        ? await db
            .select()
            .from(conversations)
            .where(eq(conversations.customerId, me.id))
            .orderBy(desc(conversations.createdAt))
        : me.role === 'technician'
          ? await db
              .select()
              .from(conversations)
              .where(eq(conversations.technicianId, me.id))
              .orderBy(desc(conversations.createdAt))
          : await db.select().from(conversations).orderBy(desc(conversations.createdAt));

    if (convRows.length === 0) {
      res.json({ conversations: [] });
      return;
    }

    const reqIds = convRows.map((c) => c.requestId);
    const reqRows = await db
      .select()
      .from(maintenanceRequests)
      .where(inArray(maintenanceRequests.id, reqIds));
    const reqMap = new Map(reqRows.map((r) => [r.id, r]));

    const userIds = Array.from(
      new Set(convRows.flatMap((c) => [c.customerId, c.technicianId])),
    );
    const pRows = await db.select().from(profiles).where(inArray(profiles.id, userIds));
    const pMap = new Map(pRows.map((p) => [p.id, p]));

    const convIds = convRows.map((c) => c.id);
    const msgRows = await db
      .select()
      .from(messages)
      .where(inArray(messages.conversationId, convIds))
      .orderBy(desc(messages.createdAt));

    const lastMsgMap = new Map<number, typeof messages.$inferSelect>();
    const unreadMap = new Map<number, number>();
    for (const m of msgRows) {
      if (!lastMsgMap.has(m.conversationId)) lastMsgMap.set(m.conversationId, m);
      if (!m.isRead && m.senderId !== me.id) {
        unreadMap.set(m.conversationId, (unreadMap.get(m.conversationId) ?? 0) + 1);
      }
    }

    const result = convRows
      .map((c) => {
        const request = reqMap.get(c.requestId);
        if (!request) return null;
        if (me.role === 'admin' && me.isDemo && !request.isDemo) return null;
        const otherId = me.id === c.customerId ? c.technicianId : c.customerId;
        const other = pMap.get(otherId);
        const last = lastMsgMap.get(c.id);
        return {
          id: c.id,
          requestId: c.requestId,
          requestNumber: request.requestNumber,
          problemType: request.problemType,
          categorySlug: request.categorySlug,
          requestStatus: request.status,
          otherPartyName: other?.fullName ?? 'مستخدم صيانتي',
          otherPartyAvatar: other?.avatarUrl ?? null,
          otherPartyRole: (other?.role ?? 'technician') as 'customer' | 'technician' | 'admin',
          lastMessageBody: last?.body ?? null,
          lastMessageAt: last ? last.createdAt.toISOString() : null,
          unreadCount: unreadMap.get(c.id) ?? 0,
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null)
      .sort((a, b) => {
        const tA = a.lastMessageAt ? new Date(a.lastMessageAt).getTime() : 0;
        const tB = b.lastMessageAt ? new Date(b.lastMessageAt).getTime() : 0;
        return tB - tA;
      });

    res.json({ conversations: result });
  } catch (err) {
    handleServerError(res, err, 'تعذر تحميل المحادثات.');
  }
});

// ============================================================
// MAINTENANCE REQUESTS & WORKFLOW
// ============================================================

app.get('/api/requests', requireAuth, async (req: AuthRequest, res) => {
  const me = req.profile!;
  const statusFilter = typeof req.query.status === 'string' ? req.query.status : '';
  const categoryFilter = typeof req.query.category === 'string' ? req.query.category : '';

  try {
    let rows: Array<typeof maintenanceRequests.$inferSelect> = [];

    if (me.role === 'customer') {
      rows = await db
        .select()
        .from(maintenanceRequests)
        .where(eq(maintenanceRequests.customerId, me.id))
        .orderBy(desc(maintenanceRequests.createdAt));
    } else if (me.role === 'technician') {
      const tp = me.technicianProfile;
      // Always include jobs assigned to this technician
      const assigned = await db
        .select()
        .from(maintenanceRequests)
        .where(eq(maintenanceRequests.assignedTechnicianId, me.id))
        .orderBy(desc(maintenanceRequests.createdAt));

      // Requests the tech has offered on
      const myOffersRows = await db
        .select({ requestId: technicianOffers.requestId })
        .from(technicianOffers)
        .where(eq(technicianOffers.technicianId, me.id));
      const offeredIds = myOffersRows.map((o) => o.requestId);

      const offeredRequests =
        offeredIds.length > 0
          ? await db
              .select()
              .from(maintenanceRequests)
              .where(inArray(maintenanceRequests.id, offeredIds))
          : [];

      let availableRequests: Array<typeof maintenanceRequests.$inferSelect> = [];
      if (tp && tp.verificationStatus === 'approved') {
        const candidates = await db
          .select()
          .from(maintenanceRequests)
          .where(
            and(
              eq(maintenanceRequests.categorySlug, tp.specialty),
              inArray(maintenanceRequests.status, ['pending', 'receiving_offers']),
              eq(maintenanceRequests.isDemo, me.isDemo),
            ),
          )
          .orderBy(desc(maintenanceRequests.createdAt));

        const areasSet = new Set(tp.serviceAreas);
        availableRequests =
          areasSet.size > 0
            ? candidates.filter((r) => areasSet.has(r.city))
            : candidates;
      }

      const merged = new Map<number, typeof maintenanceRequests.$inferSelect>();
      for (const r of [...assigned, ...offeredRequests, ...availableRequests]) {
        merged.set(r.id, r);
      }
      rows = Array.from(merged.values()).sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      );
    } else if (me.role === 'admin') {
      rows = me.isDemo
        ? await db
            .select()
            .from(maintenanceRequests)
            .where(eq(maintenanceRequests.isDemo, true))
            .orderBy(desc(maintenanceRequests.createdAt))
        : await db
            .select()
            .from(maintenanceRequests)
            .orderBy(desc(maintenanceRequests.createdAt));
    }

    if (statusFilter) {
      rows = rows.filter((r) => r.status === statusFilter);
    }
    if (categoryFilter) {
      rows = rows.filter((r) => r.categorySlug === categoryFilter);
    }

    // Enrich with customer name, assigned tech name, offers count, and own offer
    const profileIds = new Set<number>();
    const requestIds = rows.map((r) => r.id);
    for (const r of rows) {
      profileIds.add(r.customerId);
      if (r.assignedTechnicianId) profileIds.add(r.assignedTechnicianId);
    }

    const profileMap = new Map<number, typeof profiles.$inferSelect>();
    if (profileIds.size > 0) {
      const pRows = await db
        .select()
        .from(profiles)
        .where(inArray(profiles.id, Array.from(profileIds)));
      for (const p of pRows) profileMap.set(p.id, p);
    }

    const offersCountMap = new Map<number, number>();
    const myOfferMap = new Map<number, typeof technicianOffers.$inferSelect>();
    if (requestIds.length > 0) {
      const offerRows = await db
        .select()
        .from(technicianOffers)
        .where(inArray(technicianOffers.requestId, requestIds));
      for (const o of offerRows) {
        offersCountMap.set(o.requestId, (offersCountMap.get(o.requestId) ?? 0) + 1);
        if (me.role === 'technician' && o.technicianId === me.id) {
          myOfferMap.set(o.requestId, o);
        }
      }
    }

    const attachmentCountsMap = new Map<number, { audio: number; image: number; video: number; total: number }>();
    if (requestIds.length > 0) {
      const attRows = await db
        .select({
          requestId: requestAttachments.requestId,
          fileType: requestAttachments.fileType,
        })
        .from(requestAttachments)
        .where(inArray(requestAttachments.requestId, requestIds));
      for (const a of attRows) {
        if (!a.requestId) continue;
        const prev = attachmentCountsMap.get(a.requestId) ?? {
          audio: 0,
          image: 0,
          video: 0,
          total: 0,
        };
        if (a.fileType === 'audio') prev.audio += 1;
        else if (a.fileType === 'image') prev.image += 1;
        else if (a.fileType === 'video') prev.video += 1;
        prev.total += 1;
        attachmentCountsMap.set(a.requestId, prev);
      }
    }

    const enriched = rows.map((r) => {
      const customer = profileMap.get(r.customerId);
      const tech = r.assignedTechnicianId ? profileMap.get(r.assignedTechnicianId) : null;
      const isTechAssigned = me.role === 'technician' && r.assignedTechnicianId === me.id;
      const maskPrivate = me.role === 'technician' && !isTechAssigned;
      const baseCounts = attachmentCountsMap.get(r.id) ?? {
        audio: 0,
        image: 0,
        video: 0,
        total: 0,
      };
      const legacyPhotosCount = Array.isArray(r.photos) ? r.photos.length : 0;
      const combinedCounts = {
        audio: baseCounts.audio,
        image: baseCounts.image + legacyPhotosCount,
        video: baseCounts.video,
        total: baseCounts.total + legacyPhotosCount,
      };

      return {
        ...r,
        address: maskPrivate ? r.city : r.address,
        locationNotes: maskPrivate ? null : r.locationNotes,
        contactPhone: maskPrivate ? 'يظهر بعد التعيين' : r.contactPhone,
        customerName: customer?.fullName ?? 'عميل',
        customerAccountType: customer?.accountType ?? 'individual',
        customerCompanyName: customer?.companyName ?? null,
        assignedTechnicianName: tech?.fullName ?? null,
        assignedTechnicianPhone:
          me.role === 'customer' || me.role === 'admin' || isTechAssigned
            ? tech?.phone ?? null
            : null,
        assignedTechnicianAvatar: tech?.avatarUrl ?? null,
        offersCount: offersCountMap.get(r.id) ?? 0,
        myOffer: myOfferMap.get(r.id) ?? null,
        attachmentCounts: combinedCounts,
      };
    });

    res.json({ requests: enriched });
  } catch (err) {
    handleServerError(res, err, 'تعذر تحميل طلبات الصيانة.');
  }
});

const createRequestSchema = z.object({
  categorySlug: z.enum(ALLOWED_CATEGORIES),
  problemType: z.string().trim().max(140).optional().default(''),
  description: z.string().trim().max(2000).optional().default(''),
  photos: z.array(z.string()).max(6).optional().default([]),
  attachmentIds: z.array(z.coerce.number().int().positive()).max(11).optional().default([]),
  city: z.string().trim().min(2).max(60),
  address: z.string().trim().min(3, 'يرجى إدخال العنوان أو وصف الموقع').max(300),
  locationNotes: z.string().trim().max(300).optional().nullable(),
  priority: z.enum(['normal', 'urgent']).default('normal'),
  preferredDate: z.string().trim().max(40).optional().nullable(),
  preferredTime: z.string().trim().max(40).optional().nullable(),
  contactPhone: z.string().trim().min(8, 'يرجى إدخال رقم تواصل صحيح').max(25),
});

app.post('/api/requests', requireAuth, requireRole('customer'), async (req: AuthRequest, res) => {
  const parsed = createRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'بيانات الطلب غير مكتملة.' });
    return;
  }

  const data = parsed.data;
  const validPhotos = data.photos.filter((p) => isValidImageUrl(p));
  const uniqueAttachmentIds = Array.from(new Set(data.attachmentIds));

  try {
    const me = req.profile!;

    // Verify all referenced draft attachments belong to this customer and are unlinked
    let draftAttachments: Array<typeof requestAttachments.$inferSelect> = [];
    if (uniqueAttachmentIds.length > 0) {
      draftAttachments = await db
        .select()
        .from(requestAttachments)
        .where(
          and(
            inArray(requestAttachments.id, uniqueAttachmentIds),
            eq(requestAttachments.uploadedBy, me.id),
            isNull(requestAttachments.requestId),
          ),
        );
      if (draftAttachments.length !== uniqueAttachmentIds.length) {
        res.status(400).json({
          error: 'أحد المرفقات غير صالح أو لم يعد متاحاً. يرجى مراجعة المرفقات وإعادة المحاولة.',
        });
        return;
      }
    }

    const hasMedia = draftAttachments.length > 0 || validPhotos.length > 0;
    const hasText = data.description.trim().length >= 5;
    if (!hasMedia && !hasText) {
      res.status(400).json({
        error: 'يرجى شرح المشكلة بالصوت أو الصور أو الفيديو أو كتابة وصف واضح.',
      });
      return;
    }

    const catRows = await db
      .select()
      .from(serviceCategories)
      .where(and(eq(serviceCategories.slug, data.categorySlug), eq(serviceCategories.isActive, true)))
      .limit(1);

    if (!catRows[0]) {
      res.status(400).json({ error: 'فئة الصيانة المختارة غير متاحة حالياً.' });
      return;
    }

    const finalProblemType =
      data.problemType.trim() ||
      `طلب صيانة ${catRows[0].nameAr}`;
    const finalDescription =
      data.description.trim() ||
      (draftAttachments.some((a) => a.fileType === 'audio')
        ? 'تم إرفاق شرح صوتي للمشكلة من العميل.'
        : draftAttachments.some((a) => a.fileType === 'video')
          ? 'تم إرفاق فيديو يوضح المشكلة من العميل.'
          : 'تم إرفاق صور توضح المشكلة من العميل.');

    const requestNumber = await generateUniqueRequestNumber();

    const inserted = await db
      .insert(maintenanceRequests)
      .values({
        requestNumber,
        customerId: me.id,
        categoryId: catRows[0].id,
        categorySlug: data.categorySlug,
        problemType: finalProblemType,
        description: finalDescription,
        photos: validPhotos,
        city: data.city,
        address: data.address,
        locationNotes: data.locationNotes ?? null,
        priority: data.priority,
        preferredDate: data.preferredDate ?? null,
        preferredTime: data.preferredTime ?? null,
        contactPhone: data.contactPhone,
        status: 'pending',
        isDemo: me.isDemo,
      })
      .returning();

    const created = inserted[0];

    // Link all verified draft attachments to the newly created request
    if (draftAttachments.length > 0) {
      await db
        .update(requestAttachments)
        .set({ requestId: created.id })
        .where(
          and(
            inArray(
              requestAttachments.id,
              draftAttachments.map((a) => a.id),
            ),
            eq(requestAttachments.uploadedBy, me.id),
          ),
        );
    }

    // Notify approved technicians matching specialty & area (matching demo isolation)
    const techRows = await db
      .select({
        profileId: technicianProfiles.profileId,
        serviceAreas: technicianProfiles.serviceAreas,
      })
      .from(technicianProfiles)
      .innerJoin(profiles, eq(technicianProfiles.profileId, profiles.id))
      .where(
        and(
          eq(technicianProfiles.specialty, data.categorySlug),
          eq(technicianProfiles.verificationStatus, 'approved'),
          eq(profiles.isActive, true),
          eq(profiles.isDemo, me.isDemo),
        ),
      );

    const matchingTechIds = techRows
      .filter((t) => {
        const areas = Array.isArray(t.serviceAreas) ? t.serviceAreas : [];
        return areas.length === 0 || areas.includes(data.city);
      })
      .map((t) => t.profileId);

    if (matchingTechIds.length > 0) {
      await db.insert(notifications).values(
        matchingTechIds.map((techId) => ({
          userId: techId,
          title: data.priority === 'urgent' ? 'طلب صيانة عاجل جديد' : 'طلب صيانة جديد في منطقتك',
          body: `طلب ${requestNumber} (${catRows[0].nameAr}): ${finalProblemType} في ${data.city}.`,
          type: 'status_update',
          relatedRequestId: created.id,
        })),
      );
    }

    res.status(201).json({ request: created });
  } catch (err) {
    handleServerError(res, err, 'تعذر إرسال طلب الصيانة.');
  }
});

app.get('/api/requests/:id', requireAuth, async (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'معرف الطلب غير صحيح.' });
    return;
  }

  const me = req.profile!;
  try {
    const reqRows = await db
      .select()
      .from(maintenanceRequests)
      .where(eq(maintenanceRequests.id, id))
      .limit(1);
    const request = reqRows[0];
    if (!request) {
      res.status(404).json({ error: 'طلب الصيانة غير موجود.' });
      return;
    }

    // Access control check
    const isOwner = me.role === 'customer' && request.customerId === me.id;
    const isAssignedTech = me.role === 'technician' && request.assignedTechnicianId === me.id;
    const isAdminAllowed = me.role === 'admin' && (!me.isDemo || request.isDemo);

    let isEligibleTech = false;
    if (me.role === 'technician' && !isAssignedTech) {
      const tp = me.technicianProfile;
      if (tp && tp.verificationStatus === 'approved' && tp.specialty === request.categorySlug && request.isDemo === me.isDemo) {
        const areas = tp.serviceAreas ?? [];
        isEligibleTech =
          (areas.length === 0 || areas.includes(request.city)) &&
          ['pending', 'receiving_offers'].includes(request.status);
      }
      // Or if tech already submitted an offer
      if (!isEligibleTech) {
        const ownOffer = await db
          .select({ id: technicianOffers.id })
          .from(technicianOffers)
          .where(and(eq(technicianOffers.requestId, id), eq(technicianOffers.technicianId, me.id)))
          .limit(1);
        if (ownOffer[0]) isEligibleTech = true;
      }
    }

    if (!isOwner && !isAssignedTech && !isEligibleTech && !isAdminAllowed) {
      res.status(403).json({ error: 'لا تملك صلاحية الاطلاع على هذا الطلب.' });
      return;
    }

    // Load customer & assigned tech summary
    const [customerRow] = await db
      .select({
        id: profiles.id,
        fullName: profiles.fullName,
        accountType: profiles.accountType,
        companyName: profiles.companyName,
        phone: profiles.phone,
        city: profiles.city,
      })
      .from(profiles)
      .where(eq(profiles.id, request.customerId))
      .limit(1);

    let assignedTechRow: {
      id: number;
      fullName: string;
      phone: string;
      avatarUrl: string | null;
      ratingAvg: number;
      yearsExperience: number;
    } | null = null;
    if (request.assignedTechnicianId) {
      const [tRow] = await db
        .select({
          id: profiles.id,
          fullName: profiles.fullName,
          phone: profiles.phone,
          avatarUrl: profiles.avatarUrl,
          ratingAvg: technicianProfiles.ratingAvg,
          yearsExperience: technicianProfiles.yearsExperience,
        })
        .from(profiles)
        .leftJoin(technicianProfiles, eq(technicianProfiles.profileId, profiles.id))
        .where(eq(profiles.id, request.assignedTechnicianId))
        .limit(1);
      if (tRow) {
        assignedTechRow = {
          id: tRow.id,
          fullName: tRow.fullName,
          phone: tRow.phone,
          avatarUrl: tRow.avatarUrl,
          ratingAvg: tRow.ratingAvg ?? 0,
          yearsExperience: tRow.yearsExperience ?? 0,
        };
      }
    }

    // Offers (customer/admin see all; technician sees only their own)
    const offerRows = await db
      .select({
        id: technicianOffers.id,
        requestId: technicianOffers.requestId,
        technicianId: technicianOffers.technicianId,
        price: technicianOffers.price,
        estimatedTime: technicianOffers.estimatedTime,
        message: technicianOffers.message,
        status: technicianOffers.status,
        createdAt: technicianOffers.createdAt,
        fullName: profiles.fullName,
        avatarUrl: profiles.avatarUrl,
        city: profiles.city,
        specialty: technicianProfiles.specialty,
        yearsExperience: technicianProfiles.yearsExperience,
        bio: technicianProfiles.bio,
        verificationStatus: technicianProfiles.verificationStatus,
        ratingAvg: technicianProfiles.ratingAvg,
        reviewsCount: technicianProfiles.reviewsCount,
        completedJobsCount: technicianProfiles.completedJobsCount,
      })
      .from(technicianOffers)
      .innerJoin(profiles, eq(technicianOffers.technicianId, profiles.id))
      .innerJoin(technicianProfiles, eq(technicianProfiles.profileId, profiles.id))
      .where(
        me.role === 'technician'
          ? and(eq(technicianOffers.requestId, id), eq(technicianOffers.technicianId, me.id))
          : eq(technicianOffers.requestId, id),
      )
      .orderBy(desc(technicianOffers.createdAt));

    const offers = offerRows.map((o) => ({
      id: o.id,
      requestId: o.requestId,
      technicianId: o.technicianId,
      price: o.price,
      estimatedTime: o.estimatedTime,
      message: o.message,
      status: o.status,
      createdAt: o.createdAt,
      technician: {
        id: o.technicianId,
        fullName: o.fullName,
        avatarUrl: o.avatarUrl,
        city: o.city,
        specialty: o.specialty,
        yearsExperience: o.yearsExperience,
        bio: o.bio,
        verificationStatus: o.verificationStatus,
        ratingAvg: o.ratingAvg,
        reviewsCount: o.reviewsCount,
        completedJobsCount: o.completedJobsCount,
      },
    }));

    // Conversation & messages (only if assigned & participant or admin)
    let chatMessages: Array<{
      id: number;
      conversationId: number;
      senderId: number;
      senderName: string;
      senderRole: string;
      body: string;
      isRead: boolean;
      createdAt: string;
    }> = [];
    let conversationId: number | null = null;

    if (isOwner || isAssignedTech || isAdminAllowed) {
      const [conv] = await db
        .select()
        .from(conversations)
        .where(eq(conversations.requestId, id))
        .limit(1);
      if (conv) {
        conversationId = conv.id;
        const msgRows = await db
          .select({
            id: messages.id,
            conversationId: messages.conversationId,
            senderId: messages.senderId,
            senderName: profiles.fullName,
            senderRole: profiles.role,
            body: messages.body,
            isRead: messages.isRead,
            createdAt: messages.createdAt,
          })
          .from(messages)
          .innerJoin(profiles, eq(messages.senderId, profiles.id))
          .where(eq(messages.conversationId, conv.id))
          .orderBy(messages.createdAt);

        chatMessages = msgRows.map((m) => ({
          ...m,
          createdAt: m.createdAt.toISOString(),
        }));
      }
    }

    // Review
    const [reviewRow] = await db
      .select()
      .from(reviews)
      .where(eq(reviews.requestId, id))
      .limit(1);

    // Authorized multimedia attachments for this request
    const attachmentRows = await db
      .select()
      .from(requestAttachments)
      .where(eq(requestAttachments.requestId, id))
      .orderBy(requestAttachments.createdAt);

    const maskPrivate = me.role === 'technician' && !isAssignedTech;

    res.json({
      request: {
        ...request,
        address: maskPrivate ? request.city : request.address,
        locationNotes: maskPrivate ? null : request.locationNotes,
        contactPhone: maskPrivate ? 'يظهر بعد التعيين' : request.contactPhone,
        customerName: customerRow?.fullName ?? 'عميل',
        customerAccountType: customerRow?.accountType ?? 'individual',
        customerCompanyName: customerRow?.companyName ?? null,
        assignedTechnicianName: assignedTechRow?.fullName ?? null,
        assignedTechnicianPhone: maskPrivate ? null : assignedTechRow?.phone ?? null,
        assignedTechnicianAvatar: assignedTechRow?.avatarUrl ?? null,
      },
      attachments: attachmentRows.map(serializeAttachment),
      offers,
      conversationId,
      messages: chatMessages,
      review: reviewRow ?? null,
    });
  } catch (err) {
    handleServerError(res, err, 'تعذر تحميل تفاصيل الطلب.');
  }
});

const offerSchema = z.object({
  price: z.coerce.number().int().min(1000, 'السعر يجب أن لا يقل عن 1,000 ر.ي').max(10000000),
  estimatedTime: z.string().trim().min(2, 'يرجى تحديد المدة المتوقعة').max(80),
  message: z.string().trim().max(800).optional().default(''),
});

app.post('/api/requests/:id/offers', requireAuth, requireRole('technician'), async (req: AuthRequest, res) => {
  const requestId = Number(req.params.id);
  const parsed = offerSchema.safeParse(req.body);
  if (!Number.isInteger(requestId) || requestId <= 0 || !parsed.success) {
    res.status(400).json({ error: parsed.success ? 'معرف الطلب غير صحيح.' : parsed.error.issues[0]?.message });
    return;
  }

  const me = req.profile!;
  const tp = me.technicianProfile;
  if (!tp || tp.verificationStatus !== 'approved') {
    res.status(403).json({ error: 'يجب اعتماد حسابك من الإدارة قبل تقديم العروض.' });
    return;
  }

  try {
    const [request] = await db
      .select()
      .from(maintenanceRequests)
      .where(eq(maintenanceRequests.id, requestId))
      .limit(1);

    if (!request || request.isDemo !== me.isDemo) {
      res.status(404).json({ error: 'الطلب غير موجود.' });
      return;
    }
    if (request.categorySlug !== tp.specialty) {
      res.status(403).json({ error: 'هذا الطلب خارج نطاق تخصصك.' });
      return;
    }
    if (!['pending', 'receiving_offers'].includes(request.status)) {
      res.status(400).json({ error: 'لم يعد هذا الطلب يستقبل عروضاً جديدة.' });
      return;
    }

    const offerRes = await db
      .insert(technicianOffers)
      .values({
        requestId,
        technicianId: me.id,
        price: parsed.data.price,
        estimatedTime: parsed.data.estimatedTime,
        message: parsed.data.message,
        status: 'pending',
      })
      .onConflictDoUpdate({
        target: [technicianOffers.requestId, technicianOffers.technicianId],
        set: {
          price: parsed.data.price,
          estimatedTime: parsed.data.estimatedTime,
          message: parsed.data.message,
          status: 'pending',
        },
      })
      .returning();

    if (request.status === 'pending') {
      await db
        .update(maintenanceRequests)
        .set({ status: 'receiving_offers', updatedAt: new Date() })
        .where(eq(maintenanceRequests.id, requestId));
    }

    await db.insert(notifications).values({
      userId: request.customerId,
      title: 'عرض سعر جديد على طلبك',
      body: `قدّم الفني ${me.fullName} عرضاً بقيمة ${parsed.data.price} ر.ي لطلب ${request.requestNumber}.`,
      type: 'new_offer',
      relatedRequestId: requestId,
    });

    res.status(201).json({ offer: offerRes[0] });
  } catch (err) {
    handleServerError(res, err, 'تعذر تقديم عرض السعر.');
  }
});

app.post(
  '/api/requests/:id/offers/:offerId/accept',
  requireAuth,
  requireRole('customer'),
  async (req: AuthRequest, res) => {
    const requestId = Number(req.params.id);
    const offerId = Number(req.params.offerId);
    const me = req.profile!;

    if (!Number.isInteger(requestId) || !Number.isInteger(offerId)) {
      res.status(400).json({ error: 'معرفات غير صالحة.' });
      return;
    }

    try {
      const [request] = await db
        .select()
        .from(maintenanceRequests)
        .where(eq(maintenanceRequests.id, requestId))
        .limit(1);

      if (!request || request.customerId !== me.id) {
        res.status(403).json({ error: 'لا تملك صلاحية قبول العروض على هذا الطلب.' });
        return;
      }
      if (!['pending', 'receiving_offers'].includes(request.status)) {
        res.status(400).json({ error: 'تم تعيين فني لهذا الطلب مسبقاً.' });
        return;
      }

      const [offer] = await db
        .select()
        .from(technicianOffers)
        .where(and(eq(technicianOffers.id, offerId), eq(technicianOffers.requestId, requestId)))
        .limit(1);

      if (!offer) {
        res.status(404).json({ error: 'العرض غير موجود.' });
        return;
      }

      // Accept selected offer & reject others
      await db
        .update(technicianOffers)
        .set({ status: 'accepted' })
        .where(eq(technicianOffers.id, offerId));

      await db
        .update(technicianOffers)
        .set({ status: 'rejected' })
        .where(and(eq(technicianOffers.requestId, requestId), ne(technicianOffers.id, offerId)));

      await db
        .update(maintenanceRequests)
        .set({
          status: 'assigned',
          assignedTechnicianId: offer.technicianId,
          acceptedOfferId: offer.id,
          acceptedPrice: offer.price,
          updatedAt: new Date(),
        })
        .where(eq(maintenanceRequests.id, requestId));

      // Create conversation for direct communication
      await db
        .insert(conversations)
        .values({
          requestId,
          customerId: me.id,
          technicianId: offer.technicianId,
        })
        .onConflictDoNothing({ target: conversations.requestId });

      await db.insert(notifications).values({
        userId: offer.technicianId,
        title: 'تم قبول عرضك!',
        body: `وافق العميل ${me.fullName} على عرضك بقيمة ${offer.price} ر.ي للطلب ${request.requestNumber}.`,
        type: 'offer_accepted',
        relatedRequestId: requestId,
      });

      res.json({ ok: true });
    } catch (err) {
      handleServerError(res, err, 'تعذر قبول العرض.');
    }
  },
);

app.post(
  '/api/requests/:id/offers/:offerId/reject',
  requireAuth,
  requireRole('customer'),
  async (req: AuthRequest, res) => {
    const requestId = Number(req.params.id);
    const offerId = Number(req.params.offerId);
    const me = req.profile!;

    try {
      const [request] = await db
        .select()
        .from(maintenanceRequests)
        .where(eq(maintenanceRequests.id, requestId))
        .limit(1);

      if (!request || request.customerId !== me.id) {
        res.status(403).json({ error: 'لا تملك صلاحية تعديل هذا الطلب.' });
        return;
      }

      await db
        .update(technicianOffers)
        .set({ status: 'rejected' })
        .where(and(eq(technicianOffers.id, offerId), eq(technicianOffers.requestId, requestId)));

      res.json({ ok: true });
    } catch (err) {
      handleServerError(res, err, 'تعذر رفض العرض.');
    }
  },
);

const statusUpdateSchema = z.object({
  action: z.enum(['start_job', 'technician_complete', 'customer_confirm', 'cancel']),
});

app.patch('/api/requests/:id/status', requireAuth, async (req: AuthRequest, res) => {
  const requestId = Number(req.params.id);
  const parsed = statusUpdateSchema.safeParse(req.body);
  if (!Number.isInteger(requestId) || !parsed.success) {
    res.status(400).json({ error: 'إجراء تحديث الحالة غير صحيح.' });
    return;
  }

  const me = req.profile!;
  const { action } = parsed.data;

  try {
    const [request] = await db
      .select()
      .from(maintenanceRequests)
      .where(eq(maintenanceRequests.id, requestId))
      .limit(1);

    if (!request) {
      res.status(404).json({ error: 'الطلب غير موجود.' });
      return;
    }

    if (action === 'start_job') {
      if (me.role !== 'technician' || request.assignedTechnicianId !== me.id) {
        res.status(403).json({ error: 'يمكن للفني المعين فقط بدء التنفيذ.' });
        return;
      }
      if (request.status !== 'assigned') {
        res.status(400).json({ error: 'لا يمكن بدء هذا الطلب في حالته الحالية.' });
        return;
      }
      await db
        .update(maintenanceRequests)
        .set({ status: 'in_progress', updatedAt: new Date() })
        .where(eq(maintenanceRequests.id, requestId));

      await db.insert(notifications).values({
        userId: request.customerId,
        title: 'بدأ تنفيذ طلبك',
        body: `بدأ الفني ${me.fullName} العمل على الطلب ${request.requestNumber}.`,
        type: 'status_update',
        relatedRequestId: requestId,
      });
    } else if (action === 'technician_complete') {
      if (me.role !== 'technician' || request.assignedTechnicianId !== me.id) {
        res.status(403).json({ error: 'يمكن للفني المعين فقط تسجيل الإنجاز.' });
        return;
      }
      if (!['assigned', 'in_progress'].includes(request.status)) {
        res.status(400).json({ error: 'لا يمكن إكمال الطلب في حالته الحالية.' });
        return;
      }
      await db
        .update(maintenanceRequests)
        .set({
          status: 'completed',
          technicianCompletedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(maintenanceRequests.id, requestId));

      await db.insert(notifications).values({
        userId: request.customerId,
        title: 'أنهى الفني تنفيذ الطلب',
        body: `سجّل الفني ${me.fullName} إتمام الطلب ${request.requestNumber}. يرجى تأكيد الإنجاز وتقييم الخدمة.`,
        type: 'status_update',
        relatedRequestId: requestId,
      });
    } else if (action === 'customer_confirm') {
      if (me.role !== 'customer' || request.customerId !== me.id) {
        res.status(403).json({ error: 'يمكن لصاحب الطلب فقط تأكيد الإنجاز.' });
        return;
      }
      if (request.customerConfirmedAt) {
        res.json({ ok: true });
        return;
      }
      if (!['in_progress', 'completed'].includes(request.status)) {
        res.status(400).json({ error: 'لم يتم تنفيذ الطلب بعد.' });
        return;
      }

      await db
        .update(maintenanceRequests)
        .set({
          status: 'completed',
          technicianCompletedAt: request.technicianCompletedAt ?? new Date(),
          customerConfirmedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(maintenanceRequests.id, requestId));

      if (request.assignedTechnicianId) {
        await db
          .update(technicianProfiles)
          .set({
            completedJobsCount: sql`${technicianProfiles.completedJobsCount} + 1`,
            updatedAt: new Date(),
          })
          .where(eq(technicianProfiles.profileId, request.assignedTechnicianId));

        await db.insert(notifications).values({
          userId: request.assignedTechnicianId,
          title: 'تم تأكيد إنجاز الخدمة',
          body: `أكد العميل إتمام الطلب ${request.requestNumber} بنجاح.`,
          type: 'status_update',
          relatedRequestId: requestId,
        });
      }
    } else if (action === 'cancel') {
      const isOwner = me.role === 'customer' && request.customerId === me.id;
      const isAdminAllowed = me.role === 'admin' && (!me.isDemo || request.isDemo);
      if (!isOwner && !isAdminAllowed) {
        res.status(403).json({ error: 'لا تملك صلاحية إلغاء هذا الطلب.' });
        return;
      }
      if (request.status === 'completed') {
        res.status(400).json({ error: 'لا يمكن إلغاء طلب مكتمل.' });
        return;
      }
      await db
        .update(maintenanceRequests)
        .set({ status: 'cancelled', updatedAt: new Date() })
        .where(eq(maintenanceRequests.id, requestId));

      if (request.assignedTechnicianId) {
        await db.insert(notifications).values({
          userId: request.assignedTechnicianId,
          title: 'تم إلغاء الطلب',
          body: `تم إلغاء طلب الصيانة رقم ${request.requestNumber}.`,
          type: 'status_update',
          relatedRequestId: requestId,
        });
      }
    }

    res.json({ ok: true });
  } catch (err) {
    handleServerError(res, err, 'تعذر تحديث حالة الطلب.');
  }
});

const messageSchema = z.object({
  body: z.string().trim().min(1, 'الرسالة لا يمكن أن تكون فارغة').max(1500),
});

app.post('/api/requests/:id/messages', requireAuth, async (req: AuthRequest, res) => {
  const requestId = Number(req.params.id);
  const parsed = messageSchema.safeParse(req.body);
  if (!Number.isInteger(requestId) || !parsed.success) {
    res.status(400).json({ error: parsed.success ? 'معرف غير صالح.' : parsed.error.issues[0]?.message });
    return;
  }

  const me = req.profile!;
  try {
    const [request] = await db
      .select()
      .from(maintenanceRequests)
      .where(eq(maintenanceRequests.id, requestId))
      .limit(1);

    if (!request || !request.assignedTechnicianId) {
      res.status(400).json({ error: 'المحادثة متاحة بعد تعيين فني للطلب.' });
      return;
    }

    const isCustomer = me.id === request.customerId;
    const isTech = me.id === request.assignedTechnicianId;
    if (!isCustomer && !isTech) {
      res.status(403).json({ error: 'لا تملك صلاحية المراسلة في هذا الطلب.' });
      return;
    }

    let [conv] = await db
      .select()
      .from(conversations)
      .where(eq(conversations.requestId, requestId))
      .limit(1);

    if (!conv) {
      const insertedConv = await db
        .insert(conversations)
        .values({
          requestId,
          customerId: request.customerId,
          technicianId: request.assignedTechnicianId,
        })
        .returning();
      conv = insertedConv[0];
    }

    const [created] = await db
      .insert(messages)
      .values({
        conversationId: conv.id,
        senderId: me.id,
        body: parsed.data.body,
        isRead: false,
      })
      .returning();

    const recipientId = isCustomer ? request.assignedTechnicianId : request.customerId;
    await db.insert(notifications).values({
      userId: recipientId,
      title: `رسالة جديدة من ${me.fullName}`,
      body: `بخصوص الطلب ${request.requestNumber}: ${parsed.data.body.slice(0, 80)}`,
      type: 'new_message',
      relatedRequestId: requestId,
    });

    res.status(201).json({
      message: {
        ...created,
        senderName: me.fullName,
        senderRole: me.role,
        createdAt: created.createdAt.toISOString(),
      },
    });
  } catch (err) {
    handleServerError(res, err, 'تعذر إرسال الرسالة.');
  }
});

const reviewSchema = z.object({
  rating: z.coerce.number().int().min(1).max(5),
  comment: z.string().trim().max(1000).optional().default(''),
});

app.post('/api/requests/:id/review', requireAuth, requireRole('customer'), async (req: AuthRequest, res) => {
  const requestId = Number(req.params.id);
  const parsed = reviewSchema.safeParse(req.body);
  if (!Number.isInteger(requestId) || !parsed.success) {
    res.status(400).json({ error: 'بيانات التقييم غير صحيحة.' });
    return;
  }

  const me = req.profile!;
  try {
    const [request] = await db
      .select()
      .from(maintenanceRequests)
      .where(eq(maintenanceRequests.id, requestId))
      .limit(1);

    if (!request || request.customerId !== me.id) {
      res.status(403).json({ error: 'لا تملك صلاحية تقييم هذا الطلب.' });
      return;
    }
    if (!request.assignedTechnicianId || request.status !== 'completed') {
      res.status(400).json({ error: 'التقييم متاح بعد إتمام الخدمة فقط.' });
      return;
    }

    const [created] = await db
      .insert(reviews)
      .values({
        requestId,
        customerId: me.id,
        technicianId: request.assignedTechnicianId,
        rating: parsed.data.rating,
        comment: parsed.data.comment,
      })
      .onConflictDoUpdate({
        target: reviews.requestId,
        set: { rating: parsed.data.rating, comment: parsed.data.comment },
      })
      .returning();

    // Recalculate technician rating average & count
    const stats = await db
      .select({
        avg: sql<number>`coalesce(avg(${reviews.rating}), 0)::real`,
        cnt: sql<number>`count(*)::int`,
      })
      .from(reviews)
      .where(eq(reviews.technicianId, request.assignedTechnicianId));

    await db
      .update(technicianProfiles)
      .set({
        ratingAvg: Math.round((stats[0]?.avg ?? 0) * 10) / 10,
        reviewsCount: stats[0]?.cnt ?? 0,
        updatedAt: new Date(),
      })
      .where(eq(technicianProfiles.profileId, request.assignedTechnicianId));

    await db.insert(notifications).values({
      userId: request.assignedTechnicianId,
      title: 'حصلت على تقييم جديد',
      body: `قيّمك العميل ${me.fullName} بـ ${parsed.data.rating} من 5 على الطلب ${request.requestNumber}.`,
      type: 'status_update',
      relatedRequestId: requestId,
    });

    res.status(201).json({ review: created });
  } catch (err) {
    handleServerError(res, err, 'تعذر حفظ التقييم.');
  }
});

// Technician reviews & offers summary
app.get('/api/technician/summary', requireAuth, requireRole('technician'), async (req: AuthRequest, res) => {
  const me = req.profile!;
  try {
    const myReviews = await db
      .select({
        id: reviews.id,
        requestId: reviews.requestId,
        rating: reviews.rating,
        comment: reviews.comment,
        createdAt: reviews.createdAt,
        customerName: profiles.fullName,
      })
      .from(reviews)
      .innerJoin(profiles, eq(reviews.customerId, profiles.id))
      .where(eq(reviews.technicianId, me.id))
      .orderBy(desc(reviews.createdAt));

    const myOffers = await db
      .select({
        id: technicianOffers.id,
        requestId: technicianOffers.requestId,
        price: technicianOffers.price,
        estimatedTime: technicianOffers.estimatedTime,
        status: technicianOffers.status,
        createdAt: technicianOffers.createdAt,
        requestNumber: maintenanceRequests.requestNumber,
        problemType: maintenanceRequests.problemType,
        city: maintenanceRequests.city,
        requestStatus: maintenanceRequests.status,
      })
      .from(technicianOffers)
      .innerJoin(maintenanceRequests, eq(technicianOffers.requestId, maintenanceRequests.id))
      .where(eq(technicianOffers.technicianId, me.id))
      .orderBy(desc(technicianOffers.createdAt));

    res.json({ reviews: myReviews, offers: myOffers });
  } catch (err) {
    handleServerError(res, err, 'تعذر تحميل ملخص الفني.');
  }
});

// ============================================================
// NOTIFICATIONS & COMPLAINTS
// ============================================================

app.get('/api/notifications', requireAuth, async (req: AuthRequest, res) => {
  try {
    const rows = await db
      .select()
      .from(notifications)
      .where(eq(notifications.userId, req.profile!.id))
      .orderBy(desc(notifications.createdAt))
      .limit(30);
    const unreadCount = rows.filter((n) => !n.isRead).length;
    res.json({ notifications: rows, unreadCount });
  } catch (err) {
    handleServerError(res, err, 'تعذر تحميل الإشعارات.');
  }
});

app.post('/api/notifications/read-all', requireAuth, async (req: AuthRequest, res) => {
  try {
    await db
      .update(notifications)
      .set({ isRead: true })
      .where(eq(notifications.userId, req.profile!.id));
    res.json({ ok: true });
  } catch (err) {
    handleServerError(res, err, 'تعذر تحديث الإشعارات.');
  }
});

app.patch('/api/notifications/:id/read', requireAuth, async (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  try {
    await db
      .update(notifications)
      .set({ isRead: true })
      .where(and(eq(notifications.id, id), eq(notifications.userId, req.profile!.id)));
    res.json({ ok: true });
  } catch (err) {
    handleServerError(res, err, 'تعذر تحديث الإشعار.');
  }
});

const complaintSchema = z.object({
  requestId: z.coerce.number().int().positive().optional().nullable(),
  subject: z.string().trim().min(4, 'يرجى إدخال عنوان الشكوى').max(160),
  details: z.string().trim().min(10, 'يرجى شرح تفاصيل الشكوى').max(1500),
});

app.post('/api/complaints', requireAuth, async (req: AuthRequest, res) => {
  const parsed = complaintSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'بيانات الشكوى غير مكتملة.' });
    return;
  }
  const me = req.profile!;
  try {
    const [created] = await db
      .insert(complaints)
      .values({
        requestId: parsed.data.requestId ?? null,
        reporterId: me.id,
        subject: parsed.data.subject,
        details: parsed.data.details,
        status: 'open',
      })
      .returning();

    const admins = await db
      .select({ id: profiles.id })
      .from(profiles)
      .where(and(eq(profiles.role, 'admin'), eq(profiles.isDemo, me.isDemo)));
    if (admins.length > 0) {
      await db.insert(notifications).values(
        admins.map((a) => ({
          userId: a.id,
          title: 'شكوى جديدة بحاجة للمراجعة',
          body: `${me.fullName}: ${parsed.data.subject}`,
          type: 'complaint',
          relatedRequestId: parsed.data.requestId ?? null,
        })),
      );
    }

    res.status(201).json({ complaint: created });
  } catch (err) {
    handleServerError(res, err, 'تعذر إرسال الشكوى.');
  }
});

// ============================================================
// ADMIN ROUTES
// ============================================================

app.get('/api/admin/overview', requireAuth, requireRole('admin'), async (req: AuthRequest, res) => {
  const demoOnly = req.profile!.isDemo;
  try {
    const scopeProfile = demoOnly ? eq(profiles.isDemo, true) : sql`true`;
    const scopeReq = demoOnly ? eq(maintenanceRequests.isDemo, true) : sql`true`;

    const [customersCnt] = await db
      .select({ cnt: sql<number>`count(*)::int` })
      .from(profiles)
      .where(and(eq(profiles.role, 'customer'), scopeProfile));

    const [techsCnt] = await db
      .select({ cnt: sql<number>`count(*)::int` })
      .from(profiles)
      .where(and(eq(profiles.role, 'technician'), scopeProfile));

    const [pendingTechsCnt] = await db
      .select({ cnt: sql<number>`count(*)::int` })
      .from(technicianProfiles)
      .innerJoin(profiles, eq(technicianProfiles.profileId, profiles.id))
      .where(and(eq(technicianProfiles.verificationStatus, 'pending'), scopeProfile));

    const allReqs = await db
      .select({
        status: maintenanceRequests.status,
        categorySlug: maintenanceRequests.categorySlug,
        priority: maintenanceRequests.priority,
      })
      .from(maintenanceRequests)
      .where(scopeReq);

    const [offersCnt] = await db
      .select({ cnt: sql<number>`count(*)::int` })
      .from(technicianOffers)
      .innerJoin(maintenanceRequests, eq(technicianOffers.requestId, maintenanceRequests.id))
      .where(scopeReq);

    const openComplaints = await db
      .select({ cnt: sql<number>`count(*)::int` })
      .from(complaints)
      .innerJoin(profiles, eq(complaints.reporterId, profiles.id))
      .where(and(eq(complaints.status, 'open'), scopeProfile));

    res.json({
      stats: {
        totalCustomers: customersCnt?.cnt ?? 0,
        totalTechnicians: techsCnt?.cnt ?? 0,
        pendingVerifications: pendingTechsCnt?.cnt ?? 0,
        totalRequests: allReqs.length,
        completedJobs: allReqs.filter((r) => r.status === 'completed').length,
        activeJobs: allReqs.filter((r) => ['pending', 'receiving_offers', 'assigned', 'in_progress'].includes(r.status)).length,
        urgentRequests: allReqs.filter((r) => r.priority === 'urgent').length,
        totalOffers: offersCnt?.cnt ?? 0,
        openComplaints: openComplaints[0]?.cnt ?? 0,
        byCategory: {
          plumbing: allReqs.filter((r) => r.categorySlug === 'plumbing').length,
          electrical: allReqs.filter((r) => r.categorySlug === 'electrical').length,
          ac: allReqs.filter((r) => r.categorySlug === 'ac').length,
        },
      },
    });
  } catch (err) {
    handleServerError(res, err, 'تعذر تحميل إحصائيات الإدارة.');
  }
});

app.get('/api/admin/users', requireAuth, requireRole('admin'), async (req: AuthRequest, res) => {
  const demoOnly = req.profile!.isDemo;
  try {
    const userRows = await db
      .select({
        id: profiles.id,
        fullName: profiles.fullName,
        email: profiles.email,
        phone: profiles.phone,
        role: profiles.role,
        accountType: profiles.accountType,
        companyName: profiles.companyName,
        city: profiles.city,
        avatarUrl: profiles.avatarUrl,
        isActive: profiles.isActive,
        isDemo: profiles.isDemo,
        createdAt: profiles.createdAt,
        specialty: technicianProfiles.specialty,
        yearsExperience: technicianProfiles.yearsExperience,
        bio: technicianProfiles.bio,
        serviceAreas: technicianProfiles.serviceAreas,
        availabilityStatus: technicianProfiles.availabilityStatus,
        verificationStatus: technicianProfiles.verificationStatus,
        verificationNote: technicianProfiles.verificationNote,
        ratingAvg: technicianProfiles.ratingAvg,
        reviewsCount: technicianProfiles.reviewsCount,
        completedJobsCount: technicianProfiles.completedJobsCount,
      })
      .from(profiles)
      .leftJoin(technicianProfiles, eq(technicianProfiles.profileId, profiles.id))
      .where(demoOnly ? eq(profiles.isDemo, true) : sql`true`)
      .orderBy(desc(profiles.createdAt));

    res.json({ users: userRows });
  } catch (err) {
    handleServerError(res, err, 'تعذر تحميل قائمة المستخدمين.');
  }
});

app.patch('/api/admin/users/:id/active', requireAuth, requireRole('admin'), async (req: AuthRequest, res) => {
  const targetId = Number(req.params.id);
  const parsed = z.object({ isActive: z.boolean() }).safeParse(req.body);
  if (!Number.isInteger(targetId) || !parsed.success) {
    res.status(400).json({ error: 'بيانات غير صحيحة.' });
    return;
  }
  if (targetId === req.profile!.id) {
    res.status(400).json({ error: 'لا يمكنك تعليق حسابك الحالي.' });
    return;
  }
  try {
    const [target] = await db.select().from(profiles).where(eq(profiles.id, targetId)).limit(1);
    if (!target || (req.profile!.isDemo && !target.isDemo)) {
      res.status(404).json({ error: 'المستخدم غير موجود.' });
      return;
    }
    await db
      .update(profiles)
      .set({ isActive: parsed.data.isActive, updatedAt: new Date() })
      .where(eq(profiles.id, targetId));
    res.json({ ok: true });
  } catch (err) {
    handleServerError(res, err, 'تعذر تحديث حالة الحساب.');
  }
});

app.patch('/api/admin/technicians/:id/verify', requireAuth, requireRole('admin'), async (req: AuthRequest, res) => {
  const profileId = Number(req.params.id);
  const parsed = z
    .object({
      status: z.enum(['approved', 'rejected', 'pending']),
      note: z.string().trim().max(500).optional().nullable(),
    })
    .safeParse(req.body);

  if (!Number.isInteger(profileId) || !parsed.success) {
    res.status(400).json({ error: 'بيانات الاعتماد غير صحيحة.' });
    return;
  }
  try {
    const [target] = await db.select().from(profiles).where(eq(profiles.id, profileId)).limit(1);
    if (!target || (req.profile!.isDemo && !target.isDemo)) {
      res.status(404).json({ error: 'حساب الفني غير موجود.' });
      return;
    }

    await db
      .update(technicianProfiles)
      .set({
        verificationStatus: parsed.data.status,
        verificationNote: parsed.data.note ?? null,
        updatedAt: new Date(),
      })
      .where(eq(technicianProfiles.profileId, profileId));

    const notifTitle =
      parsed.data.status === 'approved'
        ? 'تم اعتماد حسابك كفني معتمد!'
        : parsed.data.status === 'rejected'
          ? 'تم رفض طلب اعتماد الحساب'
          : 'حسابك قيد المراجعة';
    const notifBody =
      parsed.data.status === 'approved'
        ? 'يمكنك الآن استعراض الطلبات المتاحة في تخصصك وتقديم عروض الأسعار.'
        : parsed.data.note || 'يرجى مراجعة بيانات الملف المهني والتواصل مع الإدارة.';

    await db.insert(notifications).values({
      userId: profileId,
      title: notifTitle,
      body: notifBody,
      type: 'verification',
    });

    res.json({ ok: true });
  } catch (err) {
    handleServerError(res, err, 'تعذر تحديث حالة التحقق.');
  }
});

app.patch('/api/admin/categories/:id', requireAuth, requireRole('admin'), async (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  const parsed = z
    .object({
      nameAr: z.string().trim().min(2).max(60).optional(),
      descriptionAr: z.string().trim().min(5).max(400).optional(),
      isActive: z.boolean().optional(),
    })
    .safeParse(req.body);
  if (!Number.isInteger(id) || !parsed.success) {
    res.status(400).json({ error: 'بيانات الفئة غير صحيحة.' });
    return;
  }
  try {
    const [existing] = await db
      .select()
      .from(serviceCategories)
      .where(eq(serviceCategories.id, id))
      .limit(1);
    if (!existing) {
      res.status(404).json({ error: 'الفئة غير موجودة.' });
      return;
    }
    const [updated] = await db
      .update(serviceCategories)
      .set({
        nameAr: parsed.data.nameAr ?? existing.nameAr,
        descriptionAr: parsed.data.descriptionAr ?? existing.descriptionAr,
        isActive: parsed.data.isActive ?? existing.isActive,
      })
      .where(eq(serviceCategories.id, id))
      .returning();
    res.json({ category: updated });
  } catch (err) {
    handleServerError(res, err, 'تعذر تحديث فئة الخدمة.');
  }
});

app.get('/api/admin/complaints', requireAuth, requireRole('admin'), async (req: AuthRequest, res) => {
  const demoOnly = req.profile!.isDemo;
  try {
    const rows = await db
      .select({
        id: complaints.id,
        requestId: complaints.requestId,
        requestNumber: maintenanceRequests.requestNumber,
        reporterId: complaints.reporterId,
        reporterName: profiles.fullName,
        reporterRole: profiles.role,
        subject: complaints.subject,
        details: complaints.details,
        status: complaints.status,
        adminNote: complaints.adminNote,
        createdAt: complaints.createdAt,
      })
      .from(complaints)
      .innerJoin(profiles, eq(complaints.reporterId, profiles.id))
      .leftJoin(maintenanceRequests, eq(complaints.requestId, maintenanceRequests.id))
      .where(demoOnly ? eq(profiles.isDemo, true) : sql`true`)
      .orderBy(desc(complaints.createdAt));

    res.json({ complaints: rows });
  } catch (err) {
    handleServerError(res, err, 'تعذر تحميل الشكاوى.');
  }
});

app.patch('/api/admin/complaints/:id', requireAuth, requireRole('admin'), async (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  const parsed = z
    .object({
      status: z.enum(['open', 'in_review', 'resolved']),
      adminNote: z.string().trim().max(800).optional().nullable(),
    })
    .safeParse(req.body);
  if (!Number.isInteger(id) || !parsed.success) {
    res.status(400).json({ error: 'بيانات الشكوى غير صالحة.' });
    return;
  }
  try {
    await db
      .update(complaints)
      .set({ status: parsed.data.status, adminNote: parsed.data.adminNote ?? null })
      .where(eq(complaints.id, id));
    res.json({ ok: true });
  } catch (err) {
    handleServerError(res, err, 'تعذر تحديث حالة الشكوى.');
  }
});

// Cities reference
app.get('/api/meta/cities', (_req, res) => {
  res.json({ cities: ALLOWED_CITIES });
});

// ============================================================
// STATIC ASSETS / VITE MIDDLEWARE
// ============================================================

async function startServer() {
  const isProd = process.env['NODE_ENV'] === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Not Found');
      }
    });
  }

  const port = Number(process.env['PORT']) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`SAYANATI server running on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
