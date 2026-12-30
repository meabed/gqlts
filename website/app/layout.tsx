import type { Metadata } from 'next';
import { Instrument_Sans, JetBrains_Mono } from 'next/font/google';
import Link from 'next/link';
import { Layout, Navbar, ThemeSwitch } from 'nextra-theme-docs';
import { Head } from 'nextra/components';
import { getPageMap } from 'nextra/page-map';

import 'nextra-theme-docs/style.css';
import './globals.css';

const sans = Instrument_Sans({ subsets: ['latin'], variable: '--font-sans' });
const mono = JetBrains_Mono({ subsets: ['latin'], variable: '--font-code' });

const description =
  'Generate a typed GraphQL client from your schema. Write selections as TypeScript objects and get the exact response type.';

export const metadata: Metadata = {
  metadataBase: new URL('https://gqlts.vercel.app'),
  title: { default: 'Gqlts', template: '%s | Gqlts' },
  description,
  openGraph: { siteName: 'Gqlts', type: 'website', images: '/banner.jpg' },
  twitter: { card: 'summary_large_image' },
};

const navbar = (
  <Navbar
    logo={
      <span className='logo'>
        <svg viewBox='0 0 24 24' width='22' height='22' aria-hidden='true'>
          <path d='M12 3.5 21 20H3Z' fill='none' stroke='currentColor' strokeWidth='2.4' strokeLinejoin='round' />
        </svg>
        Gqlts
      </span>
    }
    projectLink='https://github.com/meabed/gqlts'
  >
    <span className='nav-links'>
      <Link href='/quick-start'>Docs</Link>
      <Link href='/playground'>Playground</Link>
      <Link href='/examples'>Examples</Link>
      <Link href='/features'>Features</Link>
    </span>
    <ThemeSwitch lite className='nav-theme' />
  </Navbar>
);

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang='en' dir='ltr' suppressHydrationWarning className={`${sans.variable} ${mono.variable}`}>
      <Head
        color={{ hue: 311, saturation: 56, lightness: { light: 40, dark: 76 } }}
        backgroundColor={{ light: '#fdfcfe', dark: '#120e18' }}
      >
        <link rel='describedby' type='text/markdown' href='/llms.txt' />
      </Head>
      <body>
        <Layout
          navbar={navbar}
          pageMap={await getPageMap()}
          docsRepositoryBase='https://github.com/meabed/gqlts/tree/master/website'
          sidebar={{ defaultMenuCollapseLevel: 2 }}
        >
          {children}
        </Layout>
      </body>
    </html>
  );
}
