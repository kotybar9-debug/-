import { eq } from 'drizzle-orm';
import { db } from './index.ts';
import {
  complaints,
  conversations,
  maintenanceRequests,
  messages,
  notifications,
  profiles,
  reviews,
  serviceCategories,
  technicianOffers,
  technicianProfiles,
} from './schema.ts';

const CATEGORIES_SEED = [
  {
    slug: 'plumbing',
    nameAr: 'السباكة',
    nameEn: 'Plumbing',
    descriptionAr: 'كشف وإصلاح التسربات، استبدال الخلاطات والمواسير، تسليك الصرف وصيانة الخزانات والسخانات.',
    imageUrl: '/src/assets/images/service_plumbing_1797818087549.jpg',
    sortOrder: 1,
    isActive: true,
  },
  {
    slug: 'electrical',
    nameAr: 'الكهرباء',
    nameEn: 'Electrical',
    descriptionAr: 'فحص لوحات التوزيع والقواطع، إصلاح الأعطال والالتماس، تركيب الإنارة والأفياش وتأسيس النقاط.',
    imageUrl: '/src/assets/images/service_electrical_1797818087625.jpg',
    sortOrder: 2,
    isActive: true,
  },
  {
    slug: 'ac',
    nameAr: 'التكييف',
    nameEn: 'Air Conditioning',
    descriptionAr: 'تنظيف وغسيل المكيفات، تعبئة الفريون، إصلاح أعطال السبليت والمركزي وصيانة الكمبروسر.',
    imageUrl: '/src/assets/images/service_ac_1797818088352.jpg',
    sortOrder: 3,
    isActive: true,
  },
];

let seedPromise: Promise<void> | null = null;

export async function ensureSeedData(): Promise<void> {
  if (seedPromise) return seedPromise;
  seedPromise = runSeed().catch((err) => {
    seedPromise = null;
    throw err;
  });
  return seedPromise;
}

async function runSeed(): Promise<void> {
  // 1. Always ensure the 3 core service categories exist
  const catMap = new Map<string, number>();
  for (const cat of CATEGORIES_SEED) {
    const inserted = await db
      .insert(serviceCategories)
      .values(cat)
      .onConflictDoUpdate({
        target: serviceCategories.slug,
        set: {
          nameAr: cat.nameAr,
          nameEn: cat.nameEn,
          descriptionAr: cat.descriptionAr,
          imageUrl: cat.imageUrl,
          sortOrder: cat.sortOrder,
        },
      })
      .returning({ id: serviceCategories.id, slug: serviceCategories.slug });
    catMap.set(inserted[0].slug, inserted[0].id);
  }

  // 2. Check if demo seed already exists
  const existingDemo = await db
    .select({ id: profiles.id })
    .from(profiles)
    .where(eq(profiles.uid, 'demo-customer-individual'))
    .limit(1);

  if (existingDemo[0]) {
    return;
  }

  // 3. Seed clearly-labeled demo profiles (no unreachable random passwords; accessed via dedicated demo switcher)
  const upsertProfile = async (data: {
    uid: string;
    email: string;
    phone: string;
    fullName: string;
    role: 'customer' | 'technician' | 'admin';
    accountType: 'individual' | 'business';
    companyName?: string | null;
    city: string;
    avatarUrl?: string | null;
  }) => {
    const res = await db
      .insert(profiles)
      .values({
        ...data,
        companyName: data.companyName ?? null,
        avatarUrl: data.avatarUrl ?? null,
        passwordHash: null,
        isActive: true,
        isDemo: true,
      })
      .onConflictDoNothing({ target: profiles.uid })
      .returning({ id: profiles.id });

    if (res[0]) return res[0].id;
    const found = await db
      .select({ id: profiles.id })
      .from(profiles)
      .where(eq(profiles.uid, data.uid))
      .limit(1);
    return found[0].id;
  };

  const customerIndId = await upsertProfile({
    uid: 'demo-customer-individual',
    email: 'demo.customer@sayanati.sa',
    phone: '0501234567',
    fullName: 'أحمد العتيبي',
    role: 'customer',
    accountType: 'individual',
    city: 'الرياض',
  });

  const customerBizId = await upsertProfile({
    uid: 'demo-customer-business',
    email: 'demo.business@sayanati.sa',
    phone: '0559876543',
    fullName: 'فهد الشمري',
    role: 'customer',
    accountType: 'business',
    companyName: 'فندق نسيم الرياض',
    city: 'الرياض',
  });

  const techPlumberId = await upsertProfile({
    uid: 'demo-tech-plumber',
    email: 'demo.plumber@sayanati.sa',
    phone: '0542233445',
    fullName: 'عبدالله التوهمي',
    role: 'technician',
    accountType: 'individual',
    city: 'الرياض',
    avatarUrl: '/src/assets/images/tech_portrait_1_1797818088238.jpg',
  });

  const techAcId = await upsertProfile({
    uid: 'demo-tech-ac',
    email: 'demo.ac@sayanati.sa',
    phone: '0563344556',
    fullName: 'شاكر التوهمي',
    role: 'technician',
    accountType: 'individual',
    city: 'الرياض',
    avatarUrl: '/src/assets/images/tech_portrait_2_1797818089096.jpg',
  });

  const techElectricId = await upsertProfile({
    uid: 'demo-tech-electric',
    email: 'demo.electric@sayanati.sa',
    phone: '0537788990',
    fullName: 'ماجد السالم',
    role: 'technician',
    accountType: 'individual',
    city: 'جدة',
  });

  const techPendingId = await upsertProfile({
    uid: 'demo-tech-pending',
    email: 'demo.pending@sayanati.sa',
    phone: '0581122334',
    fullName: 'سعد الدوسري',
    role: 'technician',
    accountType: 'individual',
    city: 'الدمام',
  });

  await upsertProfile({
    uid: 'demo-admin',
    email: 'demo.admin@sayanati.sa',
    phone: '0500000001',
    fullName: 'إدارة صيانتي (عرض تجريبي)',
    role: 'admin',
    accountType: 'individual',
    city: 'الرياض',
  });

  // 4. Technician Profiles
  await db
    .insert(technicianProfiles)
    .values([
      {
        profileId: techPlumberId,
        specialty: 'plumbing',
        yearsExperience: 9,
        bio: 'فني سباكة معتمد متخصص في كشف التسربات بدون تكسير، صيانة الحمامات والمطابخ، وتركيب السخانات والخلاطات للمنازل والفنادق.',
        serviceAreas: ['الرياض', 'الدمام', 'الخبر'],
        availabilityStatus: 'available',
        verificationStatus: 'approved',
        ratingAvg: 4.9,
        reviewsCount: 18,
        completedJobsCount: 64,
      },
      {
        profileId: techAcId,
        specialty: 'ac',
        yearsExperience: 7,
        bio: 'أخصائي تكييف سبليت ومركزي، غسيل وصيانة دورية، فحص وتعبئة الفريون وإصلاح أعطال اللوحات الإلكترونية بسرعة ودقة.',
        serviceAreas: ['الرياض', 'جدة'],
        availabilityStatus: 'available',
        verificationStatus: 'approved',
        ratingAvg: 4.8,
        reviewsCount: 14,
        completedJobsCount: 51,
      },
      {
        profileId: techElectricId,
        specialty: 'electrical',
        yearsExperience: 11,
        bio: 'فني كهرباء منازل ومنشآت تجارية، فحص القواطع ولوحات التوزيع، معالجة الالتماسات وتركيب وحدات الإنارة الحديثة.',
        serviceAreas: ['الرياض', 'جدة', 'مكة المكرمة'],
        availabilityStatus: 'available',
        verificationStatus: 'approved',
        ratingAvg: 4.7,
        reviewsCount: 11,
        completedJobsCount: 43,
      },
      {
        profileId: techPendingId,
        specialty: 'plumbing',
        yearsExperience: 4,
        bio: 'فني سباكة متخصص في تمديدات المياه وصيانة السخانات المركزية وتنظيف الخزانات.',
        serviceAreas: ['الدمام', 'الخبر'],
        availabilityStatus: 'available',
        verificationStatus: 'pending',
        ratingAvg: 0,
        reviewsCount: 0,
        completedJobsCount: 0,
      },
    ])
    .onConflictDoNothing({ target: technicianProfiles.profileId });

  // 5. Maintenance Requests (across workflow statuses)
  const req1Res = await db
    .insert(maintenanceRequests)
    .values({
      requestNumber: 'SYN-1001',
      customerId: customerIndId,
      categoryId: catMap.get('plumbing')!,
      categorySlug: 'plumbing',
      problemType: 'تسرب مياه أسفل المغسلة',
      description: 'يوجد تسرب مستمر من وصلة المياه أسفل مغسلة الحمام الرئيسي ويحتاج فحص واستبدال القطعة التالفة.',
      photos: ['/src/assets/images/service_plumbing_1797818087549.jpg'],
      city: 'الرياض',
      address: 'حي الياسمين، شارع أنس بن مالك، فيلا 14',
      locationNotes: 'البوابة الشمالية بجانب موقف السيارة',
      priority: 'urgent',
      preferredDate: '2026-12-22',
      preferredTime: '10:00 صباحاً',
      contactPhone: '0501234567',
      status: 'receiving_offers',
      isDemo: true,
    })
    .onConflictDoNothing({ target: maintenanceRequests.requestNumber })
    .returning({ id: maintenanceRequests.id });

  const req2Res = await db
    .insert(maintenanceRequests)
    .values({
      requestNumber: 'SYN-1002',
      customerId: customerBizId,
      categoryId: catMap.get('ac')!,
      categorySlug: 'ac',
      problemType: 'صيانة دورية لمكيفات الدور الثاني',
      description: 'نحتاج فحص وتنظيف 6 وحدات تكييف سبليت في غرف النزلاء بالدور الثاني مع التحقق من مستوى الفريون.',
      photos: ['/src/assets/images/service_ac_1797818088352.jpg'],
      city: 'الرياض',
      address: 'حي العليا، طريق الملك فهد، فندق نسيم الرياض',
      locationNotes: 'التواصل مع استقبال الصيانة بالدور الأرضي',
      priority: 'normal',
      preferredDate: '2026-12-24',
      preferredTime: '02:00 ظهراً',
      contactPhone: '0559876543',
      status: 'in_progress',
      assignedTechnicianId: techAcId,
      acceptedPrice: 950,
      isDemo: true,
    })
    .onConflictDoNothing({ target: maintenanceRequests.requestNumber })
    .returning({ id: maintenanceRequests.id });

  const req3Res = await db
    .insert(maintenanceRequests)
    .values({
      requestNumber: 'SYN-1003',
      customerId: customerIndId,
      categoryId: catMap.get('electrical')!,
      categorySlug: 'electrical',
      problemType: 'هبوط متكرر في قاطع الكهرباء',
      description: 'القاطع الفرعي للمطبخ يفصل عند تشغيل أكثر من جهاز في نفس الوقت، نرغب في فحص الأحمال وسلامة القاطع.',
      photos: ['/src/assets/images/service_electrical_1797818087625.jpg'],
      city: 'الرياض',
      address: 'حي النرجس، شارع ريحانة بنت زيد، شقة 7',
      priority: 'normal',
      preferredDate: '2026-12-18',
      preferredTime: '05:00 مساءً',
      contactPhone: '0501234567',
      status: 'completed',
      assignedTechnicianId: techElectricId,
      acceptedPrice: 240,
      technicianCompletedAt: new Date(Date.now() - 86400000 * 2),
      customerConfirmedAt: new Date(Date.now() - 86400000 * 1),
      isDemo: true,
    })
    .onConflictDoNothing({ target: maintenanceRequests.requestNumber })
    .returning({ id: maintenanceRequests.id });

  const req4Res = await db
    .insert(maintenanceRequests)
    .values({
      requestNumber: 'SYN-1004',
      customerId: customerBizId,
      categoryId: catMap.get('plumbing')!,
      categorySlug: 'plumbing',
      problemType: 'ضعف ضغط المياه في المطابخ',
      description: 'انخفاض ملحوظ في ضغط المياه في مطبخ المطعم الأرضي خلال ساعات الذروة ويحتاج فحص المضخة والصمامات.',
      photos: [],
      city: 'الرياض',
      address: 'حي العليا، طريق الملك فهد، فندق نسيم الرياض',
      priority: 'urgent',
      preferredDate: '2026-12-21',
      preferredTime: '09:00 صباحاً',
      contactPhone: '0559876543',
      status: 'pending',
      isDemo: true,
    })
    .onConflictDoNothing({ target: maintenanceRequests.requestNumber })
    .returning({ id: maintenanceRequests.id });

  const req1Id = req1Res[0]?.id;
  const req2Id = req2Res[0]?.id;
  const req3Id = req3Res[0]?.id;
  const req4Id = req4Res[0]?.id;

  // 6. Technician Offers
  if (req1Id) {
    await db
      .insert(technicianOffers)
      .values({
        requestId: req1Id,
        technicianId: techPlumberId,
        price: 180,
        estimatedTime: 'خلال ساعتين',
        message: 'متوفر اليوم وأحضر معي الوصلات الأصلية والأدوات اللازمة للكشف والإصلاح الفوري مع ضمان 30 يوماً.',
        status: 'pending',
      })
      .onConflictDoNothing();
  }

  if (req2Id) {
    const offer2 = await db
      .insert(technicianOffers)
      .values({
        requestId: req2Id,
        technicianId: techAcId,
        price: 950,
        estimatedTime: 'خلال 4 ساعات',
        message: 'السعر يشمل التنظيف العميق بالماء والضغط للوحدات الست وفحص ضغط الفريون والوصلات.',
        status: 'accepted',
      })
      .onConflictDoNothing()
      .returning({ id: technicianOffers.id });

    if (offer2[0]) {
      await db
        .update(maintenanceRequests)
        .set({ acceptedOfferId: offer2[0].id })
        .where(eq(maintenanceRequests.id, req2Id));
    }

    const conv = await db
      .insert(conversations)
      .values({
        requestId: req2Id,
        customerId: customerBizId,
        technicianId: techAcId,
      })
      .onConflictDoNothing({ target: conversations.requestId })
      .returning({ id: conversations.id });

    if (conv[0]) {
      await db.insert(messages).values([
        {
          conversationId: conv[0].id,
          senderId: customerBizId,
          body: 'مرحباً يوسف، تم تجهيز مفاتيح الغرف للدور الثاني، متى الموعد المتوقع للوصول؟',
          isRead: true,
        },
        {
          conversationId: conv[0].id,
          senderId: techAcId,
          body: 'أهلاً أستاذ فهد، أنا في الموقع الآن وبدأت بأول وحدتين، وسأبلغكم عند الانتهاء.',
          isRead: false,
        },
      ]);
    }
  }

  if (req3Id) {
    const offer3 = await db
      .insert(technicianOffers)
      .values({
        requestId: req3Id,
        technicianId: techElectricId,
        price: 240,
        estimatedTime: 'خلال 90 دقيقة',
        message: 'سيتم فحص القاطع وتوزيع الأحمال باستخدام جهاز قياس رقمي مع استبدال القاطع إن لزم الأمر.',
        status: 'accepted',
      })
      .onConflictDoNothing()
      .returning({ id: technicianOffers.id });

    if (offer3[0]) {
      await db
        .update(maintenanceRequests)
        .set({ acceptedOfferId: offer3[0].id })
        .where(eq(maintenanceRequests.id, req3Id));
    }

    await db
      .insert(reviews)
      .values({
        requestId: req3Id,
        customerId: customerIndId,
        technicianId: techElectricId,
        rating: 5,
        comment: 'عمل ممتاز ودقة في الموعد، تم اكتشاف المشكلة وحلها من أول زيارة.',
      })
      .onConflictDoNothing({ target: reviews.requestId });
  }

  // 7. Notifications & Sample Complaint
  await db.insert(notifications).values([
    {
      userId: customerIndId,
      title: 'عرض سعر جديد على طلبك',
      body: 'قدّم الفني خالد المنصور عرضاً بقيمة 180 ر.س لطلب SYN-1001.',
      type: 'new_offer',
      relatedRequestId: req1Id ?? null,
      isRead: false,
    },
    {
      userId: customerBizId,
      title: 'تحديث حالة الطلب',
      body: 'بدأ الفني يوسف الحربي تنفيذ طلب صيانة المكيفات SYN-1002.',
      type: 'status_update',
      relatedRequestId: req2Id ?? null,
      isRead: false,
    },
    {
      userId: techPlumberId,
      title: 'طلب سباكة عاجل متاح',
      body: 'طلب جديد رقم SYN-1004 في منطقتك يحتاج مراجعة وتقديم عرض.',
      type: 'status_update',
      relatedRequestId: req4Id ?? null,
      isRead: false,
    },
  ]);

  await db.insert(complaints).values({
    requestId: req3Id ?? null,
    reporterId: customerIndId,
    subject: 'استفسار حول فاتورة القطعة الإضافية',
    details: 'تم إنجاز العمل بشكل ممتاز وأرغب فقط في توثيق نوع القاطع الجديد ضمن تفاصيل الطلب.',
    status: 'open',
  });
}
