'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import { useCartStore } from '@/store/useCartStore'
import { processCheckoutAction } from '@/actions/checkout'

// ═══════════════════════════════════════════════════════════════════════════════
// Barcode Scanner — Keyboard Wedge Hook
// ═══════════════════════════════════════════════════════════════════════════════
// A barcode scanner acts as a rapid HID keyboard: it types the full barcode
// string in <50ms total, then fires Enter. Normal human typing is 100-300ms
// between keystrokes. We exploit this timing gap to distinguish scans from
// manual input without ever needing focus on an <input>.
// ═══════════════════════════════════════════════════════════════════════════════
function useBarcodeScanner(onScan: (code: string) => void) {
  const bufferRef = useRef('')
  const lastKeystrokeRef = useRef(0)
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Max ms between keystrokes to still count as "scanner speed"
  const SCAN_THRESHOLD_MS = 50
  // Max time to hold buffer before flushing (guards against stuck state)
  const BUFFER_TIMEOUT_MS = 200
  // Min barcode length (reject accidental single-char "scans")
  const MIN_BARCODE_LENGTH = 3

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ignore if user is focused on an actual input/textarea
      const tag = (e.target as HTMLElement)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return

      const now = Date.now()
      const delta = now - lastKeystrokeRef.current
      lastKeystrokeRef.current = now

      // If too much time passed since last key, this is a new sequence
      if (delta > SCAN_THRESHOLD_MS && bufferRef.current.length > 0) {
        bufferRef.current = ''
      }

      // Clear any pending flush timeout
      if (timeoutRef.current) clearTimeout(timeoutRef.current)

      if (e.key === 'Enter') {
        // Scanner fires Enter at the end — if we have a valid buffer, it's a scan
        if (bufferRef.current.length >= MIN_BARCODE_LENGTH) {
          e.preventDefault()
          e.stopPropagation()
          onScan(bufferRef.current)
        }
        bufferRef.current = ''
        return
      }

      // Only buffer printable single characters (ignore Shift, Ctrl, etc.)
      if (e.key.length === 1) {
        bufferRef.current += e.key
      }

      // Safety flush: if no Enter arrives within BUFFER_TIMEOUT_MS, clear
      timeoutRef.current = setTimeout(() => {
        bufferRef.current = ''
      }, BUFFER_TIMEOUT_MS)
    }

    window.addEventListener('keydown', handleKeyDown, true)
    return () => {
      window.removeEventListener('keydown', handleKeyDown, true)
      if (timeoutRef.current) clearTimeout(timeoutRef.current)
    }
  }, [onScan])
}

// ═══════════════════════════════════════════════════════════════════════════════
// POS Client Component
// ═══════════════════════════════════════════════════════════════════════════════
export default function PosClient({ initialProducts }: { initialProducts: any[] }) {
  const { items, addItem, removeItem, updateQuantity, clearCart, subtotal } = useCartStore()
  const [isProcessing, setIsProcessing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [scanFeedback, setScanFeedback] = useState<string | null>(null)

  // ── Barcode Scanner Integration ──────────────────────────────────────────
  const handleBarcodeScan = useCallback((scannedCode: string) => {
    const code = scannedCode.trim().toUpperCase()

    const product = initialProducts.find(
      p => p.product_code?.toUpperCase() === code
    )

    if (!product) {
      setScanFeedback(`✗ UNKNOWN: ${code}`)
      setTimeout(() => setScanFeedback(null), 2000)
      return
    }

    if (product.stock_quantity <= 0) {
      setScanFeedback(`✗ OUT OF STOCK: ${product.product_name}`)
      setTimeout(() => setScanFeedback(null), 2000)
      return
    }

    const price = product.pricing_type === 'per_kg'
      ? product.price_per_kg
      : product.price_per_unit

    addItem({
      product_id: product.product_id,
      fridge_id: product.fridge_id,
      pricing_type: product.pricing_type,
      unit_price: price,
      quantity: product.pricing_type === 'per_kg' ? 0.5 : 1,
      name: product.product_name,
      stock_quantity: product.stock_quantity,
    })

    setScanFeedback(`✓ SCANNED: ${product.product_name}`)
    setTimeout(() => setScanFeedback(null), 1500)
  }, [initialProducts, addItem])

  useBarcodeScanner(handleBarcodeScan)

  // ── Checkout Handler ─────────────────────────────────────────────────────
  const handleCheckout = async () => {
    if (items.length === 0) return
    setIsProcessing(true)
    setError(null)
    
    try {
      const payload = {
        payment_method: 'cash',
        items: items.map(i => ({
          product_id: i.product_id,
          fridge_id: i.fridge_id,
          quantity: i.quantity
        })),
        discount: 0
      }
      
      const res = await processCheckoutAction(payload)
      if (res.success) clearCart()
    } catch (err: any) {
      setError(err.message)
    } finally {
      setIsProcessing(false)
    }
  }

  return (
    <div className="flex h-screen w-full font-sans">
      {/* ── Scan Feedback Toast ─────────────────────────────────────────── */}
      {scanFeedback && (
        <div className={`fixed top-0 left-0 right-0 z-50 py-3 px-6 text-center font-mono text-lg tracking-wider uppercase ${
          scanFeedback.startsWith('✓')
            ? 'bg-system-green text-black'
            : 'bg-system-red text-black'
        }`}>
          {scanFeedback}
        </div>
      )}

      {/* ── Product Grid (Left Panel) ───────────────────────────────────── */}
      <div className="flex-1 border-r border-neutral-800 p-6 overflow-y-auto">
        <div className="flex justify-between items-center mb-8">
          <h1 className="text-3xl font-black tracking-tighter uppercase">Terminal 01</h1>
          <div className="flex items-center gap-2 text-xs font-mono text-neutral-600">
            <span className="inline-block w-2 h-2 bg-system-green rounded-full animate-pulse" />
            SCANNER ACTIVE
          </div>
        </div>
        
        <div className="grid grid-cols-3 gap-1">
          {initialProducts.map(product => {
            const isOutOfStock = product.stock_quantity <= 0
            const price = product.pricing_type === 'per_kg' ? product.price_per_kg : product.price_per_unit
            
            return (
              <button
                key={product.product_id}
                disabled={isOutOfStock}
                onClick={() => addItem({
                  product_id: product.product_id,
                  fridge_id: product.fridge_id,
                  pricing_type: product.pricing_type,
                  unit_price: price,
                  quantity: product.pricing_type === 'per_kg' ? 0.5 : 1,
                  name: product.product_name,
                  stock_quantity: product.stock_quantity
                })}
                className={`flex flex-col items-start p-5 border transition-none ${
                  isOutOfStock 
                    ? 'border-system-red/30 bg-system-red/5 opacity-50 cursor-not-allowed' 
                    : 'border-neutral-800 bg-[#050505] hover:bg-neutral-900 hover:border-neutral-600 active:bg-white active:text-black'
                }`}
              >
                <span className="font-mono text-xs mb-2 text-neutral-500 uppercase">{product.product_code}</span>
                <span className="font-bold text-lg leading-tight text-left">{product.product_name}</span>
                <div className="mt-6 flex justify-between w-full text-sm font-mono">
                  <span>${price} /{product.pricing_type === 'per_kg' ? 'kg' : 'ea'}</span>
                  <span className={isOutOfStock ? 'text-system-red' : 'text-system-green'}>
                    [{product.stock_quantity}]
                  </span>
                </div>
              </button>
            )
          })}
        </div>
      </div>

      {/* ── Cart Sidebar (Right Panel) ──────────────────────────────────── */}
      <div className="w-[450px] flex flex-col bg-[#050505] border-l border-neutral-900">
        <div className="p-6 flex-1 overflow-y-auto">
          <h2 className="text-xl font-bold tracking-tight mb-8 text-neutral-400">CURRENT ORDER</h2>
          {items.map(item => (
            <div key={item.product_id} className="flex flex-col mb-4 pb-4 border-b border-neutral-900">
              <div className="flex justify-between items-center mb-3">
                <span className="font-bold text-lg">{item.name}</span>
                <span className="font-mono text-lg">${(item.unit_price * item.quantity).toFixed(2)}</span>
              </div>
              <div className="flex justify-between items-center text-sm font-mono text-neutral-400">
                <div className="flex items-center gap-4 border border-neutral-800 p-1">
                  <button onClick={() => updateQuantity(item.product_id, Math.max(0, item.quantity - 1))} className="px-3 hover:text-white hover:bg-neutral-800">-</button>
                  <span className="text-white w-16 text-center">{item.quantity} {item.pricing_type === 'per_kg' ? 'kg' : 'ea'}</span>
                  <button onClick={() => updateQuantity(item.product_id, Math.min(item.stock_quantity, item.quantity + 1))} className="px-3 hover:text-white hover:bg-neutral-800">+</button>
                </div>
                <button onClick={() => removeItem(item.product_id)} className="text-system-red hover:underline decoration-system-red">REMOVE</button>
              </div>
            </div>
          ))}
        </div>
        <div className="p-6 border-t border-neutral-800 bg-[#000000]">
          <div className="flex justify-between items-end mb-6">
            <span className="font-bold text-neutral-500">TOTAL</span>
            <span className="font-mono text-4xl leading-none">${subtotal().toFixed(2)}</span>
          </div>
          {error && <div className="mb-4 text-system-red text-sm font-mono p-3 border border-system-red bg-system-red/10 uppercase tracking-wide">{error}</div>}
          <button
            onClick={handleCheckout}
            disabled={items.length === 0 || isProcessing}
            className={`w-full py-8 font-black text-2xl tracking-widest uppercase transition-none ${
              items.length === 0 
                ? 'bg-neutral-900 text-neutral-600 cursor-not-allowed border border-neutral-800'
                : 'bg-white text-black hover:bg-neutral-200 active:bg-neutral-400'
            }`}
          >
            {isProcessing ? 'EXECUTING...' : 'EXECUTE'}
          </button>
        </div>
      </div>
    </div>
  )
}
