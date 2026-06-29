'use server'
import { revalidatePath } from 'next/cache'
import { createClient } from '@/utils/supabase/server'
import { createSaleSchema } from '@/utils/validation/pos'

export async function processCheckoutAction(payload: any) {
  const supabase = await createClient()

  const parsed = createSaleSchema.safeParse(payload)
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message || 'Invalid payload')
  }

  const { data, error } = await supabase.rpc('create_sale', {
    payload: parsed.data,
  })

  if (error) {
    if (error.code === 'P0001') {
      throw new Error(error.message)
    }
    console.error('Unhandled RPC error:', error)
    throw new Error('Something went wrong processing the request.')
  }

  revalidatePath('/pos')
  return { success: true, transaction: data?.[0] ?? null }
}
