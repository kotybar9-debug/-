import type { Request, Response, NextFunction } from 'express';
import { eq, and, gt } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { profiles, sessions, technicianProfiles } from '../db/schema.ts';
import { hashToken } from '../lib/security.ts';

export interface ProfileRecord {
  id: number;
  uid: string;
  email: string | null;
  phone: string;
  fullName: string;
  role: 'customer' | 'technician' | 'admin';
  accountType: 'individual' | 'business';
  companyName: string | null;
  city: string;
  avatarUrl: string | null;
  isActive: boolean;
  isDemo: boolean;
  technicianProfile?: {
    id: number;
    specialty: 'plumbing' | 'electrical' | 'ac';
    yearsExperience: number;
    bio: string;
    serviceAreas: string[];
    availabilityStatus: 'available' | 'busy' | 'offline';
    verificationStatus: 'pending' | 'approved' | 'rejected';
    verificationNote: string | null;
    ratingAvg: number;
    reviewsCount: number;
    completedJobsCount: number;
  } | null;
}

export interface AuthRequest extends Request {
  profile?: ProfileRecord;
  authSource?: 'session';
}

function parseCookieHeader(cookieHeader: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx > -1) {
      const key = part.slice(0, idx).trim();
      const val = part.slice(idx + 1).trim();
      result[key] = decodeURIComponent(val);
    }
  }
  return result;
}

export async function loadProfileById(profileId: number): Promise<ProfileRecord | null> {
  const rows = await db
    .select({
      id: profiles.id,
      uid: profiles.uid,
      email: profiles.email,
      phone: profiles.phone,
      fullName: profiles.fullName,
      role: profiles.role,
      accountType: profiles.accountType,
      companyName: profiles.companyName,
      city: profiles.city,
      avatarUrl: profiles.avatarUrl,
      isActive: profiles.isActive,
      isDemo: profiles.isDemo,
    })
    .from(profiles)
    .where(eq(profiles.id, profileId))
    .limit(1);

  const row = rows[0];
  if (!row) return null;

  let techProfile: ProfileRecord['technicianProfile'] = null;
  if (row.role === 'technician') {
    const techRows = await db
      .select()
      .from(technicianProfiles)
      .where(eq(technicianProfiles.profileId, row.id))
      .limit(1);
    const tp = techRows[0];
    if (tp) {
      techProfile = {
        id: tp.id,
        specialty: tp.specialty as 'plumbing' | 'electrical' | 'ac',
        yearsExperience: tp.yearsExperience,
        bio: tp.bio,
        serviceAreas: Array.isArray(tp.serviceAreas) ? tp.serviceAreas : [],
        availabilityStatus: tp.availabilityStatus as 'available' | 'busy' | 'offline',
        verificationStatus: tp.verificationStatus as 'pending' | 'approved' | 'rejected',
        verificationNote: tp.verificationNote,
        ratingAvg: tp.ratingAvg,
        reviewsCount: tp.reviewsCount,
        completedJobsCount: tp.completedJobsCount,
      };
    }
  }

  return {
    id: row.id,
    uid: row.uid,
    email: row.email,
    phone: row.phone,
    fullName: row.fullName,
    role: row.role as 'customer' | 'technician' | 'admin',
    accountType: row.accountType as 'individual' | 'business',
    companyName: row.companyName,
    city: row.city,
    avatarUrl: row.avatarUrl,
    isActive: row.isActive,
    isDemo: row.isDemo,
    technicianProfile: techProfile,
  };
}

export function extractBearerOrCookie(req: Request): { token: string | null; isCookie: boolean } {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const t = authHeader.slice('Bearer '.length).trim();
    if (t) return { token: t, isCookie: false };
  }
  const cookies = parseCookieHeader(req.headers.cookie);
  if (cookies['sayanati_session']) {
    return { token: cookies['sayanati_session'], isCookie: true };
  }
  return { token: null, isCookie: false };
}

function checkCsrfOrigin(req: Request): boolean {
  const method = req.method.toUpperCase();
  if (['GET', 'HEAD', 'OPTIONS'].includes(method)) return true;
  if (req.headers['x-requested-with'] === 'SAYANATI-Client') return true;
  const origin = req.headers.origin;
  const host = (req.headers['x-forwarded-host'] as string) || req.headers.host;
  if (origin && host) {
    try {
      const parsed = new URL(origin);
      return parsed.host === host;
    } catch {
      return false;
    }
  }
  return false;
}

async function resolveSessionProfile(rawToken: string): Promise<ProfileRecord | null> {
  const tokenHash = hashToken(rawToken);
  const now = new Date();
  const rows = await db
    .select({ profileId: sessions.profileId })
    .from(sessions)
    .where(and(eq(sessions.tokenHash, tokenHash), gt(sessions.expiresAt, now)))
    .limit(1);
  if (!rows[0]) return null;
  return loadProfileById(rows[0].profileId);
}

export async function optionalAuth(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const { token, isCookie } = extractBearerOrCookie(req);
  if (!token) {
    next();
    return;
  }

  if (isCookie && !checkCsrfOrigin(req)) {
    res.status(403).json({ error: 'طلب غير مصرح به (تحقق CSRF).' });
    return;
  }

  try {
    // Authenticate strictly via server-side PostgreSQL session token
    const sessionProfile = await resolveSessionProfile(token);
    if (sessionProfile) {
      if (!sessionProfile.isActive) {
        res.status(403).json({ error: 'تم تعليق هذا الحساب من قبل الإدارة.' });
        return;
      }
      req.profile = sessionProfile;
      req.authSource = 'session';
    }
  } catch (error) {
    console.error('Auth verification error:', error);
  }

  next();
}

export async function requireAuth(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  await optionalAuth(req, res, () => {
    if (!req.profile) {
      res.status(401).json({ error: 'يرجى تسجيل الدخول للمتابعة.' });
      return;
    }
    next();
  });
}

export function requireRole(...roles: Array<'customer' | 'technician' | 'admin'>) {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    if (!req.profile) {
      res.status(401).json({ error: 'يرجى تسجيل الدخول للمتابعة.' });
      return;
    }
    if (!roles.includes(req.profile.role)) {
      res.status(403).json({ error: 'لا تملك الصلاحية لتنفيذ هذا الإجراء.' });
      return;
    }
    next();
  };
}

export function setSessionCookie(res: Response, rawToken: string, maxAgeMs: number): void {
  res.cookie('sayanati_session', rawToken, {
    httpOnly: true,
    secure: true,
    sameSite: 'none',
    partitioned: true,
    maxAge: maxAgeMs,
    path: '/',
  });
}

export function clearSessionCookie(res: Response): void {
  res.clearCookie('sayanati_session', {
    httpOnly: true,
    secure: true,
    sameSite: 'none',
    partitioned: true,
    path: '/',
  });
}
