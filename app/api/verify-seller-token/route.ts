import { NextRequest, NextResponse } from 'next/server';
import { createStoreForOwner } from "@/lib/new-store";
// Admin client with no login cookie, so these queries always run with
// service-role permissions, even when the visitor is logged in.
import { getServerSupabase } from '@/lib/supabase/public';
import { createClient } from '@supabase/supabase-js';

interface TokenVerificationRequest {
  token: string;
}

export async function POST(request: NextRequest) {
  try {
    const body: TokenVerificationRequest = await request.json();
    const { token } = body;

    console.log('🔍 TOKEN VERIFICATION DEBUG: Request received');
    console.log('🔍 TOKEN VERIFICATION DEBUG: Token:', token?.substring(0, 20) + '...');

    if (!token) {
      console.log('🔍 TOKEN VERIFICATION DEBUG: No token provided');
      return NextResponse.json(
        { error: 'Verification token is required' },
        { status: 400 }
      );
    }

    const supabase = getServerSupabase();

    // Find and validate the verification token
    console.log('🔍 TOKEN VERIFICATION DEBUG: Looking up token in database');
    const { data: tokenData, error: tokenError } = await supabase
      .from('seller_verification_tokens')
      .select('email, user_id, expires_at, used_at')
      .eq('token', token)
      .single();

    console.log('🔍 TOKEN VERIFICATION DEBUG: Token lookup result:', {
      found: !!tokenData,
      error: tokenError?.message,
      email: tokenData?.email,
      expires: tokenData?.expires_at,
      used: tokenData?.used_at
    });

    if (tokenError || !tokenData) {
      console.log('🔍 TOKEN VERIFICATION DEBUG: Token not found or error');
      // Provide more specific error
      const specificError = tokenError?.code === 'PGRST116' ? 'Token not found in database' : 'Database error';
      return NextResponse.json(
        { error: `Invalid verification token: ${specificError}` },
        { status: 400 }
      );
    }

    // Check if token is expired
    const now = new Date();
    const expiresAt = new Date(tokenData.expires_at);

    console.log('🔍 TOKEN VERIFICATION DEBUG: Expiration check', {
      now: now.toISOString(),
      expiresAt: expiresAt.toISOString(),
      isExpired: now > expiresAt
    });

    if (now > expiresAt) {
      console.log('🔍 TOKEN VERIFICATION DEBUG: Token is expired');
      return NextResponse.json(
        { error: 'Verification token has expired. Please request a new one.' },
        { status: 400 }
      );
    }

    // Check if token was already used
    console.log('🔍 TOKEN VERIFICATION DEBUG: Usage check', {
      usedAt: tokenData.used_at,
      isUsed: !!tokenData.used_at
    });

    if (tokenData.used_at) {
      console.log('🔍 TOKEN VERIFICATION DEBUG: Token already used');
      return NextResponse.json(
        { error: 'Verification token has already been used' },
        { status: 400 }
      );
    }

    // Mark token as used
    console.log('🔍 TOKEN VERIFICATION DEBUG: Marking token as used');
    const { error: updateError } = await supabase
      .from('seller_verification_tokens')
      .update({ used_at: new Date().toISOString() })
      .eq('token', token);

    if (updateError) {
      console.error('🔍 TOKEN VERIFICATION DEBUG: Failed to mark token as used:', updateError);
      return NextResponse.json(
        { error: 'Failed to verify token' },
        { status: 500 }
      );
    }

    // Confirm the user in Supabase Auth
    console.log('🔍 TOKEN VERIFICATION DEBUG: Confirming user');
    const supabaseAdmin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
    const { error: confirmError } = await supabaseAdmin.auth.admin.updateUserById(tokenData.user_id, {
      email_confirm: true,
    });

    if (confirmError) {
      console.error('🔍 TOKEN VERIFICATION DEBUG: Failed to confirm user:', confirmError);
      // Still return success since token is verified
    } else {
      console.log('🔍 TOKEN VERIFICATION DEBUG: User confirmed successfully');
    }

    // Mark the email as verified, and make sure the store exists (older
    // sign-ups only got their store at this step).
    const { data: userDetails, error: userError } = await supabaseAdmin.auth.admin.getUserById(tokenData.user_id);
    if (userError) {
      console.error('Verify: could not load the user:', userError.message);
    } else {
      const meta = userDetails.user.user_metadata ?? {};
      await supabaseAdmin.auth.admin.updateUserById(tokenData.user_id, { user_metadata: { ...meta, nodebn_email_verified: true } });
      if (meta.store_name) await createStoreForOwner(tokenData.user_id, String(meta.store_name), meta.whatsapp_number ?? null);
    }

    return NextResponse.json({
      success: true,
      email: tokenData.email,
      message: 'Email verified successfully! You can now log in.',
    });

  } catch (error) {
    console.error('Token verification error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}