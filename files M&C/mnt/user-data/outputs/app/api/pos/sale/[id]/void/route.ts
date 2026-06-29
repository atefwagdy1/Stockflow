import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { rpcErrorResponse } from '@/lib/api/errors'

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const supabase = await createClient()
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError || !user) {
    return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
  }

  const { id } = await params
  const { reason } = await request.json().catch(() => ({ reason: null }))

  // No role check here — void_transaction itself rejects non-manager callers,
  // so this stays correct even if a future caller forgets the check.
  const { error } = await supabase.rpc('void_transaction', {
    p_transaction_id: id,
    p_reason: reason ?? null,
  })

  if (error) return rpcErrorResponse(error)
  return NextResponse.json({ voided: true })
}
