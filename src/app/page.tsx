import Link from 'next/link'

export default function Home() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-background text-foreground p-24">
      <h1 className="text-4xl font-black uppercase tracking-tighter mb-12">Stockflow SaaS Engine</h1>
      
      <div className="flex gap-8">
        <Link href="/pos" className="px-8 py-4 border border-neutral-800 bg-[#050505] hover:bg-neutral-900 transition-none font-mono text-lg flex flex-col items-center gap-2">
          <span className="font-bold">TERMINAL 01</span>
          <span className="text-sm text-neutral-500">Cashier Execution</span>
        </Link>
        
        <Link href="/manager" className="px-8 py-4 border border-neutral-800 bg-[#050505] hover:bg-neutral-900 transition-none font-mono text-lg flex flex-col items-center gap-2">
          <span className="font-bold">COMMAND CENTER</span>
          <span className="text-sm text-neutral-500">Manager Dashboard</span>
        </Link>
      </div>
    </main>
  )
}
