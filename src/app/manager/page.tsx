import Link from 'next/link'

export default function ManagerDashboard() {
  return (
    <div className="min-h-screen bg-background text-foreground p-8">
      <div className="flex justify-between items-center mb-8">
        <h1 className="text-3xl font-black uppercase tracking-tighter">Command Center</h1>
        <Link href="/pos" className="px-4 py-2 bg-neutral-900 border border-neutral-700 hover:bg-neutral-800 text-sm font-mono">
          [SWITCH TO POS]
        </Link>
      </div>
      
      <div className="grid grid-cols-2 gap-8">
        <div className="border border-neutral-800 bg-[#050505] p-6">
          <h2 className="text-xl font-bold mb-6 text-neutral-400">RESTOCK MODULE</h2>
          <div className="space-y-4">
            <div className="p-4 border border-neutral-800 bg-[#000000]">
              <div className="flex justify-between font-mono mb-4 text-sm">
                <span className="text-neutral-500">SOURCE: TIER 1</span>
                <span className="text-system-green">[CONNECTED]</span>
              </div>
              <p className="text-sm text-neutral-400 mb-6">Select products to transfer to Display Fridges.</p>
              <button disabled className="w-full py-4 font-black uppercase bg-neutral-900 text-neutral-600 border border-neutral-800 cursor-not-allowed">
                TRANSFER PENDING
              </button>
            </div>
          </div>
        </div>
        
        <div className="border border-neutral-800 bg-[#050505] p-6">
          <h2 className="text-xl font-bold mb-6 text-neutral-400">COST CONTROL</h2>
          <div className="space-y-6 font-mono text-sm">
            <div className="flex justify-between items-end border-b border-neutral-800 pb-2">
              <span className="text-neutral-500">TODAY'S PURCHASES</span>
              <span className="text-xl text-system-red">$0.00</span>
            </div>
            <div className="flex justify-between items-end border-b border-neutral-800 pb-2">
              <span className="text-neutral-500">TODAY'S SALES</span>
              <span className="text-xl text-system-green">$0.00</span>
            </div>
            <div className="flex justify-between items-end pt-4">
              <span className="font-bold">NET CASH</span>
              <span className="text-2xl font-black">$0.00</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
