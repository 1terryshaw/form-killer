export default function Home() {
  return (
    <main style={{ maxWidth: 640, margin: '0 auto', padding: '64px 24px' }}>
      <h1 style={{ fontSize: 32, margin: '0 0 8px' }}>Form Killer</h1>
      <p style={{ fontSize: 18, color: '#b7bcc4', margin: '0 0 24px' }}>
        It does the typing. You do the clicking.
      </p>
      <p style={{ lineHeight: 1.6 }}>
        Form Killer is a Chrome extension that fills in the admin forms that
        eat your day — directory claim flows, Meta Business Manager, Google
        Cloud, Search Console — inside your own logged-in session. It always
        stops before Submit, Save, or Pay. The final click is always yours.
      </p>
      <h2 style={{ fontSize: 20, marginTop: 36 }}>Hosted tier</h2>
      <p style={{ lineHeight: 1.6 }}>
        $19/month (or $190/year) adds the hosted AI planner, saved-profile and
        playbook sync. <strong>Founding 1,000:</strong> the first 1,000 hosted
        subscribers pay $9/month (or $90/year), locked at that price for as
        long as they stay subscribed. Start from the extension: install Form
        Killer, open the panel, and choose the hosted planner — your 7-day
        free trial starts on your first hosted use, not at install, and
        converts at your locked price. Card upfront, cancel in one click.
      </p>
      <p style={{ color: '#8a8f98', fontSize: 14, marginTop: 36 }}>
        The extension is open source under AGPLv3. The hosted API lives at{' '}
        <code>/api/fill-plan</code>.
      </p>
    </main>
  );
}
