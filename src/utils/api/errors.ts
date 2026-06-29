import { NextResponse } from 'next/server'
import type { PostgrestError } from '@supabase/supabase-js'

/**
 * Business-rule violations raised via `raise exception` in our plpgsql RPCs
 * surface here as Postgres error code P0001 (raise_exception) — that message
 * was written for end users (e.g. "Insufficient stock for ...") and is safe
 * to forward. Anything else is an unexpected DB error and should not leak
 * internal detail to the client.
 */
export function rpcErrorResponse(error: PostgrestError) {
  if (error.code === 'P0001') {
    return NextResponse.json({ error: error.message }, { status: 422 })
  }
  console.error('Unhandled RPC error:', error)
  return NextResponse.json(
    { error: 'Something went wrong processing the request.' },
    { status: 500 }
  )
}
