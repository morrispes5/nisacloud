# Design system
Original brand reference (private local reference)
![Original logo](../public/brand/logo.png)
Use the original uploaded files without redrawing, recoloring, stretching or adding effects. Logo clear space approximately 25% of icon width; icon 32px sidebar, 48px login, 72px landing; use PNG for favicon derivation. Reference JPG is a design asset, not a background image. Tagline: Your academic space, organized. Product descriptor: Academic Cloud Storage Platform.

| Token | Value | Use |
|---|---|---|
| Brand indigo | #6366F1 | Accent, chart, active state |
| Brand violet | #8B5CF6 | Accent, restrained gradient |
| Slate | #0F172A | Dark surface / light text foreground |
| Light slate | #F1F5F9 | Secondary light surfaces |
| White | #FFFFFF | Main light surface |
| Action indigo | #4338CA | White-text primary buttons with adequate contrast |
| Dark background | #0B1220 | Dark canvas |
| Dark surface | #172033 | Cards |
| Dark foreground | #F1F5F9 | Main text |
| Muted light | #475569 | Secondary text |
| Muted dark | #CBD5E1 | Secondary text |
| Danger | #B91C1C | Light destructive actions |

Brand colors are approved concept tokens, not a pixel-perfect sampling of JPG. Use semantic CSS variables and test contrast in both themes; do not assume violet/white passes small text. Use Geist, base 14–16px, H1 28–32px, H2 20–24px, body 14–16px, captions 12–13px. 4px spacing grid, 8–12px radius, subtle border, restrained shadow. Buttons minimum 44px touch targets on mobile. Icons Lucide 16–20px. Motion 120–200ms opacity/translation; honor reduced motion. Theme persists locally (non-sensitive only), system default. EN/ID next-intl translation dictionaries; no mixed untranslated controls. Dates/numbers use Intl locale formatting. Avoid excessive gradients, glassmorphism, decorative charts, nested cards and hard-coded colors.
