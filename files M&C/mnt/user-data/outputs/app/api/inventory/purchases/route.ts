import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { recordPurchaseSchema } from '@/lib/validation/pos'
import { rpcErrorResponse } from '@/lib/api/errors'

export async function POST(request: Request) {
  const supabase = await createClient()
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError || !user) {
    return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
  }

  const parsed = recordPurchaseSchema.safeParse(await request.json())
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 })
  }

  // record_purchase rejects non-manager/owner callers at the DB layer too.
  const { data, error } = await supabase.rpc('record_purchase', { payload: parsed.data })
  if (error) return rpcErrorResponse(error)

  return NextResponse.json({ purchase: data?.[0] ?? null }, { status: 201 })
}
