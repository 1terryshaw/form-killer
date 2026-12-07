import type { ReactNode } from 'react';

export const metadata = {
  title: 'Form Killer — hosted planner',
  description:
    'Form Killer fills forms and never submits. The hosted tier adds the AI planner, saved profiles and playbook sync.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body
        style={{
          fontFamily: 'system-ui, -apple-system, Segoe UI, Roboto, sans-serif',
          margin: 0,
          background: '#0f1115',
          color: '#e8eaed',
        }}
      >
        {children}
      </body>
    </html>
  );
}
