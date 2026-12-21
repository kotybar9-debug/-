export interface SmsSendResult {
  sent: boolean;
  provider: 'twilio' | 'none';
  error?: string;
}

export function isSmsProviderConfigured(): boolean {
  const sid = process.env['TWILIO_ACCOUNT_SID']?.trim();
  const token = process.env['TWILIO_AUTH_TOKEN']?.trim();
  const from = process.env['TWILIO_FROM_NUMBER']?.trim();
  return Boolean(sid && token && from);
}

/**
 * Sends a real SMS message via Twilio REST API using server-side environment variables.
 * Never logs or exposes the OTP code or API credentials.
 */
export async function sendOtpSms(phoneE164: string, code: string): Promise<SmsSendResult> {
  const sid = process.env['TWILIO_ACCOUNT_SID']?.trim();
  const token = process.env['TWILIO_AUTH_TOKEN']?.trim();
  const from = process.env['TWILIO_FROM_NUMBER']?.trim();

  if (!sid || !token || !from) {
    return {
      sent: false,
      provider: 'none',
      error:
        'خدمة إرسال الرسائل النصية (SMS) غير مفعّلة بعد على الخادم. يرجى إضافة بيانات مزود Twilio في متغيرات البيئة (TWILIO_ACCOUNT_SID و TWILIO_AUTH_TOKEN و TWILIO_FROM_NUMBER).',
    };
  }

  const endpoint = `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(sid)}/Messages.json`;
  const authHeader = `Basic ${Buffer.from(`${sid}:${token}`).toString('base64')}`;
  const body = new URLSearchParams({
    To: phoneE164,
    From: from,
    Body: `رمز التحقق الخاص بك في منصة صيانتي هو: ${code}. صالح لمدة 5 دقائق. لا تشارك هذا الرمز مع أي شخص.`,
  });

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: authHeader,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: body.toString(),
    });

    if (!response.ok) {
      const errorText = await response.text().catch(() => '');
      console.error('Twilio SMS API error status:', response.status, errorText.slice(0, 200));
      return {
        sent: false,
        provider: 'twilio',
        error: 'تعذر إرسال رمز التحقق عبر الرسائل النصية حالياً. يرجى التأكد من صحة الرقم وإعدادات مزود SMS.',
      };
    }

    return { sent: true, provider: 'twilio' };
  } catch (err) {
    console.error('Failed to connect to SMS provider:', err);
    return {
      sent: false,
      provider: 'twilio',
      error: 'تعذر الاتصال بمزود الرسائل النصية. يرجى المحاولة بعد قليل.',
    };
  }
}
