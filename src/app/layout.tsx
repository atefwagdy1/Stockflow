import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'Stockflow POS',
  description: 'High-performance Brutalist POS Execution System',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <body className="antialiased selection:bg-white selection:text-black">{children}</body>
    </html>
  )
}
