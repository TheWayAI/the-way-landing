import { NextRequest, NextResponse } from "next/server"

// Waitlist proxy. Accepts only what the homepage form sends, checks it,
// and forwards it to the intake service. The limit below is per server
// instance; a durable limit needs the Vercel firewall or a shared store.

const MAX_BODY_BYTES = 4096
const WINDOW_MS = 10 * 60 * 1000
const MAX_PER_WINDOW = 5
const MAX_KEYS = 5000
const EMAIL = /^[^\s@<>()",;:]{1,64}@[^\s@<>()",;:]+\.[^\s@<>()",;:]{2,}$/
const recent = new Map<string, number[]>()

// Vercel sets x-vercel-forwarded-for and x-real-ip itself; a client cannot
// supply them. x-forwarded-for is the last resort, for local runs.
function clientKey(request: NextRequest): string {
  const vercel = request.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim()
  const real = request.headers.get("x-real-ip")?.trim()
  const forwarded = request.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim()
  return vercel || real || forwarded || "unknown"
}

function limited(key: string, now: number): boolean {
  const hits = (recent.get(key) ?? []).filter(t => now - t < WINDOW_MS)
  if (hits.length >= MAX_PER_WINDOW) {
    recent.set(key, hits)
    return true
  }
  hits.push(now)
  recent.set(key, hits)
  if (recent.size > MAX_KEYS) {
    for (const [k, v] of recent) if (v.every(t => now - t >= WINDOW_MS)) recent.delete(k)
    // Still full: drop the oldest keys (a Map keeps insertion order).
    for (const k of recent.keys()) {
      if (recent.size <= MAX_KEYS) break
      recent.delete(k)
    }
  }
  return false
}

function sameOrigin(request: NextRequest): boolean {
  const origin = request.headers.get("origin")
  const host = request.headers.get("host")
  if (!origin || !host) return false
  try {
    return new URL(origin).host === host
  } catch {
    return false
  }
}

function text(value: unknown, max: number): string | undefined {
  if (typeof value !== "string") return undefined
  const trimmed = value.trim()
  return trimmed ? trimmed.slice(0, max) : undefined
}

export async function POST(request: NextRequest) {
  const intakeBaseUrl = process.env.INTAKE_BASE_URL ?? process.env.INTAKE_URL
  const intakeSlug = process.env.INTAKE_SLUG
  const intakeKey = process.env.INTAKE_KEY

  if (!intakeBaseUrl || !intakeSlug || !intakeKey) {
    return NextResponse.json({ error: "The waitlist is closed right now." }, { status: 503 })
  }
  if (!sameOrigin(request)) {
    return NextResponse.json({ error: "Please use the form on this site." }, { status: 403 })
  }
  if (!(request.headers.get("content-type") ?? "").includes("application/json")) {
    return NextResponse.json({ error: "Please use the form on this site." }, { status: 415 })
  }
  if (limited(clientKey(request), Date.now())) {
    return NextResponse.json({ error: "Too many tries. Please wait a few minutes." }, { status: 429 })
  }

  const raw = await request.text().catch(() => "")
  if (raw.length > MAX_BODY_BYTES) {
    return NextResponse.json({ error: "That was too long." }, { status: 413 })
  }
  let body: Record<string, unknown> = {}
  try {
    const parsed: unknown = JSON.parse(raw)
    if (parsed && typeof parsed === "object") body = parsed as Record<string, unknown>
  } catch {
    return NextResponse.json({ error: "Please use the form on this site." }, { status: 400 })
  }

  const email = text(body.email, 254)
  if (!email || !EMAIL.test(email)) {
    return NextResponse.json({ error: "Please enter a valid email address." }, { status: 400 })
  }

  const payload = {
    email,
    firstName: text(body.firstName, 80),
    message: "Waitlist: The Way",
    source: "the-way-site",
    formName: "the-way-waitlist",
    pageUrl: text(body.pageUrl, 300),
  }

  try {
    const res = await fetch(`${intakeBaseUrl}/api/intake/${intakeSlug}`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-intake-key": intakeKey },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(8000),
    })
    if (res.ok) return NextResponse.json({ ok: true })
    const status = res.status >= 400 && res.status < 500 ? 400 : 502
    return NextResponse.json({ error: "We could not add you just now. Please try again." }, { status })
  } catch {
    return NextResponse.json({ error: "We could not add you just now. Please try again." }, { status: 502 })
  }
}
