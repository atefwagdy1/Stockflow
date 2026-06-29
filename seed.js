/**
 * ============================================================================
 * STOCKFLOW SaaS — Tenant Seeding Script
 * Tenant: "Chicken & Meat" (فراخ و لحمة)
 * ============================================================================
 * 
 * Usage:
 *   node seed.js
 * 
 * Prerequisites:
 *   - NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local
 *   - Migration 001 (Core Schema) and Migration 002 (RPCs & Grants) already
 *     executed on the live Supabase instance.
 * 
 * What this script does:
 *   1. Creates the "Chicken & Meat" shop
 *   2. Creates 1 Main Fridge (Tier 1) + 5 Display Fridges (Tier 2)
 *   3. Inserts 65+ products with Arabic names, zero prices (client onboards)
 *   4. Does NOT insert stock — client performs Opening Inventory via dashboard
 * ============================================================================
 */

import { createClient } from '@supabase/supabase-js'
import { readFileSync } from 'fs'
import { resolve } from 'path'

// ---------------------------------------------------------------------------
// 1. ENV — Read from .env.local
// ---------------------------------------------------------------------------
const envPath = resolve(process.cwd(), '.env.local')
const envContent = readFileSync(envPath, 'utf-8')
const env = Object.fromEntries(
  envContent.split('\n').filter(l => l && !l.startsWith('#')).map(l => {
    const [k, ...v] = l.split('=')
    return [k.trim(), v.join('=').trim()]
  })
)

const SUPABASE_URL = env.NEXT_PUBLIC_SUPABASE_URL
const SERVICE_ROLE_KEY = env.SUPABASE_SERVICE_ROLE_KEY

if (!SUPABASE_URL || !SERVICE_ROLE_KEY) {
  console.error('❌ Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local')
  process.exit(1)
}

const supabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false }
})

// ---------------------------------------------------------------------------
// 2. OWNER — We need a Supabase Auth user to own the shop.
//    This script expects you to have already created the owner user in
//    Supabase Auth (Dashboard > Authentication > Users). Paste their UUID here.
//    If empty, we'll create a placeholder and you MUST replace it later.
// ---------------------------------------------------------------------------
const OWNER_AUTH_ID = process.env.OWNER_ID || null

// ---------------------------------------------------------------------------
// 3. FRIDGE DEFINITIONS
// ---------------------------------------------------------------------------
const FRIDGES = [
  { code: 'MAIN-01',    name: 'الثلاجة الرئيسية',   tier: 'main',    capacity_kg: 500 },
  { code: 'DISP-01',    name: 'ثلاجة العرض ١',       tier: 'display', capacity_kg: 150 },
  { code: 'DISP-02',    name: 'ثلاجة العرض ٢',       tier: 'display', capacity_kg: 150 },
  { code: 'DISP-03',    name: 'ثلاجة العرض ٣',       tier: 'display', capacity_kg: 100 },
  { code: 'DISP-04',    name: 'ثلاجة العرض ٤',       tier: 'display', capacity_kg: 100 },
  { code: 'DISP-05',    name: 'ثلاجة العرض ٥',       tier: 'display', capacity_kg: 80  },
]

// ---------------------------------------------------------------------------
// 4. PRODUCT CATALOG — Extracted from EcoNozom Legacy System
//    All prices set to 0. Client onboards via Manager Dashboard.
// ---------------------------------------------------------------------------
const PRODUCTS = [
  // ═══════════════════════════════════════════════════════════════════════════
  // دجاج — Chicken
  // ═══════════════════════════════════════════════════════════════════════════
  { code: 'CHK-001', name: 'اجنحة دجاج',             category: 'دجاج', pricing_type: 'per_kg'   },
  { code: 'CHK-002', name: 'اوراك دجاج',             category: 'دجاج', pricing_type: 'per_kg'   },
  { code: 'CHK-003', name: 'اوراك دجاج متبل',        category: 'دجاج', pricing_type: 'per_kg'   },
  { code: 'CHK-004', name: 'دبوس دجاج',              category: 'دجاج', pricing_type: 'per_kg'   },
  { code: 'CHK-005', name: 'دبوس دجاج متبل',         category: 'دجاج', pricing_type: 'per_kg'   },
  { code: 'CHK-006', name: 'دجاج كامل متبل',         category: 'دجاج', pricing_type: 'per_unit' },
  { code: 'CHK-007', name: 'صدور بالعظم',             category: 'دجاج', pricing_type: 'per_kg'   },
  { code: 'CHK-008', name: 'صدور بالعظم متبل',        category: 'دجاج', pricing_type: 'per_kg'   },
  { code: 'CHK-009', name: 'فيليه فراخ',              category: 'دجاج', pricing_type: 'per_kg'   },
  { code: 'CHK-010', name: 'فيليه دجاج متبل',        category: 'دجاج', pricing_type: 'per_kg'   },
  { code: 'CHK-011', name: 'فراخ بيضاء',              category: 'دجاج', pricing_type: 'per_unit' },
  { code: 'CHK-012', name: 'فراخ بلدي شامورت',       category: 'دجاج', pricing_type: 'per_unit' },
  { code: 'CHK-013', name: 'فراخ بيضا كامله',        category: 'دجاج', pricing_type: 'per_unit' },
  { code: 'CHK-014', name: 'فراخ عتاقي',             category: 'دجاج', pricing_type: 'per_unit' },
  { code: 'CHK-015', name: 'كبده دجاج صافي',         category: 'دجاج', pricing_type: 'per_kg'   },
  { code: 'CHK-016', name: 'كبده و كوانص',            category: 'دجاج', pricing_type: 'per_kg'   },
  { code: 'CHK-017', name: 'قوانص دجاج صافي',        category: 'دجاج', pricing_type: 'per_kg'   },
  { code: 'CHK-018', name: 'شيش دجاج',               category: 'دجاج', pricing_type: 'per_kg'   },
  { code: 'CHK-019', name: 'شيش طاووق',              category: 'دجاج', pricing_type: 'per_kg'   },
  { code: 'CHK-020', name: 'كفته دجاج',              category: 'دجاج', pricing_type: 'per_kg'   },
  { code: 'CHK-021', name: 'برجر دجاج',              category: 'دجاج', pricing_type: 'per_unit' },
  { code: 'CHK-022', name: 'بانيه فليه',              category: 'دجاج', pricing_type: 'per_kg'   },
  { code: 'CHK-023', name: 'بانيه مكعبات',            category: 'دجاج', pricing_type: 'per_kg'   },

  // ═══════════════════════════════════════════════════════════════════════════
  // لحوم — Red Meat (Beef & Lamb)
  // ═══════════════════════════════════════════════════════════════════════════
  { code: 'MET-001', name: 'ريش ضاني',               category: 'لحوم', pricing_type: 'per_kg'   },
  { code: 'MET-002', name: 'ريش كندوز',              category: 'لحوم', pricing_type: 'per_kg'   },
  { code: 'MET-003', name: 'كتف ضاني',               category: 'لحوم', pricing_type: 'per_kg'   },
  { code: 'MET-004', name: 'رقبة ضاني',              category: 'لحوم', pricing_type: 'per_kg'   },
  { code: 'MET-005', name: 'كبدة ضاني',              category: 'لحوم', pricing_type: 'per_kg'   },
  { code: 'MET-006', name: 'ليه ضاني',               category: 'لحوم', pricing_type: 'per_kg'   },
  { code: 'MET-007', name: 'كبدة وقلب وكلاوي',       category: 'لحوم', pricing_type: 'per_kg'   },
  { code: 'MET-008', name: 'كبدة كندوز صافي',        category: 'لحوم', pricing_type: 'per_kg'   },
  { code: 'MET-009', name: 'عرق روستو',              category: 'لحوم', pricing_type: 'per_kg'   },
  { code: 'MET-010', name: 'عرق فلتو',               category: 'لحوم', pricing_type: 'per_kg'   },
  { code: 'MET-011', name: 'ريب اي',                 category: 'لحوم', pricing_type: 'per_kg'   },
  { code: 'MET-012', name: 'توم هوك',                category: 'لحوم', pricing_type: 'per_kg'   },
  { code: 'MET-013', name: 'شورت ربس',               category: 'لحوم', pricing_type: 'per_kg'   },
  { code: 'MET-014', name: 'موزة',                    category: 'لحوم', pricing_type: 'per_kg'   },
  { code: 'MET-015', name: 'وش فخدة',                category: 'لحوم', pricing_type: 'per_kg'   },
  { code: 'MET-016', name: 'فخدة ضاني',              category: 'لحوم', pricing_type: 'per_kg'   },
  { code: 'MET-017', name: 'عكاوي',                   category: 'لحوم', pricing_type: 'per_kg'   },
  { code: 'MET-018', name: 'انتركوت',                 category: 'لحوم', pricing_type: 'per_kg'   },
  { code: 'MET-019', name: 'مفروم كندوز دسم',        category: 'لحوم', pricing_type: 'per_kg'   },
  { code: 'MET-020', name: 'مفروم وسط',              category: 'لحوم', pricing_type: 'per_kg'   },
  { code: 'MET-021', name: 'مفروم حواوشي',           category: 'لحوم', pricing_type: 'per_kg'   },
  { code: 'MET-022', name: 'مفروم احمر صافي',        category: 'لحوم', pricing_type: 'per_kg'   },
  { code: 'MET-023', name: 'كفتة شوي',               category: 'لحوم', pricing_type: 'per_kg'   },
  { code: 'MET-024', name: 'كفتة ضاني',              category: 'لحوم', pricing_type: 'per_kg'   },
  { code: 'MET-025', name: 'كفتة ارز',               category: 'لحوم', pricing_type: 'per_kg'   },
  { code: 'MET-026', name: 'كفتة طرب',               category: 'لحوم', pricing_type: 'per_kg'   },
  { code: 'MET-027', name: 'كفتة داود',              category: 'لحوم', pricing_type: 'per_kg'   },
  { code: 'MET-028', name: 'كباب حلة',               category: 'لحوم', pricing_type: 'per_kg'   },
  { code: 'MET-029', name: 'برجر لحمه',              category: 'لحوم', pricing_type: 'per_unit' },
  { code: 'MET-030', name: 'لحم خضار',               category: 'لحوم', pricing_type: 'per_kg'   },
  { code: 'MET-031', name: 'شاورما لحم سادة',        category: 'لحوم', pricing_type: 'per_kg'   },
  { code: 'MET-032', name: 'شاورما لحم متبل',        category: 'لحوم', pricing_type: 'per_kg'   },
  { code: 'MET-033', name: 'سن احمر',                category: 'لحوم', pricing_type: 'per_kg'   },
  { code: 'MET-034', name: 'سن دوش',                 category: 'لحوم', pricing_type: 'per_kg'   },
  { code: 'MET-035', name: 'مزاليكا',                 category: 'لحوم', pricing_type: 'per_kg'   },

  // ═══════════════════════════════════════════════════════════════════════════
  // طيور — Other Poultry
  // ═══════════════════════════════════════════════════════════════════════════
  { code: 'BRD-001', name: 'ديك رومي',               category: 'طيور', pricing_type: 'per_kg'   },
  { code: 'BRD-002', name: 'رومي كامل',              category: 'طيور', pricing_type: 'per_unit' },
  { code: 'BRD-003', name: 'فيليه رومي',             category: 'طيور', pricing_type: 'per_kg'   },
  { code: 'BRD-004', name: 'حمام',                    category: 'طيور', pricing_type: 'per_unit' },
  { code: 'BRD-005', name: 'حمام كداب',              category: 'طيور', pricing_type: 'per_unit' },
  { code: 'BRD-006', name: 'سمانة',                   category: 'طيور', pricing_type: 'per_unit' },
  { code: 'BRD-007', name: 'بط بلدي',                category: 'طيور', pricing_type: 'per_unit' },
  { code: 'BRD-008', name: 'ارانب',                   category: 'طيور', pricing_type: 'per_unit' },

  // ═══════════════════════════════════════════════════════════════════════════
  // متبلات — Marinated Specials
  // ═══════════════════════════════════════════════════════════════════════════
  { code: 'MAR-001', name: 'اسكالوب متبل',           category: 'متبلات', pricing_type: 'per_kg'   },
  { code: 'MAR-002', name: 'شيش متبل',               category: 'متبلات', pricing_type: 'per_kg'   },
  { code: 'MAR-003', name: 'فاهيتا',                  category: 'متبلات', pricing_type: 'per_kg'   },
  { code: 'MAR-004', name: 'اسكالوب سادة',           category: 'متبلات', pricing_type: 'per_kg'   },
  { code: 'MAR-005', name: 'دبوس متبل',              category: 'متبلات', pricing_type: 'per_kg'   },
  { code: 'MAR-006', name: 'اوراك متبل',             category: 'متبلات', pricing_type: 'per_kg'   },

  // ═══════════════════════════════════════════════════════════════════════════
  // أخرى — Other / Prepared / Supplies
  // ═══════════════════════════════════════════════════════════════════════════
  { code: 'OTH-001', name: 'سجق سبايسي',             category: 'أخرى', pricing_type: 'per_kg'   },
  { code: 'OTH-002', name: 'سجق شرقي',               category: 'أخرى', pricing_type: 'per_kg'   },
  { code: 'OTH-003', name: 'كولاتة احمر',            category: 'أخرى', pricing_type: 'per_kg'   },
  { code: 'OTH-004', name: 'ممبار',                   category: 'أخرى', pricing_type: 'per_kg'   },
  { code: 'OTH-005', name: 'ممبار مليان',             category: 'أخرى', pricing_type: 'per_unit' },
  { code: 'OTH-006', name: 'كوارع',                   category: 'أخرى', pricing_type: 'per_kg'   },
  { code: 'OTH-007', name: 'مخ',                      category: 'أخرى', pricing_type: 'per_kg'   },
  { code: 'OTH-008', name: 'رغيف حواوشي',            category: 'أخرى', pricing_type: 'per_unit' },
  { code: 'OTH-009', name: 'سمبوسة لحمة',            category: 'أخرى', pricing_type: 'per_unit' },
  { code: 'OTH-010', name: 'سمبوسة جبنة',            category: 'أخرى', pricing_type: 'per_unit' },
  { code: 'OTH-011', name: 'محشي كرومب',             category: 'أخرى', pricing_type: 'per_unit' },
  { code: 'OTH-012', name: 'محشي مشكل',              category: 'أخرى', pricing_type: 'per_unit' },
  { code: 'OTH-013', name: 'ورق عنب',                category: 'أخرى', pricing_type: 'per_unit' },
  { code: 'OTH-014', name: 'قشرة اللوحه',            category: 'أخرى', pricing_type: 'per_unit' },
  { code: 'OTH-015', name: 'استرتش',                  category: 'أخرى', pricing_type: 'per_unit' },
  { code: 'OTH-016', name: 'مخلل',                    category: 'أخرى', pricing_type: 'per_kg'   },
  { code: 'OTH-017', name: 'لبن زبادي',              category: 'أخرى', pricing_type: 'per_unit' },
  { code: 'OTH-018', name: 'سوبوكو',                  category: 'أخرى', pricing_type: 'per_kg'   },
  { code: 'OTH-019', name: 'بات تايلاندي',           category: 'أخرى', pricing_type: 'per_kg'   },
]

// ---------------------------------------------------------------------------
// 5. SEEDING LOGIC
// ---------------------------------------------------------------------------
async function seed() {
  console.log('╔══════════════════════════════════════════════════════╗')
  console.log('║  STOCKFLOW SaaS — Tenant Seeding: Chicken & Meat   ║')
  console.log('╚══════════════════════════════════════════════════════╝')
  console.log()

  // ── Step 1: Create the Shop ─────────────────────────────────────────────
  console.log('▸ Step 1/4: Creating shop...')

  // We need an owner_id. If none provided, we use a placeholder UUID.
  const ownerId = OWNER_AUTH_ID || '00000000-0000-0000-0000-000000000000'
  if (!OWNER_AUTH_ID) {
    console.warn('  ⚠ No OWNER_ID env var set. Using placeholder UUID.')
    console.warn('    You MUST update shops.owner_id and create a profile after')
    console.warn('    registering the real owner in Supabase Auth.')
  }

  const { data: shop, error: shopErr } = await supabase
    .from('shops')
    .insert({ name: 'M&C', owner_id: ownerId })
    .select()
    .single()

  if (shopErr) {
    console.error('  ✗ Failed to create shop:', shopErr.message)
    process.exit(1)
  }
  console.log(`  ✓ Shop created: ${shop.id}`)
  console.log(`    Name: ${shop.name}`)
  console.log()

  const shopId = shop.id

  // ── Step 2: Create Fridges ──────────────────────────────────────────────
  console.log('▸ Step 2/4: Creating fridges...')

  const fridgeRows = FRIDGES.map(f => ({ ...f, shop_id: shopId }))
  const { data: fridges, error: fridgeErr } = await supabase
    .from('fridges')
    .insert(fridgeRows)
    .select()

  if (fridgeErr) {
    console.error('  ✗ Failed to create fridges:', fridgeErr.message)
    process.exit(1)
  }

  for (const f of fridges) {
    const icon = f.tier === 'main' ? '❄' : '🧊'
    console.log(`  ${icon} ${f.code} — ${f.name} (${f.tier}, ${f.capacity_kg}kg)`)
  }
  console.log()

  // ── Step 3: Insert Products ─────────────────────────────────────────────
  console.log('▸ Step 3/4: Inserting products...')

  const productRows = PRODUCTS.map(p => ({
    shop_id: shopId,
    code: p.code,
    name: p.name,
    name_ar: p.name,  // Arabic is the primary name for this tenant
    category: p.category,
    pricing_type: p.pricing_type,
    price_per_kg:  p.pricing_type === 'per_kg'   ? 0 : null,
    price_per_unit: p.pricing_type === 'per_unit' ? 0 : null,
    cost_per_kg:   p.pricing_type === 'per_kg'   ? 0 : null,
    cost_per_unit: p.pricing_type === 'per_unit' ? 0 : null,
    is_active: true,
  }))

  // Supabase has a row-level insert limit; batch in chunks of 50
  const BATCH_SIZE = 50
  let insertedCount = 0

  for (let i = 0; i < productRows.length; i += BATCH_SIZE) {
    const batch = productRows.slice(i, i + BATCH_SIZE)
    const { data: inserted, error: prodErr } = await supabase
      .from('products')
      .insert(batch)
      .select('id, code, name')

    if (prodErr) {
      console.error(`  ✗ Failed at batch ${Math.floor(i / BATCH_SIZE) + 1}:`, prodErr.message)
      process.exit(1)
    }
    insertedCount += inserted.length
  }

  console.log(`  ✓ ${insertedCount} products inserted (all prices = 0)`)
  console.log()

  // ── Step 4: Summary ─────────────────────────────────────────────────────
  console.log('▸ Step 4/4: Final Summary')
  console.log('  ┌─────────────────────────────────────────────────┐')
  console.log(`  │ Shop ID:       ${shopId}   │`)
  console.log(`  │ Fridges:       ${fridges.length} (1 Main + ${fridges.length - 1} Display)          │`)
  console.log(`  │ Products:      ${insertedCount}                                │`)
  console.log(`  │ Stock:         0 (client onboards via dashboard) │`)
  console.log(`  │ Prices:        0 (client sets during onboarding) │`)
  console.log('  └─────────────────────────────────────────────────┘')
  console.log()
  console.log('═══════════════════════════════════════════════════════')
  console.log('  ✓ SEEDING COMPLETE. Database is ready for onboarding.')
  console.log('═══════════════════════════════════════════════════════')
  console.log()
  console.log('⚡ Next Steps:')
  console.log('   1. Register the owner user in Supabase Auth')
  console.log('   2. Create their profile in public.profiles')
  console.log('   3. Update shops.owner_id with their auth UUID')
  console.log('   4. Use the Manager Dashboard to set prices & stock')
}

// ---------------------------------------------------------------------------
// 6. RUN
// ---------------------------------------------------------------------------
seed().catch(err => {
  console.error('💀 Fatal seeding error:', err)
  process.exit(1)
})
