/*
 * Koko Bakehouse page behaviour: WhatsApp order builder, responsive popover
 * navigation, accessible modal dialog, image fallbacks, scroll reveals & year.
 */

// Centralized WhatsApp configuration — edit these two constants to change the destination.
const WHATSAPP_NUMBER = "2348000000000";
const ORDER_MESSAGE =
  "Hello Koko Bakehouse! I'd like to place an order for weekend delivery. Please share the available options.";

const currencyFormatter = new Intl.NumberFormat("en-NG");

/** Formats a numeric Naira amount for display and WhatsApp order summaries. */
function formatNaira(amount) {
  return `₦${currencyFormatter.format(amount)}`;
}

/** Builds a click-to-chat WhatsApp URL with a URL-encoded pre-filled message. */
function createWhatsAppOrderUrl(phoneNumber, message) {
  return `https://wa.me/${phoneNumber}?text=${encodeURIComponent(message)}`;
}

/**
 * Reads menu items from `.product-card` data attributes so index.html remains
 * the single source of truth for product names and prices.
 */
function readCatalogFromDom() {
  const products = [];
  document.querySelectorAll(".product-card[data-product-id]").forEach((card) => {
    const id = card.dataset.productId;
    const name = card.dataset.productName;
    const price = Number(card.dataset.productPrice);
    if (!id || !name || !Number.isFinite(price)) return;
    products.push({ id, name, price, card });
  });
  return products;
}

/**
 * Initializes the interactive order state shared across product cards, the
 * floating summary bar, the header bag trigger, and the modal Order Box dialog.
 */
function initializeOrderExperience() {
  const products = readCatalogFromDom();
  const quantities = new Map(products.map((item) => [item.id, 0]));

  const bagTrigger = document.querySelector(".bag-trigger");
  const bagCountEl = document.querySelector("[data-bag-count]");
  const orderBar = document.querySelector("[data-order-bar]");
  const orderSummaryCount = document.querySelector("[data-order-summary-count]");
  const orderSummaryTotal = document.querySelector("[data-order-summary-total]");
  const dialog = document.getElementById("order-dialog");
  const dialogItemsList = document.querySelector("[data-dialog-items]");
  const dialogTotalEl = document.querySelector("[data-dialog-total]");
  const orderNoteInput = document.getElementById("order-note");
  const clearOrderButton = document.querySelector("[data-clear-order]");
  const statusAnnouncer = document.getElementById("status-announcer");
  const whatsappLinks = document.querySelectorAll(
    "[data-whatsapp-link], [data-whatsapp-order-link]"
  );

  // Debounce screen-reader announcements so rapid +/- taps merge into one update.
  let announceTimer;
  function announce(message) {
    if (!statusAnnouncer) return;
    window.clearTimeout(announceTimer);
    announceTimer = window.setTimeout(() => {
      statusAnnouncer.textContent = message;
    }, 120);
  }

  function getTotals() {
    let totalCount = 0;
    let totalAmount = 0;
    for (const item of products) {
      const qty = quantities.get(item.id) || 0;
      totalCount += qty;
      totalAmount += qty * item.price;
    }
    return { totalCount, totalAmount };
  }

  /**
   * Composes an itemized WhatsApp order when items are selected; falls back
   * to the default ORDER_MESSAGE when the box is empty.
   */
  function buildOrderMessage() {
    const selectedLines = [];
    let totalAmount = 0;

    for (const item of products) {
      const qty = quantities.get(item.id) || 0;
      if (qty <= 0) continue;
      const subtotal = qty * item.price;
      totalAmount += subtotal;
      selectedLines.push(`• ${qty}× ${item.name} (${formatNaira(subtotal)})`);
    }

    if (selectedLines.length === 0) {
      return ORDER_MESSAGE;
    }

    const note = orderNoteInput ? orderNoteInput.value.trim() : "";
    const parts = [
      "Hello Koko Bakehouse! I'd like to place a weekend delivery order:",
      "",
      ...selectedLines,
      "",
      `Estimated Total: ${formatNaira(totalAmount)}`,
    ];

    if (note) {
      parts.push(`Delivery note: ${note}`);
    }

    return parts.join("\n");
  }

  function syncWhatsAppDestinations() {
    const url = createWhatsAppOrderUrl(WHATSAPP_NUMBER, buildOrderMessage());
    whatsappLinks.forEach((link) => {
      link.href = url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
    });
  }

  const dialogRows = new Map();

  /**
   * Builds dialog rows once and stores element references so quantity updates
   * mutate text in place instead of rebuilding DOM nodes and dropping focus.
   */
  function buildDialogRowsOnce() {
    if (!dialogItemsList) return;
    dialogItemsList.textContent = "";

    for (const item of products) {
      const li = document.createElement("li");
      li.className = "order-item-row";

      const info = document.createElement("div");
      info.className = "order-item-info";
      const title = document.createElement("strong");
      title.textContent = item.name;
      const unitPrice = document.createElement("span");
      unitPrice.textContent = `${formatNaira(item.price)} each`;
      info.append(title, unitPrice);

      const controls = document.createElement("div");
      controls.className = "order-item-controls";

      const decBtn = document.createElement("button");
      decBtn.type = "button";
      decBtn.className = "qty-btn";
      decBtn.textContent = "−";
      decBtn.setAttribute("aria-label", `Decrease ${item.name} quantity`);
      decBtn.addEventListener("click", () => updateQuantity(item.id, -1));

      const qtySpan = document.createElement("span");
      qtySpan.className = "qty-value";
      qtySpan.textContent = "0";

      const incBtn = document.createElement("button");
      incBtn.type = "button";
      incBtn.className = "qty-btn";
      incBtn.textContent = "+";
      incBtn.setAttribute("aria-label", `Increase ${item.name} quantity`);
      incBtn.addEventListener("click", () => updateQuantity(item.id, 1));

      const subtotalEl = document.createElement("span");
      subtotalEl.className = "order-item-subtotal";
      subtotalEl.textContent = formatNaira(0);

      controls.append(decBtn, qtySpan, incBtn, subtotalEl);
      li.append(info, controls);
      dialogItemsList.appendChild(li);

      dialogRows.set(item.id, { qtySpan, subtotalEl, decBtn });
    }
  }

  function renderOrderState() {
    const { totalCount, totalAmount } = getTotals();

    for (const item of products) {
      const qty = quantities.get(item.id) || 0;
      item.card.classList.toggle("is-selected", qty > 0);

      const addButton = item.card.querySelector('[data-action="add"]');
      const stepper = item.card.querySelector(".qty-stepper");
      const qtyValue = item.card.querySelector("[data-qty-value]");

      if (addButton && stepper && qtyValue) {
        addButton.hidden = qty > 0;
        stepper.hidden = qty === 0;
        qtyValue.textContent = String(qty);
      }

      const dialogRow = dialogRows.get(item.id);
      if (dialogRow) {
        dialogRow.qtySpan.textContent = String(qty);
        dialogRow.subtotalEl.textContent = formatNaira(qty * item.price);
        // Use aria-disabled (not disabled) so keyboard users can still reach the button
        // and hear its state; updateQuantity() guards against decrementing below 0.
        dialogRow.decBtn.setAttribute("aria-disabled", String(qty === 0));
      }
    }

    if (bagTrigger && bagCountEl) {
      bagCountEl.textContent = String(totalCount);
      bagTrigger.classList.toggle("has-items", totalCount > 0);
      bagTrigger.setAttribute(
        "aria-label",
        `Order bag, ${totalCount} ${totalCount === 1 ? "item" : "items"}`
      );
    }

    if (orderBar && orderSummaryCount && orderSummaryTotal) {
      orderBar.hidden = totalCount === 0;
      orderSummaryCount.textContent = `${totalCount} ${totalCount === 1 ? "item" : "items"}`;
      orderSummaryTotal.textContent = formatNaira(totalAmount);
    }

    if (dialogTotalEl) {
      dialogTotalEl.textContent = formatNaira(totalAmount);
    }

    if (clearOrderButton) {
      clearOrderButton.hidden = totalCount === 0;
    }

    syncWhatsAppDestinations();
  }

  function updateQuantity(productId, delta) {
    const product = products.find((p) => p.id === productId);
    if (!product) return;

    const current = quantities.get(productId) || 0;
    const next = Math.max(0, Math.min(99, current + delta));
    if (next === current) return;

    // If the user clears the last item from a card stepper, move focus cleanly to Add button
    const cardStepper = product.card.querySelector(".qty-stepper");
    const cardAddButton = product.card.querySelector('[data-action="add"]');
    const wasCardDecreaseFocused =
      delta < 0 &&
      next === 0 &&
      cardStepper &&
      cardStepper.contains(document.activeElement);

    quantities.set(productId, next);
    renderOrderState();

    if (wasCardDecreaseFocused && cardAddButton) {
      cardAddButton.focus();
    }

    const { totalCount, totalAmount } = getTotals();
    if (totalCount === 0) {
      announce(`Removed ${product.name}. Your order box is empty.`);
    } else {
      announce(
        `${product.name} quantity ${next}. ${totalCount} ${
          totalCount === 1 ? "item" : "items"
        } in order box, total ${formatNaira(totalAmount)}.`
      );
    }
  }

  products.forEach((item) => {
    const addBtn = item.card.querySelector('[data-action="add"]');
    const incBtn = item.card.querySelector('[data-action="increase"]');
    const decBtn = item.card.querySelector('[data-action="decrease"]');

    if (addBtn) addBtn.addEventListener("click", () => updateQuantity(item.id, 1));
    if (incBtn) incBtn.addEventListener("click", () => updateQuantity(item.id, 1));
    if (decBtn) decBtn.addEventListener("click", () => updateQuantity(item.id, -1));
  });

  if (orderNoteInput) {
    orderNoteInput.addEventListener("input", syncWhatsAppDestinations);
  }

  if (clearOrderButton) {
    clearOrderButton.addEventListener("click", () => {
      products.forEach((item) => quantities.set(item.id, 0));
      if (orderNoteInput) orderNoteInput.value = "";
      renderOrderState();
      announce("Cleared all items from your order box.");
    });
  }

  buildDialogRowsOnce();
  renderOrderState();

  return dialog;
}

/*
 * Native <dialog> progressive enhancement: invoker commands fallback,
 * closedby="any" light-dismiss fallback, and top-layer exit animation probe.
 */
let supportsDisplayTransition;

/**
 * Probes whether transitioning `display: block -> none` actually defers hiding;
 * CSS.supports('transition-behavior', 'allow-discrete') alone returns true in
 * Firefox even when discrete display transitions are not yet supported.
 */
function canTransitionDisplay() {
  if (supportsDisplayTransition !== undefined) return supportsDisplayTransition;
  if (
    !window.CSS?.supports?.("transition-behavior", "allow-discrete") ||
    !document.body
  ) {
    return false;
  }
  const probe = document.createElement("div");
  // Intentional shorthand: older browsers drop allow-discrete cleanly.
  probe.style.cssText =
    "transition: display 1s allow-discrete !important; display: block;";
  document.body.appendChild(probe);
  getComputedStyle(probe).display;
  probe.style.display = "none";
  supportsDisplayTransition = getComputedStyle(probe).display === "block";
  probe.remove();
  return supportsDisplayTransition;
}

/** True only when both `overlay` and discrete `display` transitions work natively. */
function supportsTopLayerExit() {
  return window.CSS?.supports?.("overlay", "auto") && canTransitionDisplay();
}

/** Wires accessible open/close, Escape, and light-dismiss fallbacks on the Order dialog. */
function initializeOrderDialog(dialog) {
  if (!dialog) return;

  async function closeOrderDialog() {
    if (!dialog.open) return;

    // Without native top-layer exit support, animate via [data-closing] before .close()
    if (!supportsTopLayerExit()) {
      dialog.setAttribute("data-closing", "");
      const animations = dialog.getAnimations({ subtree: true });
      if (animations.length > 0) {
        await Promise.race([
          Promise.allSettled(animations.map((anim) => anim.finished)),
          new Promise((resolve) => window.setTimeout(resolve, 1000)),
        ]);
      }
      // Abort close if the user reopened the dialog mid-animation.
      if (!dialog.hasAttribute("data-closing")) return;
      dialog.removeAttribute("data-closing");
    }

    dialog.close();
  }

  // Fallback for browsers without Invoker Commands (command / commandfor)
  if (!("commandForElement" in HTMLButtonElement.prototype)) {
    document.querySelectorAll("[data-open-order-dialog]").forEach((button) => {
      button.addEventListener("click", () => {
        if (!dialog.open) dialog.showModal();
      });
    });

    document.querySelectorAll("[data-close-order-dialog]").forEach((button) => {
      button.addEventListener("click", () => closeOrderDialog());
    });
  } else {
    document.querySelectorAll("[data-close-order-dialog]").forEach((button) => {
      button.addEventListener("click", (event) => {
        if (!supportsTopLayerExit()) {
          event.preventDefault();
          closeOrderDialog();
        }
      });
    });
  }

  // Route Escape / cancel requests through exit animation when needed
  dialog.addEventListener("cancel", (event) => {
    if (!supportsTopLayerExit()) {
      event.preventDefault();
      closeOrderDialog();
    }
  });

  // Reset returnValue on close so stale values never leak
  dialog.addEventListener("close", () => {
    dialog.returnValue = "";
  });

  // Light-dismiss fallback when <dialog closedby="any"> is unsupported (e.g. Safari).
  // Checks coordinates rather than event.target because the dialog box itself
  // receives clicks on its padding/gaps, and requires both press and release outside
  // so text-selection drags ending on the backdrop do not dismiss the dialog.
  if (!("closedBy" in HTMLDialogElement.prototype)) {
    const isOutside = (event) => {
      const rect = dialog.getBoundingClientRect();
      return (
        event.clientX < rect.left ||
        event.clientX > rect.right ||
        event.clientY < rect.top ||
        event.clientY > rect.bottom
      );
    };

    let pressedOutside = false;
    dialog.addEventListener("pointerdown", (event) => {
      pressedOutside = isOutside(event);
    });
    dialog.addEventListener("pointerup", (event) => {
      if (pressedOutside && isOutside(event)) {
        closeOrderDialog();
      }
      pressedOutside = false;
    });
  }
}

/**
 * Responsive Site Navigation: uses one semantic `<nav>` list that renders inline
 * when links fit (`is-wide`) and promotes to a native `[popover="auto"]` when narrow.
 */
function initializeNavigation() {
  // Feature-detect Popover API before conditionally loading polyfill for older browsers.
  if (!Object.hasOwn(HTMLElement.prototype, "popover")) {
    import(
      "https://unpkg.com/@oddbird/popover-polyfill@latest/dist/popover.min.js"
    ).catch(() => {});
  }

  const header = document.getElementById("site-header");
  const headerInner = header?.querySelector(".header-inner");
  const menuButton = header?.querySelector(".menu-button");
  const siteMenu = document.getElementById("site-menu");

  if (!header || !headerInner || !menuButton || !siteMenu) return;

  let lastHeaderWidth = 0;

  function syncNavigationLayout() {
    const wasWide = header.classList.contains("is-wide");
    const wasOpen = !wasWide && siteMenu.matches(":popover-open");

    // Disable transitions during inline measurement to avoid layout-switch flicker.
    header.classList.add("is-measuring");
    header.classList.add("is-wide");
    // Use setAttribute/removeAttribute (never .popover IDL property) for polyfill safety.
    siteMenu.removeAttribute("popover");

    const fitsInline = headerInner.scrollWidth <= headerInner.clientWidth + 1;

    header.classList.toggle("is-wide", fitsInline);

    if (fitsInline) {
      siteMenu.removeAttribute("popover");
      menuButton.setAttribute("aria-expanded", "false");
    } else {
      siteMenu.setAttribute("popover", "auto");
      // Re-open if the user resized while the narrow menu was already open.
      if (wasOpen && typeof siteMenu.showPopover === "function") {
        try {
          siteMenu.showPopover();
        } catch {
          // Ignore if popover cannot be shown during transition
        }
      }
    }

    window.requestAnimationFrame(() => {
      header.classList.remove("is-measuring");
    });
  }

  siteMenu.addEventListener("toggle", (event) => {
    menuButton.setAttribute("aria-expanded", String(event.newState === "open"));
  });

  // Close the narrow popover when navigating to an in-page anchor.
  siteMenu.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => {
      if (
        !header.classList.contains("is-wide") &&
        typeof siteMenu.hidePopover === "function" &&
        siteMenu.matches(":popover-open")
      ) {
        siteMenu.hidePopover();
      }
    });
  });

  if ("ResizeObserver" in window) {
    const observer = new ResizeObserver(() => {
      // Read header.clientWidth directly since both header and siteMenu are observed.
      const headerWidth = header.clientWidth;
      const isCurrentlyWide = header.classList.contains("is-wide");
      // Re-measure when inline or growing; skip measuring on shrink while already collapsed
      // so we don't thrash into inline mode on every pixel of narrow resize.
      if (isCurrentlyWide || headerWidth > lastHeaderWidth) {
        lastHeaderWidth = headerWidth;
        syncNavigationLayout();
      } else {
        lastHeaderWidth = headerWidth;
      }
    });
    observer.observe(header);
    observer.observe(siteMenu);
  } else {
    window.addEventListener("resize", syncNavigationLayout);
  }

  // Re-check once web fonts load, since font swaps can change nav link widths.
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(syncNavigationLayout);
  }

  syncNavigationLayout();
}

/** Generates a branded inline SVG fallback data URI when an external photo fails. */
function createImageFallback(type) {
  const productNames = {
    bread: "FRESH BREAD",
    pie: "MEAT PIE",
    roll: "SAUSAGE ROLL",
    chops: "SMALL CHOPS",
  };
  const productName = productNames[type] || "KOKO BAKEHOUSE";
  const illustration =
    type === "bread"
      ? '<path d="M255 285c-5-78 43-140 128-140s133 62 128 140H255Z" fill="#c98251"/><path d="M325 194c-18 20-24 43-20 69m80-79c-14 25-17 52-10 78m75-66c-9 23-10 44-4 63" stroke="#f5d1a5" stroke-width="13" stroke-linecap="round"/>'
      : '<path d="M260 280c18-92 86-132 160-86 27 17 55 49 69 86H260Z" fill="#c98251"/><path d="M278 278h198" stroke="#f5d1a5" stroke-width="12" stroke-linecap="round"/>';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 720 540"><rect width="720" height="540" fill="#ead8bf"/><circle cx="620" cy="95" r="110" fill="#f4e8d5"/>${illustration}<text x="48" y="455" fill="#3b2a20" font-family="Georgia,serif" font-size="30" letter-spacing="4">${productName}</text></svg>`;
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

/** Attaches one-time error handlers to swap broken images for branded SVG art. */
function initializeImageFallbacks() {
  document.querySelectorAll("img[data-fallback]").forEach((image) => {
    image.addEventListener("error", () => {
      if (image.dataset.fallbackApplied) return;
      image.dataset.fallbackApplied = "true";
      image.src = createImageFallback(image.dataset.fallback);
    });
  });
}

/** Reveals `.reveal` sections on scroll, or immediately when motion is reduced. */
function initializeScrollAnimations() {
  const revealElements = document.querySelectorAll(".reveal");

  if (
    !("IntersectionObserver" in window) ||
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  ) {
    revealElements.forEach((element) => element.classList.add("is-visible"));
    return;
  }

  const revealObserver = new IntersectionObserver(
    (entries, observer) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("is-visible");
        observer.unobserve(entry.target);
      });
    },
    { threshold: 0.1 }
  );

  revealElements.forEach((element) => revealObserver.observe(element));
}

/** Populates the footer copyright year automatically. */
function initializeCurrentYear() {
  const yearElement = document.querySelector("#current-year");
  if (yearElement) yearElement.textContent = new Date().getFullYear();
}

// Bootstrap page modules (script runs with `defer`, so DOM is already parsed).
const orderDialog = initializeOrderExperience();
initializeOrderDialog(orderDialog);
initializeNavigation();
initializeImageFallbacks();
initializeScrollAnimations();
initializeCurrentYear();
