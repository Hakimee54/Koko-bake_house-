# Koko Bakehouse

Koko Bakehouse is a lightweight, responsive landing page for a fictional neighbourhood bakery. The page is designed to turn weekend interest into simple WhatsApp orders while presenting the bakery’s core menu in a warm, premium visual system.

## Page sections

- Header and responsive popover/inline navigation with live Order Box badge
- Hero introduction with the required “Weekend delivery now open” announcement
- Products and pricing menu with interactive quantity controls and live total bar
- Our Story section
- Weekend Delivery order CTA and step guide
- Interactive Order Box modal (`<dialog>`) for reviewing items, adding a delivery note, and sending an itemized WhatsApp order
- Footer navigation and WhatsApp ordering link

## Key functionality

- Every ordering CTA uses one centralized WhatsApp number (`WHATSAPP_NUMBER`) and composes either the default `ORDER_MESSAGE` or an itemized order summary when items are selected.
- WhatsApp links open the click-to-chat destination in a new tab.
- Responsive navigation uses a single semantic `<nav>` list that switches cleanly between inline links and a native `[popover="auto"]` menu.
- Interactive product cards and the native `<dialog>` Order Box let customers customize quantities and include an optional delivery note.
- Scroll reveals use `IntersectionObserver` and respect `prefers-reduced-motion`.
- Product images use lazy loading below the hero and have a local inline SVG fallback when an external image request fails.
- The browser tab uses the brand’s local SVG favicon at `assets/favicon.svg`.

## Technologies

The project uses semantic HTML5, CSS3 custom properties, responsive CSS media queries, inline SVG icons, and vanilla JavaScript. It has no framework, backend, package manager, build step, or runtime dependency.

## Project structure

```text
koko-bakehouse/
├── index.html          # Page structure and content
├── css/style.css       # Brand tokens, layouts, responsive rules, states
├── js/script.js        # WhatsApp links, menu, image fallbacks, reveals, year
├── assets/favicon.svg  # Koko Bakehouse browser icon
└── README.md           # Project documentation
```


