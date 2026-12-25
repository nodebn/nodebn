import { NextRequest, NextResponse } from 'next/server';
import { createStoreForOwner } from '@/lib/new-store';
import { acceptPreview, getPreviewByCode, previewState } from '@/lib/previews';
import { sendPushToAdmins } from '@/lib/push';
import { sendVerificationEmail } from '@/lib/seller-verification-email';
import { getServerSupabase } from '@/lib/supabase/public';
import { randomBytes } from 'crypto';

// Email sending configuration
const EMAIL_FROM = process.env.EMAIL_FROM || 'nodebrunei@gmail.com'; // Your verified email address
const EMAIL_SERVICE = process.env.EMAIL_SERVICE || 'resend'; // 'resend' or 'sendgrid'
const ADMIN_EMAIL = process.env.ADMIN_EMAIL || EMAIL_FROM; // Email to receive new seller notifications

interface SellerRegistrationRequest {
  email: string;
  password: string;
  storeName: string;
  whatsappNumber?: string;
  /** Set when taking over a NodeBN preview store. */
  previewCode?: string;
}

async function sendAdminNotification(email: string, storeName: string, whatsappNumber?: string) {

  const notificationHtml = `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>New Seller Registration - NodeBN</title>
    <style>
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; margin: 0; padding: 0; background-color: #f8fafc; }
        .container { max-width: 600px; margin: 0 auto; background-color: #ffffff; border-radius: 8px; overflow: hidden; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1); }
        .header { background: linear-gradient(135deg, #10b981 0%, #059669 100%); padding: 40px 30px; text-align: center; color: white; }
        .content { padding: 40px 30px; line-height: 1.6; color: #374151; }
        .highlight { background: linear-gradient(135deg, #ecfdf5 0%, #d1fae5 100%); padding: 20px; border-radius: 8px; border-left: 4px solid #10b981; margin: 24px 0; }
        .footer { background-color: #f9fafb; padding: 24px 30px; text-align: center; color: #6b7280; font-size: 14px; border-top: 1px solid #e5e7eb; }
        .logo { font-size: 28px; font-weight: bold; margin-bottom: 8px; color: white; }
        .details { background-color: #f3f4f6; padding: 16px; border-radius: 6px; font-family: 'SF Mono', Monaco, 'Cascadia Code', 'Roboto Mono', Consolas, 'Courier New', monospace; font-size: 14px; margin: 16px 0; }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <div class="logo">NodeBN</div>
            <h1>New Seller Registration</h1>
        </div>
        <div class="content">
            <p>Hi Admin,</p>
            <p>A new seller has just registered on NodeBN! Here are the details:</p>

            <div class="highlight">
                <strong>New Seller Details:</strong><br>
                📧 Email: ${email}<br>
                🏪 Store Name: ${storeName}<br>
                ${whatsappNumber ? `📱 WhatsApp: ${whatsappNumber}` : ''}
            </div>

            <p>The seller will need to verify their email address before they can set up their store and start selling.</p>

            <div class="details">
                Registration Time: ${new Date().toLocaleString()}<br>
                Status: Awaiting Email Verification
            </div>

            <p>You can monitor the seller's progress in the admin dashboard once they complete verification.</p>
        </div>
        <div class="footer">
            <p>This is an automated notification from NodeBN.</p>
            <p>NodeBN - WhatsApp Commerce Made Simple</p>
        </div>
    </div>
</body>
</html>`;

  const notificationText = `
New Seller Registration Alert

A new seller has registered on NodeBN:

Email: ${email}
Store Name: ${storeName}
${whatsappNumber ? `WhatsApp: ${whatsappNumber}` : ''}
Registration Time: ${new Date().toLocaleString()}
Status: Awaiting Email Verification

The seller will need to verify their email before setting up their store.

NodeBN - WhatsApp Commerce Made Simple
`;

  // Send notification email
  if (EMAIL_SERVICE === 'resend') {
    const RESEND_API_KEY = process.env.RESEND_API_KEY;
    if (!RESEND_API_KEY) {
      console.warn('⚠️ RESEND_API_KEY not configured - skipping admin notification');
      return;
    }

    try {
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${RESEND_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: EMAIL_FROM,
          to: ADMIN_EMAIL,
          subject: `🆕 New Seller Registration: ${storeName}`,
          html: notificationHtml,
          text: notificationText,
          reply_to: 'nodebrunei@gmail.com',
          headers: {
            'X-Entity-Ref-ID': `admin-notification-${Date.now()}`,
          },
          tags: [
            { name: 'email_type', value: 'admin_notification' },
            { name: 'priority', value: 'high' },
          ],
        }),
      });

      if (!response.ok) {
        const error = await response.text();
        console.warn('⚠️ Failed to send admin notification:', error);
      } else {
        console.log('✅ Admin notification sent for new seller:', email);
      }
    } catch (error) {
      console.warn('⚠️ Error sending admin notification:', error);
    }
  }
}

/**
 * Seller sign-up: creates the account and the store straight away, so the
 * seller goes directly into the setup guide. The email address is verified
 * afterwards (link in the email; a dashboard banner reminds them until then).
 */
// Simple spam guard: at most 5 sign-ups per 10 minutes from one address
// (per server instance).
const recentSignups = new Map<string, number[]>();
function tooManySignups(ip: string) {
  const now = Date.now();
  const list = (recentSignups.get(ip) ?? []).filter((t) => now - t < 10 * 60 * 1000);
  if (list.length >= 5) return true;
  list.push(now);
  recentSignups.set(ip, list);
  if (recentSignups.size > 5000) recentSignups.clear();
  return false;
}

export async function POST(request: NextRequest) {
  try {

    const body: SellerRegistrationRequest = await request.json();
    const email = String(body?.email ?? '').trim().toLowerCase();
    const password = String(body?.password ?? '');
    const storeName = String(body?.storeName ?? '').trim();
    const whatsappNumber = body?.whatsappNumber ? String(body.whatsappNumber).trim() : undefined;

    if (!email || !password || !storeName) {
      return NextResponse.json({ error: 'Email, password and store name are required.' }, { status: 400 });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 200) {
      return NextResponse.json({ error: 'Please enter a valid email address.' }, { status: 400 });
    }
    if (password.length < 8 || password.length > 128) {
      return NextResponse.json({ error: 'Password must be at least 8 characters long.' }, { status: 400 });
    }
    const waDigits = (whatsappNumber ?? '').replace(/\D/g, '');
    if (!/^673\d{7}$/.test(waDigits)) {
      return NextResponse.json({ error: 'Enter your Brunei WhatsApp number: +673 and 7 digits.' }, { status: 400 });
    }
    if (storeName.length < 2 || storeName.length > 60) {
      return NextResponse.json({ error: 'Store name must be 2 to 60 characters.' }, { status: 400 });
    }

    const ip = (request.headers.get('x-forwarded-for') ?? '').split(',')[0].trim() || 'unknown';
    if (tooManySignups(ip)) {
      return NextResponse.json({ error: 'Too many sign-ups from this network. Please try again in a few minutes.' }, { status: 429 });
    }

    // Taking over a preview store? It must still be open.
    const previewCode = typeof body?.previewCode === 'string' ? body.previewCode : null;
    if (previewCode) {
      const found = await getPreviewByCode(previewCode);
      if (!found || previewState(found.preview) !== 'open') {
        return NextResponse.json({ error: 'This preview has ended. You can still create a store from the sign-up page.' }, { status: 410 });
      }
    }

    const admin = getServerSupabase();

    // The account can sign in now; nodebn_email_verified tracks the email link.
    const { data: created, error: createError } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { store_name: storeName, whatsapp_number: '+' + waDigits, nodebn_email_verified: false },
    });
    if (createError || !created?.user) {
      const taken = /already|registered|exists/i.test(createError?.message ?? '');
      if (!taken) console.error('Seller sign-up error:', createError?.message);
      return NextResponse.json(
        { error: taken ? 'This email already has an account. Please sign in instead.' : 'Could not create your account. Please try again.', code: taken ? 'email_taken' : 'failed' },
        { status: taken ? 409 : 500 },
      );
    }
    const userId = created.user.id;

    const slug = await createStoreForOwner(userId, storeName, '+' + waDigits);
    if (!slug) {
      // Don't leave an account without a store behind.
      await admin.auth.admin.deleteUser(userId).catch(() => {});
      return NextResponse.json({ error: 'Could not create your store. Please try again.' }, { status: 500 });
    }

    if (previewCode) {
      const { data: storeRow } = await admin.from('stores').select('id').eq('owner_id', userId).maybeSingle();
      if (storeRow?.id) {
        const copied = await acceptPreview(previewCode, storeRow.id as string);
        if (copied !== null) {
          await sendPushToAdmins({
            title: `🎉 Preview accepted: ${storeName}`.slice(0, 80),
            body: `${copied} products moved to their new store.`,
            url: '/admin',
            tag: `preview-${slug}`.slice(0, 32),
            icon: '/icons/admin-192.png',
          }).catch(() => 0);
        }
      }
    }

    // Verification link (best effort: the seller is in either way).
    await admin.from('seller_verification_tokens').delete().eq('email', email);
    const token = randomBytes(16).toString('base64url');
    const { error: tokenError } = await admin.from('seller_verification_tokens').insert({
      email,
      token,
      expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
      user_id: userId,
    });
    if (tokenError) console.error('Verification token error:', tokenError.message);
    else await sendVerificationEmail(email, token, storeName).catch((e) => console.error('Verification email failed:', e));

    await sendAdminNotification(email, storeName, whatsappNumber).catch(() => {});

    return NextResponse.json({ ok: true, slug });
  } catch (error) {
    console.error('Registration error:', error);
    return NextResponse.json({ error: 'Registration failed. Please try again.' }, { status: 500 });
  }
}
