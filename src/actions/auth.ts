'use server'

import { redirect } from 'next/navigation'
import { createClient } from '@/utils/supabase/server'

// ═══════════════════════════════════════════════════════════════════════════════
// SIGNUP — Owner Onboarding (Admin-only, creates Shop + Profile atomically)
// ═══════════════════════════════════════════════════════════════════════════════
export async function signupAction(formData: FormData) {
  const supabase = await createClient()

  const email = formData.get('email') as string
  const password = formData.get('password') as string
  const fullName = formData.get('full_name') as string

  if (!email || !password || !fullName) {
    return { error: 'All fields are required.' }
  }

  if (password.length < 8) {
    return { error: 'Password must be at least 8 characters.' }
  }

  // 1. Create Auth user
  const { data: authData, error: authError } = await supabase.auth.signUp({
    email,
    password,
  })

  if (authError) {
    return { error: authError.message }
  }

  const userId = authData.user?.id
  if (!userId) {
    return { error: 'User creation failed — no user ID returned.' }
  }

  // 2. Create the M&C Shop with this user as owner
  const { data: shop, error: shopError } = await supabase
    .from('shops')
    .insert({ name: 'M&C', owner_id: userId })
    .select()
    .single()

  if (shopError) {
    return { error: `Shop creation failed: ${shopError.message}` }
  }

  // 3. Create the profile linked to the shop as 'owner'
  const { error: profileError } = await supabase
    .from('profiles')
    .insert({
      id: userId,
      shop_id: shop.id,
      full_name: fullName,
      role: 'owner',
    })

  if (profileError) {
    return { error: `Profile creation failed: ${profileError.message}` }
  }

  redirect('/manager')
}

// ═══════════════════════════════════════════════════════════════════════════════
// LOGIN — Role-Based Routing
// ═══════════════════════════════════════════════════════════════════════════════
export async function loginAction(formData: FormData) {
  const supabase = await createClient()

  const email = formData.get('email') as string
  const password = formData.get('password') as string

  if (!email || !password) {
    return { error: 'Email and password are required.' }
  }

  const { error: signInError } = await supabase.auth.signInWithPassword({
    email,
    password,
  })

  if (signInError) {
    return { error: signInError.message }
  }

  // Fetch profile to determine role-based routing
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    return { error: 'Authentication succeeded but user retrieval failed.' }
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .single()

  // Route based on role
  const destination = profile?.role === 'cashier' ? '/pos' : '/manager'
  redirect(destination)
}

// ═══════════════════════════════════════════════════════════════════════════════
// LOGOUT
// ═══════════════════════════════════════════════════════════════════════════════
export async function logoutAction() {
  const supabase = await createClient()
  await supabase.auth.signOut()
  redirect('/login')
}
