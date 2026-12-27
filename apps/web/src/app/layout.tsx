import type { Metadata } from 'next';
import { Footer } from '@/components/Footer';
import { Navbar } from '@/components/Navbar';
import { Providers } from '@/components/Providers';
import { fetchPublishedFooterSafe } from '@/lib/api-client';
import './globals.css';

export const metadata: Metadata = {
  title: 'PlayGrid — Instant Browser Games',
  description:
    'Explore free online 2D and 3D browser games, relax your mind, play with friends, and enjoy instant fun anytime.',
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const initialFooter = await fetchPublishedFooterSafe();

  return (
    <html lang="en">
      <body className="min-h-screen flex flex-col bg-[#08090B] text-[#F5F2EF] selection:bg-[#6E3218] selection:text-[#F5F2EF]">
        <Providers>
          <Navbar />
          <main className="flex-1">{children}</main>
          <Footer initialConfig={initialFooter} />
        </Providers>
      </body>
    </html>
  );
}
