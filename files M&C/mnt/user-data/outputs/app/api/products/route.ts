import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function GET() {
  const supabase = await createClient()
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError || !user) {
    return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .single()

  // This is the real enforcement point for hiding cost columns from cashiers.
  // RLS (migration 001) only filters rows, not columns — the API layer
  // decides which relation to query based on role.
  const isManager = profile?.role === 'owner' || profile?.role === 'manager'
  const { data, error } = isManager
    ? await supabase.from('products').select('*').eq('is_active', true)
    : await supabase.from('products_pos').select('*').eq('is_active', true)

  if (error) {
    return NextResponse.json({ error: 'Failed to load products' }, { status: 500 })
  }

  return NextResponse.json({ products: data })
}
