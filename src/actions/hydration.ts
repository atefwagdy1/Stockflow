'use server'
import { createClient } from '@/utils/supabase/server'

export async function getPosHydrationAction() {
  const supabase = await createClient()

  // 1. Get Tier 2 (Display) Fridges for the current shop (RLS enforced)
  const { data: fridges, error: fridgeError } = await supabase
    .from('fridges')
    .select('id')
    .eq('tier', 'display')
    .eq('is_active', true)
    
  if (fridgeError) throw new Error(fridgeError.message)
  if (!fridges || fridges.length === 0) return []

  const displayFridgeIds = fridges.map(f => f.id)

  // 2. Get active products joined with their stock in display fridges
  const { data: stockData, error: stockError } = await supabase
    .from('fridge_stock')
    .select(`
      quantity,
      fridge_id,
      products!inner (
        id,
        code,
        name,
        pricing_type,
        price_per_kg,
        price_per_unit,
        is_active
      )
    `)
    .in('fridge_id', displayFridgeIds)

  if (stockError) throw new Error(stockError.message)
  
  if (!stockData) return []

  return stockData
    .filter((row: any) => row.products?.is_active)
    .map((row: any) => ({
      product_id: row.products.id,
      product_code: row.products.code,
      product_name: row.products.name,
      pricing_type: row.products.pricing_type,
      price_per_kg: row.products.price_per_kg,
      price_per_unit: row.products.price_per_unit,
      fridge_id: row.fridge_id,
      stock_quantity: row.quantity || 0
    }))
}
