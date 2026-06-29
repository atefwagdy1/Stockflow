import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createSaleSchema } from '@/lib/validation/pos'
import { rpcErrorResponse } from '@/lib/api/errors'

export async function POST(request: Request) {
  const supabase = await createClient()

  // Always re-validate the user server-side via getUser() (not getSession()) —
  // getSession() doesn't verify the cookie against the auth server.
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError || !user) {
    return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
  }

  const parsed = createSaleSchema.safeParse(await request.json())
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 })
  }

  const { data, error } = await supabase.rpc('create_sale', {
    payload: parsed.data,
  })

  if (error) return rpcErrorResponse(error)

  // create_sale returns a single-row table; the JS client surfaces table
  // functions as an array.
  return NextResponse.json({ transaction: data?.[0] ?? null }, { status: 201 })
}
