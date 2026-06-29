import { getPosHydrationAction } from '@/actions/hydration'
import PosClient from './PosClient'

export default async function PosPage() {
  const products = await getPosHydrationAction()

  return (
    <main className="min-h-screen bg-background text-foreground overflow-hidden">
      <PosClient initialProducts={products} />
    </main>
  )
}
