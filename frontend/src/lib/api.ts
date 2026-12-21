import i18n from 'i18next'
import { getSession, savedSession, setSession } from './session'
import type { AuthResponse, ProblemDetails } from './types'
import { ask, askReason } from './ask'

/** Platform-admin changes (not typing the admin code itself). */
const ADMIN_CHANGE = /^\/v1\/platform\/(?!two-step)/

/** The request never reached the server (offline, or the server is down). Safe to retry later. */
export class NetworkError extends Error {
  constructor() {
    super(i18n.t('errors.network', { defaultValue: 'No connection' }))
  }
}

/** The server answered with an error. */
export class ApiError extends Error {
  status: number
  problem: ProblemDetails | null

  constructor(status: number, problem: ProblemDetails | null) {
    super(friendlyError(status, problem))
    this.status = status
    this.problem = problem
  }
}

/** The first field error, else the detail or title: the text to show the shopkeeper. */
export function problemMessage(problem: ProblemDetails | null): string | undefined {
  const firstError = problem?.errors ? Object.values(problem.errors)[0]?.[0] : undefined
  return firstError ?? problem?.detail ?? problem?.title
}

/** A short machine name for the problem: the server's `code`, or a title or type written as one ("email-taken"). */
export function problemCode(problem: ProblemDetails | null): string | undefined {
  const slug = (s?: string) => (s && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(s) ? s : undefined)
  return slug(problem?.code) ?? slug(problem?.title) ?? slug(problem?.type)
}

/**
 * What the shopkeeper reads when the server says no, in the app's language. A known problem code has its own
 * sentence (errors.code.*). Otherwise the server's own words: as they are in English; in Hindi or Gujarati after a
 * translated lead that says what kind of problem it is ("जानकारी ठीक नहीं — Enter a valid email."), since most
 * server text is still English.
 */
export function friendlyError(status: number, problem: ProblemDetails | null): string {
  const code = problemCode(problem)
  if (code && i18n.exists(`errors.code.${code}`)) return i18n.t(`errors.code.${code}`)
  const server = problemMessage(problem)
  // The web server's standard titles ("Forbidden", "Not Found") say nothing the translated lead doesn't.
  const readable = server && server !== code && !STANDARD_TITLES.has(server) ? server : undefined
  const lead = i18n.t(`errors.status.${statusKind(status)}`, { defaultValue: '' })
  if (!lead) return readable ?? `Request failed (${status})`
  const english = (i18n.language ?? 'en').startsWith('en') || i18n.language === 'hn'
  // Server text already in Hindi or Gujarati (or the app in English): it says it best.
  if (readable && (english || /[ऀ-૿]/.test(readable))) return readable
  return readable ? `${lead} — ${readable}` : lead
}

const STANDARD_TITLES = new Set(['Bad Request', 'Unauthorized', 'Forbidden', 'Not Found', 'Method Not Allowed', 'Conflict', 'Payload Too Large', 'Too Many Requests', 'Internal Server Error', 'Service Unavailable', 'An error occurred while processing your request.', 'One or more validation errors occurred.'])

function statusKind(status: number): string {
  if (status === 400 || status === 422) return 'invalid'
  if (status === 401) return 'signedOut'
  if (status === 403) return 'forbidden'
  if (status === 404) return 'notFound'
  if (status === 409) return 'conflict'
  if (status === 413) return 'tooBig'
  if (status === 429) return 'tooMany'
  if (status >= 500) return 'server'
  return 'other'
}

/**
 * A proxy (Nginx in production, Vite in development) answers 502/503/504 when the API behind it is down or
 * restarting. To the shop that is the same as no internet: use the saved copy and keep entries in the outbox.
 * The API's own 503s ("Codes by SMS aren't available right now") come as JSON and are shown as they are.
 */
const GATEWAY_DOWN = new Set([502, 503, 504])

/** True for a proxy's "the API is down" page; false for an answer the API itself gave. */
export function isGatewayDown(response: Pick<Response, 'status' | 'headers'>): boolean {
  return GATEWAY_DOWN.has(response.status) && !(response.headers.get('content-type') ?? '').includes('json')
}

async function send(path: string, method: string, body: unknown, token?: string, extra?: Record<string, string>): Promise<Response> {
  const response = await fetchOrThrow(path, method, body, token, extra)
  if (isGatewayDown(response)) throw new NetworkError()
  return response
}

async function fetchOrThrow(path: string, method: string, body: unknown, token?: string, extra?: Record<string, string>): Promise<Response> {
  try {
    return await fetch(`/api${path}`, {
      method,
      // Form data (a voice recording) goes as-is: the browser sets its multipart content type.
      headers: {
        ...(body === undefined || body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        // The phone's clock: the server puts entry times right when it is wrong.
        'X-Client-Time': new Date().toISOString(),
        ...(billPasscode ? { 'X-Bill-Passcode': billPasscode } : {}),
        ...(supervisorPin ? { 'X-Supervisor-Pin': supervisorPin } : {}),
        ...(changeReason ? { 'X-Change-Reason': encodeURIComponent(changeReason) } : {}),
        ...extra,
      },
      body: body === undefined ? undefined : body instanceof FormData ? body : JSON.stringify(body),
    })
  } catch {
    throw new NetworkError()
  }
}

let refreshing: Promise<boolean> | null = null

/** One tab at a time across the whole app (where the browser can), else just within this tab. */
function oneAtATime<T>(work: () => Promise<T>): Promise<T> {
  const locks = typeof navigator !== 'undefined' ? (navigator as Navigator & { locks?: LockManager }).locks : undefined
  return locks ? (locks.request('gk-session-refresh', work) as Promise<T>) : work()
}

/**
 * Swaps the refresh token for new tokens. One at a time: parallel calls in this tab share the same refresh, and tabs
 * take turns. A tab whose token another tab has already swapped takes that tab's new session instead of sending the
 * old token, which the server would take for a stolen one and sign the person out everywhere.
 */
export function refreshSession(): Promise<boolean> {
  const mine = getSession()?.refreshToken
  refreshing ??= oneAtATime(async () => {
    try {
      const saved = savedSession()
      if (saved && saved.refreshToken !== mine && new Date(saved.accessTokenExpiresAt).getTime() > Date.now() + 60_000) {
        setSession(saved)
        return true
      }
      const session = saved ?? getSession()
      if (!session) return false
      const response = await send('/v1/auth/refresh', 'POST', { refreshToken: session.refreshToken })
      if (response.ok) {
        setSession((await response.json()) as AuthResponse)
        return true
      }
      if (response.status === 401) setSession(null)
      return false
    } finally {
      refreshing = null
    }
  })
  return refreshing
}

function expiresSoon(session: AuthResponse) {
  return new Date(session.accessTokenExpiresAt).getTime() - Date.now() < 60_000
}

/**
 * Calls the API as the signed-in user: refreshes the access token when it is about to expire, and once
 * more on a 401. Returns the raw response; throws {@link NetworkError} when there is no connection.
 */
/** Asks an admin why, once; the headers go with every request of that one change (a long list sent in parts). */
export async function adminReason(): Promise<Record<string, string>> {
  const reason = await askReason(i18n.t('reason.ask'))
  if (!reason) throw new Error(i18n.t('reason.cancelled'))
  return { 'X-Admin-Reason': reason.reason, 'X-Admin-Note': encodeURIComponent(reason.note.trim()), ...(reason.caseRef ? { 'X-Admin-Case': /^\d+$/.test(reason.caseRef) ? `CASE-${reason.caseRef.padStart(6, '0')}` : reason.caseRef } : {}) }
}

/** `headers`: more to send (an outbox entry's bill passcode, typed when it was made offline). */
export async function request(path: string, method = 'GET', body?: unknown, headers?: Record<string, string>): Promise<Response> {
  // Every platform-admin change says why (kept in the admin log); the last reason is offered again.
  if (method !== 'GET' && ADMIN_CHANGE.test(path) && !headers?.['X-Admin-Reason']) {
    // Asked fresh each time: a pre-filled reason gets clicked through without thinking.
    headers = { ...headers, ...(await adminReason()) }
  }
  let session = getSession()
  if (session && expiresSoon(session)) {
    await refreshSession()
    session = getSession()
  }

  let response = await send(path, method, body, session?.accessToken, headers)
  if (response.status === 401 && session && (await refreshSession())) {
    response = await send(path, method, body, getSession()?.accessToken, headers)
  }
  // A helper stopped by the owner's limit can send it to the owner instead (approved, it is run once from Home).
  if (response.status === 403 && !headers?.['X-Ask-Owner'] && !headers?.['X-Shop-Approval']) {
    const stopped = (await response.clone().json().catch(() => null)) as { code?: string; canAsk?: boolean; detail?: string } | null
    if (stopped?.code === 'staff.limit' && stopped.canAsk) {
      const why = await ask(`${stopped.detail ?? ''}\n\n${i18n.t('askOwner.prompt')}`)
      if (why !== null) {
        const asked = await send(path, method, body, getSession()?.accessToken, { ...headers, 'X-Ask-Owner': encodeURIComponent(why.trim() || '-') })
        if (asked.status === 202) {
          const held = (await asked.clone().json().catch(() => null)) as { title?: string } | null
          throw new HeldError(held?.title ?? i18n.t('askOwner.sent'))
        }
        return asked
      }
    }
  }
  // A risky admin change was held for a second admin or 24 hours: not done yet, so it isn't treated as a success.
  if (response.status === 202 && ADMIN_CHANGE.test(path)) {
    const held = (await response.clone().json().catch(() => null)) as { code?: string; title?: string } | null
    if (held?.code === 'admin.held') throw new HeldError(held.title ?? i18n.t('pendingReq.held'))
  }
  return response
}

export async function readProblem(response: Response): Promise<ProblemDetails | null> {
  try {
    return (await response.json()) as ProblemDetails
  } catch {
    return null
  }
}

/** A risky admin change waiting for a second admin or 24 hours: not done, not failed (see Shops/PendingActions.cs). */
export class HeldError extends Error {
  constructor(message: string) { super(message); this.name = 'HeldError' }
}

/** {@link request}, then the JSON body; throws {@link ApiError} for an error status. */
export async function api<T>(path: string, method = 'GET', body?: unknown, headers?: Record<string, string>): Promise<T> {
  const response = await request(path, method, body, headers)
  if (!response.ok) throw new ApiError(response.status, await readProblem(response))
  // 204 No Content: nothing to read (an action done, or nothing there yet).
  if (response.status === 204) return undefined as T
  return (await response.json()) as T
}

/** Why a change is being made (a price cut, a stock fix): sent with it while {@link withChangeReason} runs, and kept in the audit log. */
let changeReason: string | null = null

/** Runs the save with a reason attached to every request it sends (header X-Change-Reason). */
export async function withChangeReason<T>(reason: string | null, run: () => Promise<T>): Promise<T> {
  changeReason = reason?.trim() || null
  try {
    return await run()
  } finally {
    changeReason = null
  }
}

/** The bill passcode typed for the action being sent: only while {@link withBillPasscode} retries it. */
let billPasscode: string | null = null
/** A supervisor's PIN approving a cashier's cancel, return or low price: only while it is being sent. */
let supervisorPin: string | null = null

/** The server wants the shop's bill passcode for this action (cancel a bill, a return…). */
export const needsBillPasscode = (error: unknown): error is ApiError => error instanceof ApiError && error.status === 403 && error.problem?.type === 'bill-passcode'
/** The server wants a supervisor to approve a cashier's action. */
export const needsSupervisor = (error: unknown): error is ApiError => error instanceof ApiError && error.status === 403 && error.problem?.type === 'supervisor-pin'

/**
 * Runs an action that undoes money. When the shop has a bill passcode, the server refuses it at first: then the
 * passcode is asked for and the action sent again with it. Closing the prompt ends it with the server's refusal.
 */
export async function withBillPasscode<T>(run: () => Promise<T>, askPasscode: (wrongBefore: boolean, supervisor: boolean) => Promise<string | null>): Promise<T> {
  try {
    return await run()
  } catch (refused) {
    if (!needsBillPasscode(refused) && !needsSupervisor(refused)) throw refused
    let last: ApiError = refused
    // Two tries at typing it; the server locks it after five wrong ones.
    for (let attempt = 0; attempt < 2; attempt++) {
      const supervisor = needsSupervisor(last)
      const code = (await askPasscode(attempt > 0, supervisor))?.trim()
      if (!code) throw last
      if (supervisor) supervisorPin = code
      else billPasscode = code
      try {
        return await run()
      } catch (again) {
        if (!needsBillPasscode(again) && !needsSupervisor(again)) throw again
        last = again
      } finally {
        billPasscode = null
        supervisorPin = null
      }
    }
    throw last
  }
}

/** Sign-in calls go without a token and save the session they return. */
export async function authenticate(path: string, body: unknown): Promise<AuthResponse> {
  const response = await send(path, 'POST', body, /(select-shop|own-shop)$/.test(path) ? getSession()?.accessToken : undefined)
  if (!response.ok) throw new ApiError(response.status, await readProblem(response))
  const session = (await response.json()) as AuthResponse
  setSession(session)
  return session
}
