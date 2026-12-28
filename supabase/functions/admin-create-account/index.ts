// ==============================================================================
// Supabase Edge Function: admin-create-account
// Description: Creates the login of an account an admin adds (Admin → User Accounts), already confirmed and
//              without sending any email: PESO office logins use addresses that have no mailbox.
//              The browser then saves the core.profiles row under the admin's own access.
// Access:      Active admins only. The caller's JWT is verified and their role read under their own access;
//              the service-role key is used only to create the login.
// Secrets:     SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY (set by Supabase),
//              ALLOWED_ORIGINS (optional)
// ==============================================================================

import { serve } from 'https://deno.land/std@0.177.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.39.8'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const allowedOrigins = (Deno.env.get('ALLOWED_ORIGINS') ?? '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean)

function corsHeadersFor(req: Request): Record<string, string> {
  const origin = req.headers.get('Origin') ?? ''
  const allowOrigin = allowedOrigins.length === 0 ? '*' : allowedOrigins.includes(origin) ? origin : allowedOrigins[0]
  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  }
}

// Errors whose message is safe to show the caller, with their HTTP status
class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message)
  }
}

serve(async (req: Request) => {
  const corsHeaders = corsHeadersFor(req)
  const jsonResponse = (body: Record<string, unknown>, status: number) =>
    new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })

  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders, status: 200 })

  try {
    if (req.method !== 'POST') throw new HttpError(405, 'Method not allowed')

    const authHeader = req.headers.get('Authorization') ?? ''
    if (!authHeader.startsWith('Bearer ')) throw new HttpError(401, 'Sign in as an admin.')

    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? ''
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? ''
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    if (!supabaseUrl || !anonKey || !serviceKey) throw new HttpError(500, 'Creating accounts is not set up yet.')

    // 1. The caller: an active admin
    const callerClient = createClient(supabaseUrl, anonKey, { global: { headers: { Authorization: authHeader } } })
    const { data: userData, error: userError } = await callerClient.auth.getUser()
    if (userError || !userData.user) throw new HttpError(401, 'Sign in as an admin.')
    const { data: caller, error: callerError } = await callerClient
      .schema('core')
      .from('profiles')
      .select('role, status')
      .eq('id', userData.user.id)
      .maybeSingle()
    if (callerError) throw new HttpError(500, 'Could not check your account.')
    if (caller?.role !== 'admin' || caller.status === 'inactive') {
      throw new HttpError(403, 'Only an admin can create accounts.')
    }

    // 2. The login. Its role comes from core.profiles, never from here
    const body = await req.json().catch(() => ({}))
    const email = String(body.email ?? '').trim().toLowerCase()
    const password = String(body.password ?? '')
    if (!EMAIL_PATTERN.test(email)) throw new HttpError(400, 'Enter a valid email address.')
    if (!password) throw new HttpError(400, 'Enter a password.')

    const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } })
    const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true })
    if (error) {
      if (/already|registered|exists/i.test(error.message)) throw new HttpError(409, 'This email already has an account.')
      // The password policy is the only other thing the admin can fix
      if (error.status === 422) throw new HttpError(422, error.message)
      console.error('createUser failed:', error.message)
      throw new HttpError(502, 'The account could not be created.')
    }

    return jsonResponse({ userId: data.user.id }, 200)
  } catch (error) {
    if (error instanceof HttpError) return jsonResponse({ error: error.message }, error.status)
    console.error('admin-create-account failed:', error)
    return jsonResponse({ error: 'The account could not be created.' }, 500)
  }
})
