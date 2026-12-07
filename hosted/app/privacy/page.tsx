export const metadata = {
  title: 'Form Killer — privacy policy',
};

export default function Privacy() {
  return (
    <main style={{ maxWidth: 640, margin: '0 auto', padding: '64px 24px', lineHeight: 1.6 }}>
      <h1 style={{ fontSize: 28, margin: '0 0 16px' }}>Form Killer — privacy policy</h1>
      <p><em>Effective December 6, 2026.</em></p>
      <h2 style={{ fontSize: 20, marginTop: 32 }}>The short version</h2>
      <p>
        Form Killer runs in your own browser, in your own logged-in sessions.
        In its default local mode it collects nothing, phones home nowhere,
        and stores your details only in your browser. It never reads cookies,
        never captures passwords (password fields are never filled), and never
        submits, saves, or pays anything on your behalf — the final click on
        every form is always yours.
      </p>
      <h2 style={{ fontSize: 20, marginTop: 32 }}>What stays in your browser</h2>
      <p>
        Your saved profile (the details you type once so forms can be filled),
        your planner settings, and playbook progress are stored in Chrome's
        local extension storage on your machine. Uninstalling the extension
        removes them. We have no access to them.
      </p>
      <h2 style={{ fontSize: 20, marginTop: 32 }}>The hosted planner (optional)</h2>
      <p>
        If you choose the hosted planner, the extension sends — only when you
        ask it to plan a fill, and only for that request — the form's field
        metadata (names, labels, and types, never values you haven't approved
        sending) and your stated goal in plain words. The service returns a
        proposed fill plan for your approval in the panel. Hosted subscribers
        have an account (email, subscription state) and usage counts so the
        plan can be metered and billed; billing is handled by Stripe.
      </p>
      <h2 style={{ fontSize: 20, marginTop: 32 }}>Bring your own key (optional)</h2>
      <p>
        If you supply your own AI provider key, it is stored only in your
        browser and sent only with your own planner requests. It is never
        stored on our servers.
      </p>
      <h2 style={{ fontSize: 20, marginTop: 32 }}>What we never do</h2>
      <p>
        No analytics in v1. No advertising. No sale of data. No reading of
        page content beyond the form fields you ask the extension to work on.
        No automated submission of any form, ever — that is the product's
        founding rule, enforced in its code, and the code is open source
        under AGPLv3.
      </p>
      <h2 style={{ fontSize: 20, marginTop: 32 }}>Contact</h2>
      <p>Questions: 1terryshaw@gmail.com.</p>
    </main>
  );
}
