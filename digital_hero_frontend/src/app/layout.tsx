import type { Metadata } from 'next';
import { AppShell } from '@/components/layout/AppShell';
import { AuthProvider } from '@/contexts/AuthContext';
import { CartProvider } from '@/contexts/CartContext';
import './globals.css';

export const metadata: Metadata = {
  title: 'Digital Heroes — Web-to-Print Manufacturing Platform',
  description:
    'Six print divisions under one platform: custom labels, race bibs, MTB plates, stamps, trophies, and laser-cut signage.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-stonebase text-obsidian font-sans antialiased selection:bg-forest selection:text-white">
        <AuthProvider>
          <CartProvider>
            <AppShell>{children}</AppShell>
          </CartProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
