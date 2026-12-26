// ==============================================================================
// Supabase Edge Function: registration-link
// Description: The public side of registration links (migration 170). A jobseeker without an account opens
//              /register/<token> and sends the NSRP form; the office reviews it before it joins the registry.
//              POST { action: 'info', token }                       → { label, officeName, isProvincial, isOpen }
//              POST { action: 'submit', token, payload, captchaToken, consent, website }
//                                                                    → { submitted: true }
//              Company links (migration 184), /register-company/<token>, NSRP Form 2 instead:
//              POST { action: 'company-info', token } and { action: 'company-submit', ... }, same answers
// Access:      Public (deploy with --no-verify-jwt). Nothing here reads or returns another person's data.
//              The database functions are granted to service_role only, so a form can't skip the CAPTCHA by
//              calling the database directly.
// Spam checks: Cloudflare Turnstile (CAPTCHA), a hidden `website` field people never fill in, and in the
//              database: 60 forms per link per hour, one waiting form per name + birthdate (or per company).
// Secrets:     SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY (set by Supabase), TURNSTILE_SECRET_KEY,
//              ALLOWED_ORIGINS (optional, comma-separated)
// ==============================================================================

import { serve } from 'https://deno.land/std@0.177.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.39.8'

const TOKEN_PATTERN = /^[0-9a-f]{32}$/
const MAX_BODY_BYTES = 120_000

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

// Errors whose message is safe to show the jobseeker, with their HTTP status
class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message)
  }
}

// The codes submit_registration_link raises (170), in words
const SUBMIT_ERRORS: Record<string, [number, string]> = {
  link_not_found: [404, 'This registration link does not exist. Ask the PESO office for the right link.'],
  link_closed: [410, 'This registration link is closed. Ask the PESO office for a new link.'],
  rate_limited: [429, 'Too many forms were sent through this link in the last hour. Please try again later.'],
  already_submitted: [409, 'A form with this name and birthdate is already waiting for review. The PESO office will contact you.'],
  invalid_form: [422, 'Some required details are missing or invalid: name, birthdate, town, barangay and contact number.'],
}

// The same codes for a company's NSRP Form 2 (submit_company_link, 184)
const COMPANY_SUBMIT_ERRORS: Record<string, [number, string]> = {
  ...SUBMIT_ERRORS,
  already_submitted: [409, 'A form for this company is already waiting for review. The PESO office will contact you.'],
  invalid_form: [422, 'Some required details are missing or invalid. Please check the form.'],
}

async function verifyCaptcha(captchaToken: string, remoteIp: string | null): Promise<boolean> {
  const secret = Deno.env.get('TURNSTILE_SECRET_KEY') ?? ''
  if (!secret) throw new HttpError(500, 'Online registration is not set up yet. Please register at the PESO office.')
  const form = new FormData()
  form.append('secret', secret)
  form.append('response', captchaToken)
  if (remoteIp) form.append('remoteip', remoteIp)
  const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body: form })
  if (!res.ok) return false
  const outcome = await res.json().catch(() => ({ success: false }))
  return outcome.success === true
}

serve(async (req: Request) => {
  const corsHeaders = corsHeadersFor(req)
  const jsonResponse = (body: Record<string, unknown>, status: number) =>
    new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })

  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders, status: 200 })

  try {
    if (req.method !== 'POST') throw new HttpError(405, 'Method not allowed')

    const raw = await req.text()
    if (raw.length > MAX_BODY_BYTES) throw new HttpError(413, 'The form is too large.')
    let body: Record<string, unknown>
    try {
      body = JSON.parse(raw)
    } catch {
      throw new HttpError(400, 'Invalid request.')
    }

    const token = String(body.token ?? '')
    if (!TOKEN_PATTERN.test(token)) throw new HttpError(404, SUBMIT_ERRORS.link_not_found[1])

    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? ''
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    if (!supabaseUrl || !serviceKey) throw new HttpError(500, 'Online registration is not set up yet.')
    const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } })

    // Jobseeker and company links differ only in the functions behind them
    const isCompany = body.action === 'company-info' || body.action === 'company-submit'
    const submitErrors = isCompany ? COMPANY_SUBMIT_ERRORS : SUBMIT_ERRORS

    // ── The link's name and office, for the page header ──
    if (body.action === 'info' || body.action === 'company-info') {
      const { data, error } = isCompany
        ? await admin.schema('employers').rpc('company_link_public', { p_token: token })
        : await admin.schema('applicants').rpc('registration_link_public', { p_token: token })
      if (error) throw new HttpError(500, 'Could not load the registration link.')
      const link = Array.isArray(data) ? data[0] : null
      if (!link) throw new HttpError(404, SUBMIT_ERRORS.link_not_found[1])
      return jsonResponse(
        { label: link.label, officeName: link.office_name, isProvincial: link.is_provincial, isOpen: link.is_open },
        200,
      )
    }

    if (body.action !== 'submit' && body.action !== 'company-submit') throw new HttpError(400, 'Invalid request.')

    // ── A form ──
    // Bots fill in every field; people never see this one. Answer as if it worked and keep nothing.
    if (typeof body.website === 'string' && body.website.trim() !== '') return jsonResponse({ submitted: true }, 200)

    if (body.consent !== true) throw new HttpError(422, 'Please agree to the Privacy Notice to send the form.')

    const captchaToken = String(body.captchaToken ?? '')
    const remoteIp = req.headers.get('cf-connecting-ip') ?? req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? null
    if (!captchaToken || !(await verifyCaptcha(captchaToken, remoteIp))) {
      throw new HttpError(403, 'The security check failed. Please complete it again and resend the form.')
    }

    if (!body.payload || typeof body.payload !== 'object' || Array.isArray(body.payload)) {
      throw new HttpError(422, submitErrors.invalid_form[1])
    }

    const { error } = isCompany
      ? await admin.schema('employers').rpc('submit_company_link', { p_token: token, p_payload: body.payload })
      : await admin.schema('applicants').rpc('submit_registration_link', { p_token: token, p_payload: body.payload })
    if (error) {
      const known = submitErrors[error.message]
      if (known) throw new HttpError(known[0], known[1])
      console.error(`${body.action} failed:`, error.message)
      throw new HttpError(500, 'The form could not be sent. Please try again.')
    }

    return jsonResponse({ submitted: true }, 200)
  } catch (error) {
    if (error instanceof HttpError) return jsonResponse({ error: error.message }, error.status)
    console.error('registration-link failed:', error)
    return jsonResponse({ error: 'Something went wrong. Please try again.' }, 500)
  }
})
