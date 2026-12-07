# Try Form Killer yourself (2 minutes)

You need the extension folder: unzip `form-killer-extension.zip` anywhere
(e.g. your Desktop). The unzipped folder is the extension.

## Load it in Chrome

1. Open `chrome://extensions`
2. Turn on **Developer mode** (top-right toggle)
3. Click **Load unpacked** and select the unzipped extension folder
4. Form Killer appears in your extensions; pin it if you like
   (Already loaded it before? Hit the reload icon on its card instead.)

## Terry's test: the K59 booking form

1. Go to https://www.k59surfhotel.com/book
2. Click the Form Killer icon → the side panel opens on one list:
   "What do you want to do?"
3. (First time only) **Your details** (bottom of the panel) → type your
   details once on the setup page, Save, then **Back to your form**. Or type
   them straight into the Your details form. (Chrome does not offer its own
   autofill on the setup page — a Chrome rule for extension pages.)
4. Pick **Fill out this stupid form** — the first item in the list. The scan
   runs right away: your saved details are already in the boxes, the dates
   show pickers (arrival today, departure in a week — change them if you
   like), and Room Type / Country show the page's own choices.
5. Press **Fill these fields** → the panel says exactly what it filled:
   "✓ Filled N fields on this page — the final click is yours."
6. Check the form: your details are in, and the **Human steps** list shows
   "Request Availability" / "Book Now" — those clicks stay yours. Form
   Killer will not press them, ever.

What to expect on this form (verified Dec 6): the fields are found — names,
email, phone, guests, room type (a real chooser now), country, notes. The
arrival/departure boxes open the site's own calendar: the panel offers
dates with sensible defaults, and if the site's calendar won't take the
typed date, that date joins the Human steps list — pick it on the page
like a person would; everything else fills cleanly.

## The rules it lives by

- It never submits, saves, or pays. The last click is always yours.
- Password fields are never read or filled.
- In "On this computer" mode (the default), nothing leaves your browser.
