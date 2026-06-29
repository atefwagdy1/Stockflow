import { z } from 'zod'

export const saleItemSchema = z.object({
  product_id: z.string().uuid(),
  fridge_id: z.string().uuid(),
  quantity: z.number().positive(),
})

export const createSaleSchema = z.object({
  payment_method: z.enum(['cash', 'card', 'mobile_wallet', 'other']),
  discount: z.number().min(0).default(0),
  items: z.array(saleItemSchema).min(1, 'Cart must contain at least one item'),
})

export const recordPurchaseSchema = z.object({
  fridge_id: z.string().uuid(),
  product_id: z.string().uuid(),
  supplier_id: z.string().uuid().optional(),
  quantity: z.number().positive(),
  unit_cost: z.number().nonnegative(),
  invoice_number: z.string().optional(),
})

export const transferStockSchema = z.object({
  from_fridge_id: z.string().uuid(),
  to_fridge_id: z.string().uuid(),
  product_id: z.string().uuid(),
  quantity: z.number().positive(),
})

export type CreateSaleInput = z.infer<typeof createSaleSchema>
export type RecordPurchaseInput = z.infer<typeof recordPurchaseSchema>
export type TransferStockInput = z.infer<typeof transferStockSchema>
