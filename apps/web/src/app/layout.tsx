import type { Metadata } from 'next';
import Link from 'next/link';
import './globals.css';

export const metadata: Metadata = {
  title: 'Ally — Accessibility dashboard',
  description: 'WCAG accessibility scans, grouped issues, and guided fixes',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <div className="topbar">
          <div className="topbar-inner">
            <Link className="brand" href="/">
              Ally
            </Link>
            <span className="muted">WCAG 2.2 AA</span>
          </div>
        </div>
        {children}
      </body>
    </html>
  );
}
