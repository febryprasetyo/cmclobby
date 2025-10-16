'use client';

import '../app/globals.css'
import { useEffect, useState } from 'react'

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const [isClient, setIsClient] = useState(false);

  useEffect(() => {
    setIsClient(true);
  }, []);

  return (
    <html lang="id">
      <body 
        className={`antialiased ${isClient ? 'client-loaded' : ''}`}
        suppressHydrationWarning={true}
      >
        {children}
      </body>
    </html>
  )
}
