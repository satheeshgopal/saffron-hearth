// Core business logic for Saffron & Hearth (menu, table reservations, online orders, table bill settlement).
// Pure JavaScript module usable in the live page, the cross-site action bridge, WebMCP, and Node tests.

import { RestaurantData } from "./restaurant-data.js";

const STORAGE_KEY = "saffron_hearth_state_v1";
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_ALLOWED_RE = /^[0-9+\-().\s]+$/;

export class RestaurantEngine {
  /**
   * Create a restaurant engine instance.
   *
   * :param options: Optional { now: () => Date, persist: boolean, onStateChange: () => void }.
   */
  constructor(options = {}) {
    this._now = typeof options.now === "function" ? options.now : () => new Date();
    this._persist = options.persist !== false;
    this._onStateChange = typeof options.onStateChange === "function" ? options.onStateChange : null;
    this.cart = {};
    this.cartVersion = 1;
    this.reservations = [];
    this.onlineOrders = [];
    this.tableChecks = [];
    this.sequence = 100;
    this._initFreshState();
    if (this._persist) {
      this._loadFromStorage();
    }
  }

  _initFreshState() {
    this.cart = {};
    this.cartVersion = 1;
    this.onlineOrders = [];
    this.sequence = 100;
    this.tableChecks = RestaurantData.SEEDED_CHECKS.map((check) => ({
      ...check,
      version: 1,
      items: check.items.map((item) => ({ ...item })),
      paymentReceipt: null,
    }));
    this.reservations = this._buildSeededReservations();
  }

  _buildSeededReservations() {
    const today = this._todayDate();
    let sampleDate = RestaurantData.addDays(today, 2);
    if (sampleDate.getDay() === 1) {
      sampleDate = RestaurantData.addDays(sampleDate, 1);
    }
    const iso = RestaurantData.formatIsoDate(sampleDate);
    return [
      {
        confirmationCode: "SH-R204",
        tableId: "T-04",
        seatingZone: "indoor",
        seatingZoneName: "Main Dining Room",
        date: iso,
        dateLabel: RestaurantData.formatDateWithWeekday(sampleDate),
        time: "19:00",
        partySize: 4,
        guestName: "Meera Patel",
        lastName: "patel",
        email: "meera.patel@example.com",
        phone: "+1-415-555-0142",
        specialRequests: "Window banquette if available",
        diningDurationMinutes: 90,
        status: "confirmed",
        seededDemo: true,
      },
      {
        confirmationCode: "SH-R205",
        tableId: "T-01",
        seatingZone: "hearth_counter",
        seatingZoneName: "Wood-Fired Hearth Counter",
        date: iso,
        dateLabel: RestaurantData.formatDateWithWeekday(sampleDate),
        time: "19:00",
        partySize: 2,
        guestName: "Jonas Lind",
        lastName: "lind",
        email: "jonas.lind@example.com",
        phone: "+1-415-555-0188",
        specialRequests: "",
        diningDurationMinutes: 90,
        status: "confirmed",
        seededDemo: true,
      },
    ];
  }

  _loadFromStorage() {
    if (typeof localStorage === "undefined") {
      return;
    }
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        return;
      }
      const saved = JSON.parse(raw);
      if (saved && typeof saved === "object") {
        if (saved.cart && typeof saved.cart === "object") {
          this.cart = saved.cart;
        }
        if (Number.isInteger(saved.cartVersion) && saved.cartVersion >= 1) {
          this.cartVersion = saved.cartVersion;
        }
        if (Array.isArray(saved.reservations) && saved.reservations.length > 0) {
          this.reservations = saved.reservations;
        }
        if (Array.isArray(saved.onlineOrders)) {
          this.onlineOrders = saved.onlineOrders;
        }
        if (Array.isArray(saved.tableChecks) && saved.tableChecks.length > 0) {
          this.tableChecks = saved.tableChecks;
        }
        if (Number.isInteger(saved.sequence) && saved.sequence >= 100) {
          this.sequence = saved.sequence;
        }
      }
    } catch {
      // Ignore corrupt browser storage and keep fresh demo state.
    }
  }

  _saveToStorage() {
    if (this._persist && typeof localStorage !== "undefined") {
      try {
        localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({
            cart: this.cart,
            cartVersion: this.cartVersion,
            reservations: this.reservations,
            onlineOrders: this.onlineOrders,
            tableChecks: this.tableChecks,
            sequence: this.sequence,
          }),
        );
      } catch {
        // Ignore storage quota errors in restricted environments.
      }
    }
    if (this._onStateChange) {
      this._onStateChange();
    }
  }

  _todayDate() {
    const now = this._now();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  }

  _bookableRange() {
    const today = this._todayDate();
    const last = RestaurantData.addDays(
      today,
      RestaurantData.RESTAURANT.policies.reservationWindowDays,
    );
    return {
      today: RestaurantData.formatIsoDate(today),
      todayLabel: RestaurantData.formatDateWithWeekday(today),
      lastBookableDate: RestaurantData.formatIsoDate(last),
      lastBookableDateLabel: RestaurantData.formatDateWithWeekday(last),
    };
  }

  _nextCode(prefix) {
    this.sequence += 1;
    return `${prefix}${this.sequence}`;
  }

  // ---------------------------------------------------------------------------
  // 1. Public State & Menu Reader (No private guest records exposed)
  // ---------------------------------------------------------------------------

  getState(options = {}) {
    const includeVisitorSession = options.includeVisitorSession !== false;
    const dates = this._bookableRange();
    const state = {
      restaurant: structuredClone(RestaurantData.RESTAURANT),
      dates,
      seatingZones: structuredClone(RestaurantData.SEATING_ZONES),
      timeSlots: [...RestaurantData.TIME_SLOTS],
      menu: structuredClone(RestaurantData.MENU),
      paymentMethods: Object.entries(RestaurantData.PAYMENT_METHODS).map(
        ([id, label]) => ({ id, label }),
      ),
      demoTableChecks: structuredClone(RestaurantData.DEMO_CHECK_DIRECTORY),
      jsonEndpoints: {
        manifest: "./agent-manifest.json",
        network: "./saffron_hearth.network.json",
        menu: "./data/menu.json",
        tables: "./data/tables.json",
        activeTables: "./data/active-tables.json",
      },
    };
    if (includeVisitorSession) {
      state.onlineCart = this.getCartSummary();
      state.sessionCounts = {
        reservationsMadeThisSession: this.reservations.filter((r) => !r.seededDemo).length,
        onlineOrdersPlacedThisSession: this.onlineOrders.length,
        tableBillsPaidThisSession: this.tableChecks.filter((c) => c.status === "paid").length,
      };
      if (this.onlineOrders.length > 0) {
        const latest = this.onlineOrders[this.onlineOrders.length - 1];
        state.latestOnlineOrder = {
          orderCode: latest.orderCode,
          fulfillment: latest.fulfillment,
          total: latest.pricing.total,
          estimatedReadyMinutes: latest.estimatedReadyMinutes,
          status: latest.status,
        };
      }
    }
    return state;
  }

  // ---------------------------------------------------------------------------
  // 2. Table Availability & Reservations
  // ---------------------------------------------------------------------------

  _validateDate(dateStr) {
    const parsed = RestaurantData.parseIsoDate(dateStr);
    if (!parsed) {
      return { ok: false, field: "date", reason: "Enter a valid date in YYYY-MM-DD format." };
    }
    const today = this._todayDate();
    const maxDate = RestaurantData.addDays(
      today,
      RestaurantData.RESTAURANT.policies.reservationWindowDays,
    );
    if (parsed < today) {
      return {
        ok: false,
        field: "date",
        reason: `Date must be today (${RestaurantData.formatIsoDate(today)}) or later.`,
      };
    }
    if (parsed > maxDate) {
      return {
        ok: false,
        field: "date",
        reason: `Reservations open up to 30 days ahead (through ${RestaurantData.formatIsoDate(maxDate)}).`,
      };
    }
    if (parsed.getDay() === 1) {
      return {
        ok: false,
        field: "date",
        reason: `Saffron & Hearth is closed on Mondays (${RestaurantData.formatDateWithWeekday(parsed)}). Choose Tuesday through Sunday.`,
      };
    }
    return { ok: true, parsed };
  }

  _validatePartySize(partySize) {
    if (!Number.isInteger(partySize) || partySize < 1 || partySize > 8) {
      return {
        ok: false,
        field: "partySize",
        reason: "Party size must be a whole number from 1 to 8 guests. For larger groups, call +1 (415) 555-0194.",
      };
    }
    return { ok: true };
  }

  _matchingTablesForSlot(date, time, partySize, seatingPreference = "any") {
    const bookedTableIds = new Set(
      this.reservations
        .filter((r) => r.status === "confirmed" && r.date === date && r.time === time)
        .map((r) => r.tableId),
    );
    const candidates = RestaurantData.TABLES.filter((table) => {
      if (bookedTableIds.has(table.id)) {
        return false;
      }
      if (partySize < table.minGuests || partySize > table.maxGuests) {
        return false;
      }
      if (seatingPreference && seatingPreference !== "any" && table.zone !== seatingPreference) {
        return false;
      }
      return true;
    });
    // Prefer tightest capacity fit so larger tables stay open for larger parties.
    candidates.sort((a, b) => a.maxGuests - b.maxGuests || a.id.localeCompare(b.id));
    return candidates;
  }

  checkTableAvailability(args = {}) {
    const dateCheck = this._validateDate(args.date);
    if (!dateCheck.ok) {
      return { ok: false, field: dateCheck.field, reason: dateCheck.reason };
    }
    const partyCheck = this._validatePartySize(args.partySize);
    if (!partyCheck.ok) {
      return { ok: false, field: partyCheck.field, reason: partyCheck.reason };
    }
    const seatingPreference = args.seatingPreference || "any";
    const validZones = ["any", ...RestaurantData.SEATING_ZONES.map((z) => z.id)];
    if (!validZones.includes(seatingPreference)) {
      return {
        ok: false,
        field: "seatingPreference",
        reason: `Unknown seating preference "${seatingPreference}". Choose one of: ${validZones.join(", ")}.`,
      };
    }
    if (args.time !== undefined && args.time !== "" && !RestaurantData.TIME_SLOTS.includes(args.time)) {
      return {
        ok: false,
        field: "time",
        reason: `Time "${args.time}" is outside dinner seating slots (${RestaurantData.TIME_SLOTS.join(", ")}).`,
      };
    }

    const slotsToCheck = args.time ? [args.time] : RestaurantData.TIME_SLOTS;
    const availableSlots = [];
    for (const slot of slotsToCheck) {
      const tables = this._matchingTablesForSlot(
        args.date,
        slot,
        args.partySize,
        seatingPreference,
      );
      if (tables.length > 0) {
        const zones = [...new Set(tables.map((t) => t.zone))].map((zId) => ({
          id: zId,
          name: RestaurantData.zoneById(zId)?.name || zId,
        }));
        availableSlots.push({
          time: slot,
          tablesAvailable: tables.length,
          zones,
        });
      }
    }

    const duration =
      args.partySize >= 5
        ? RestaurantData.RESTAURANT.policies.diningDurationMinutes.largeParty
        : RestaurantData.RESTAURANT.policies.diningDurationMinutes.smallParty;

    return {
      ok: true,
      date: args.date,
      dateLabel: RestaurantData.formatDateWithWeekday(dateCheck.parsed),
      partySize: args.partySize,
      seatingPreference,
      requestedTime: args.time || null,
      requestedSlotAvailable: args.time ? availableSlots.length > 0 : null,
      diningDurationMinutes: duration,
      availableSlots,
      note:
        availableSlots.length === 0
          ? "No tables match this date, party size, and seating preference. Try another time or seatingPreference 'any'."
          : undefined,
    };
  }

  checkBookTable(args = {}) {
    const dateCheck = this._validateDate(args.date);
    if (!dateCheck.ok) {
      return { ok: false, field: dateCheck.field, reason: dateCheck.reason };
    }
    if (typeof args.time !== "string" || !RestaurantData.TIME_SLOTS.includes(args.time)) {
      return {
        ok: false,
        field: "time",
        reason: `Choose a valid dinner time slot: ${RestaurantData.TIME_SLOTS.join(", ")}.`,
      };
    }
    const partyCheck = this._validatePartySize(args.partySize);
    if (!partyCheck.ok) {
      return { ok: false, field: partyCheck.field, reason: partyCheck.reason };
    }
    const seatingPreference = args.seatingPreference || "any";
    const validZones = ["any", ...RestaurantData.SEATING_ZONES.map((z) => z.id)];
    if (!validZones.includes(seatingPreference)) {
      return {
        ok: false,
        field: "seatingPreference",
        reason: `Unknown seating preference "${seatingPreference}".`,
      };
    }

    const guestName = typeof args.guestName === "string" ? args.guestName.trim() : "";
    if (guestName.length < 2 || guestName.length > 80) {
      return {
        ok: false,
        field: "guestName",
        reason: "Enter the guest's full name (2 to 80 characters).",
      };
    }
    const email = typeof args.email === "string" ? args.email.trim() : "";
    if (!EMAIL_RE.test(email) || email.length > 120) {
      return {
        ok: false,
        field: "email",
        reason: "Enter a valid email address for the reservation.",
      };
    }
    const phone = typeof args.phone === "string" ? args.phone.trim() : "";
    const digits = phone.replace(/\D/g, "");
    if (!PHONE_ALLOWED_RE.test(phone) || digits.length < 7 || digits.length > 15) {
      return {
        ok: false,
        field: "phone",
        reason: "Enter a valid phone number (7 to 15 digits; numbers, spaces, +, -, parentheses only).",
      };
    }
    const specialRequests =
      typeof args.specialRequests === "string" ? args.specialRequests.trim() : "";
    if (specialRequests.length > 240) {
      return {
        ok: false,
        field: "specialRequests",
        reason: "Special requests must be 240 characters or fewer.",
      };
    }

    const tables = this._matchingTablesForSlot(
      args.date,
      args.time,
      args.partySize,
      seatingPreference,
    );
    if (tables.length === 0) {
      return {
        ok: false,
        field: "time",
        reason: `No table is available on ${args.date} at ${args.time} for ${args.partySize} guest(s) in "${seatingPreference}". Check availability for open slots.`,
      };
    }

    const assignedTable = tables[0];
    const zone = RestaurantData.zoneById(assignedTable.zone);
    const duration =
      args.partySize >= 5
        ? RestaurantData.RESTAURANT.policies.diningDurationMinutes.largeParty
        : RestaurantData.RESTAURANT.policies.diningDurationMinutes.smallParty;

    return {
      ok: true,
      normalized: {
        date: args.date,
        dateLabel: RestaurantData.formatDateWithWeekday(dateCheck.parsed),
        time: args.time,
        partySize: args.partySize,
        tableId: assignedTable.id,
        seatingZone: assignedTable.zone,
        seatingZoneName: zone ? zone.name : assignedTable.zone,
        guestName,
        lastName: guestName.split(/\s+/).slice(-1)[0].toLowerCase(),
        email,
        phone,
        specialRequests,
        diningDurationMinutes: duration,
      },
    };
  }

  bookTable(args = {}) {
    const check = this.checkBookTable(args);
    if (!check.ok) {
      return { ok: false, field: check.field, reason: check.reason };
    }
    const record = {
      confirmationCode: this._nextCode("SH-R"),
      ...check.normalized,
      status: "confirmed",
      seededDemo: false,
      createdAt: this._now().toISOString(),
    };
    this.reservations.push(record);
    this._saveToStorage();
    return {
      ok: true,
      reservation: {
        confirmationCode: record.confirmationCode,
        status: record.status,
        date: record.date,
        dateLabel: record.dateLabel,
        time: record.time,
        partySize: record.partySize,
        tableId: record.tableId,
        seatingZone: record.seatingZoneName,
        diningDurationMinutes: record.diningDurationMinutes,
        guestName: record.guestName,
        email: record.email,
        phone: record.phone,
        specialRequests: record.specialRequests || "None",
      },
    };
  }

  lookUpReservation(args = {}) {
    const code = typeof args.confirmationCode === "string" ? args.confirmationCode.trim().toUpperCase() : "";
    const lastName = typeof args.lastName === "string" ? args.lastName.trim().toLowerCase() : "";
    if (!code) {
      return { ok: false, field: "confirmationCode", reason: "Enter a reservation confirmation code (for example SH-R204)." };
    }
    if (!lastName) {
      return { ok: false, field: "lastName", reason: "Enter the guest's exact last name to verify the reservation." };
    }
    const match = this.reservations.find(
      (r) => r.confirmationCode.toUpperCase() === code && r.lastName === lastName,
    );
    if (!match) {
      return {
        ok: false,
        field: "confirmationCode",
        reason: "No reservation matches that confirmation code and exact last name.",
      };
    }
    return {
      ok: true,
      reservation: {
        confirmationCode: match.confirmationCode,
        status: match.status,
        date: match.date,
        dateLabel: match.dateLabel,
        time: match.time,
        partySize: match.partySize,
        tableId: match.tableId,
        seatingZone: match.seatingZoneName,
        diningDurationMinutes: match.diningDurationMinutes,
        guestName: match.guestName,
        specialRequests: match.specialRequests || "None",
      },
    };
  }

  // ---------------------------------------------------------------------------
  // 3. Online Ordering (Quote, Cart, Place Order)
  // ---------------------------------------------------------------------------

  _computeTip(subtotalCents, tipPercent, customTipDollars) {
    const hasPercent = tipPercent !== undefined && tipPercent !== null;
    const hasCustom = customTipDollars !== undefined && customTipDollars !== null;
    if (hasPercent && hasCustom) {
      return {
        ok: false,
        field: "tipPercent",
        reason: "Provide either tipPercent or customTipDollars, not both.",
      };
    }
    if (hasPercent) {
      if (typeof tipPercent !== "number" || !Number.isFinite(tipPercent) || tipPercent < 0 || tipPercent > 50) {
        return {
          ok: false,
          field: "tipPercent",
          reason: "tipPercent must be a number between 0 and 50.",
        };
      }
      const tipCents = Math.round((subtotalCents * tipPercent) / 100);
      return { ok: true, tipCents, tipLabel: `${tipPercent}%` };
    }
    if (hasCustom) {
      if (typeof customTipDollars !== "number" || !Number.isFinite(customTipDollars) || customTipDollars < 0 || customTipDollars > 500) {
        return {
          ok: false,
          field: "customTipDollars",
          reason: "customTipDollars must be a number between 0 and 500.",
        };
      }
      const tipCents = Math.round(customTipDollars * 100);
      return { ok: true, tipCents, tipLabel: RestaurantData.formatCents(tipCents) };
    }
    return { ok: true, tipCents: 0, tipLabel: "$0.00" };
  }

  _priceOrderLines(lines, fulfillment, tipPercent, customTipDollars) {
    let subtotalCents = 0;
    let maxPrep = 0;
    const itemized = lines.map((line) => {
      const lineTotalCents = line.dish.priceCents * line.quantity;
      subtotalCents += lineTotalCents;
      if (line.dish.prepMinutes > maxPrep) {
        maxPrep = line.dish.prepMinutes;
      }
      return {
        dishId: line.dish.id,
        name: line.dish.name,
        quantity: line.quantity,
        unitPrice: line.dish.price,
        lineTotalCents,
        lineTotal: RestaurantData.formatCents(lineTotalCents),
      };
    });
    const taxCents = Math.round(
      subtotalCents * RestaurantData.RESTAURANT.pricingRules.taxRate,
    );
    const deliveryFeeCents =
      fulfillment === "delivery"
        ? RestaurantData.RESTAURANT.pricingRules.deliveryFeeCents
        : 0;
    const tip = this._computeTip(subtotalCents, tipPercent, customTipDollars);
    if (!tip.ok) {
      return tip;
    }
    const totalCents = subtotalCents + taxCents + deliveryFeeCents + tip.tipCents;
    const estimatedReadyMinutes =
      fulfillment === "delivery" ? maxPrep + 22 : maxPrep + 8;

    return {
      ok: true,
      items: itemized,
      estimatedReadyMinutes,
      pricing: {
        subtotalCents,
        subtotal: RestaurantData.formatCents(subtotalCents),
        taxRate: RestaurantData.RESTAURANT.pricingRules.taxRateLabel,
        taxCents,
        tax: RestaurantData.formatCents(taxCents),
        deliveryFeeCents,
        deliveryFee: RestaurantData.formatCents(deliveryFeeCents),
        tipCents: tip.tipCents,
        tip: RestaurantData.formatCents(tip.tipCents),
        tipLabel: tip.tipLabel,
        totalCents,
        total: RestaurantData.formatCents(totalCents),
      },
    };
  }

  quoteOnlineOrder(args = {}) {
    if (!Array.isArray(args.items) || args.items.length === 0) {
      return { ok: false, field: "items", reason: "Include at least one dish to quote." };
    }
    const fulfillment = args.fulfillment || "pickup";
    if (fulfillment !== "pickup" && fulfillment !== "delivery") {
      return { ok: false, field: "fulfillment", reason: 'Fulfillment must be "pickup" or "delivery".' };
    }
    const merged = new Map();
    for (const entry of args.items) {
      const dish = RestaurantData.menuById(entry?.dishId);
      if (!dish) {
        return { ok: false, field: "items", reason: `Unknown menu item "${entry?.dishId}".` };
      }
      if (!dish.availableForOnlineOrder) {
        return { ok: false, field: "items", reason: `${dish.name} is dine-in only.` };
      }
      if (!Number.isInteger(entry.quantity) || entry.quantity < 1 || entry.quantity > 20) {
        return { ok: false, field: "items", reason: `Quantity for ${dish.name} must be an integer between 1 and 20.` };
      }
      merged.set(dish.id, (merged.get(dish.id) || 0) + entry.quantity);
    }
    const lines = [...merged.entries()].map(([dishId, quantity]) => ({
      dish: RestaurantData.menuById(dishId),
      quantity,
    }));
    const priced = this._priceOrderLines(
      lines,
      fulfillment,
      args.tipPercent,
      args.customTipDollars,
    );
    if (!priced.ok) {
      return priced;
    }
    return {
      ok: true,
      fulfillment,
      items: priced.items,
      pricing: priced.pricing,
      estimatedReadyMinutes: priced.estimatedReadyMinutes,
    };
  }

  getCartSummary() {
    const lines = [];
    for (const [dishId, quantity] of Object.entries(this.cart)) {
      if (quantity > 0) {
        const dish = RestaurantData.menuById(dishId);
        if (dish) {
          lines.push({ dish, quantity });
        }
      }
    }
    const priced = this._priceOrderLines(lines, "pickup", 0, undefined);
    return {
      cartVersion: this.cartVersion,
      itemCount: lines.reduce((sum, l) => sum + l.quantity, 0),
      items: priced.items,
      subtotalCents: priced.pricing.subtotalCents,
      subtotal: priced.pricing.subtotal,
      estimatedTax: priced.pricing.tax,
      pickupTotalBeforeTip: priced.pricing.total,
      deliveryFeeIfDelivery: RestaurantData.RESTAURANT.pricingRules.deliveryFee,
    };
  }

  updateOnlineCart(args = {}) {
    const mode = args.mode || "add";
    if (mode !== "add" && mode !== "set") {
      return { ok: false, field: "mode", reason: 'Mode must be "add" or "set".' };
    }
    if (!Array.isArray(args.items) || args.items.length === 0) {
      return { ok: false, field: "items", reason: "Provide at least one dish item to update the cart." };
    }
    // Validate ALL items before mutating anything.
    const nextCart = { ...this.cart };
    for (const entry of args.items) {
      const dish = RestaurantData.menuById(entry?.dishId);
      if (!dish) {
        return { ok: false, field: "items", reason: `Unknown menu item "${entry?.dishId}".` };
      }
      if (!Number.isInteger(entry.quantity) || entry.quantity < 0 || entry.quantity > 20) {
        return {
          ok: false,
          field: "items",
          reason: `Quantity for ${dish.name} must be an integer from 0 to 20.`,
        };
      }
      if (mode === "add") {
        if (entry.quantity === 0) {
          return {
            ok: false,
            field: "items",
            reason: 'Use mode "set" with quantity 0 to remove an item; "add" requires quantity >= 1.',
          };
        }
        const combined = (nextCart[dish.id] || 0) + entry.quantity;
        if (combined > 20) {
          return {
            ok: false,
            field: "items",
            reason: `Maximum quantity per dish is 20 (${dish.name} would reach ${combined}).`,
          };
        }
        nextCart[dish.id] = combined;
      } else {
        if (entry.quantity === 0) {
          delete nextCart[dish.id];
        } else {
          nextCart[dish.id] = entry.quantity;
        }
      }
    }

    this.cart = nextCart;
    this.cartVersion += 1;
    this._saveToStorage();
    return {
      ok: true,
      cart: this.getCartSummary(),
    };
  }

  checkPlaceOnlineOrder(args = {}) {
    if (args.expectedCartVersion !== this.cartVersion) {
      return {
        ok: false,
        field: "expectedCartVersion",
        reason: `The cart changed (expected version ${args.expectedCartVersion}, current version ${this.cartVersion}). Read the latest cart first.`,
      };
    }
    const lines = [];
    for (const [dishId, quantity] of Object.entries(this.cart)) {
      if (quantity > 0) {
        const dish = RestaurantData.menuById(dishId);
        if (dish) {
          lines.push({ dish, quantity });
        }
      }
    }
    if (lines.length === 0) {
      return {
        ok: false,
        field: "items",
        reason: "Your online order cart is empty. Add at least one dish before placing an order.",
      };
    }
    const fulfillment = args.fulfillment;
    if (fulfillment !== "pickup" && fulfillment !== "delivery") {
      return { ok: false, field: "fulfillment", reason: 'Choose "pickup" or "delivery".' };
    }
    const customerName = typeof args.customerName === "string" ? args.customerName.trim() : "";
    if (customerName.length < 2 || customerName.length > 80) {
      return { ok: false, field: "customerName", reason: "Enter the customer's name (2 to 80 characters)." };
    }
    const phone = typeof args.phone === "string" ? args.phone.trim() : "";
    const digits = phone.replace(/\D/g, "");
    if (!PHONE_ALLOWED_RE.test(phone) || digits.length < 7 || digits.length > 15) {
      return { ok: false, field: "phone", reason: "Enter a valid phone number (7 to 15 digits)." };
    }
    const deliveryAddress =
      typeof args.deliveryAddress === "string" ? args.deliveryAddress.trim() : "";
    if (fulfillment === "delivery" && deliveryAddress.length < 8) {
      return {
        ok: false,
        field: "deliveryAddress",
        reason: "A street delivery address (at least 8 characters) is required for delivery orders.",
      };
    }
    if (deliveryAddress.length > 200) {
      return { ok: false, field: "deliveryAddress", reason: "Delivery address must be 200 characters or fewer." };
    }
    const notes = typeof args.notes === "string" ? args.notes.trim() : "";
    if (notes.length > 240) {
      return { ok: false, field: "notes", reason: "Order notes must be 240 characters or fewer." };
    }

    const priced = this._priceOrderLines(
      lines,
      fulfillment,
      args.tipPercent,
      args.customTipDollars,
    );
    if (!priced.ok) {
      return priced;
    }
    return {
      ok: true,
      normalized: {
        fulfillment,
        customerName,
        phone,
        deliveryAddress: fulfillment === "delivery" ? deliveryAddress : "",
        notes,
        items: priced.items,
        pricing: priced.pricing,
        estimatedReadyMinutes: priced.estimatedReadyMinutes,
      },
    };
  }

  placeOnlineOrder(args = {}) {
    const check = this.checkPlaceOnlineOrder(args);
    if (!check.ok) {
      return { ok: false, field: check.field, reason: check.reason };
    }
    const order = {
      orderCode: this._nextCode("SH-O"),
      status: "confirmed_demo",
      placedAt: this._now().toISOString(),
      ...check.normalized,
    };
    this.onlineOrders.push(order);
    this.cart = {};
    this.cartVersion += 1;
    this._saveToStorage();
    return {
      ok: true,
      order: {
        orderCode: order.orderCode,
        status: order.status,
        fulfillment: order.fulfillment,
        customerName: order.customerName,
        phone: order.phone,
        deliveryAddress: order.deliveryAddress || null,
        notes: order.notes || "None",
        items: order.items,
        pricing: order.pricing,
        estimatedReadyMinutes: order.estimatedReadyMinutes,
        newCartVersion: this.cartVersion,
        notice: "Demo online order placed locally in this browser.",
      },
    };
  }

  // ---------------------------------------------------------------------------
  // 4. Table Bill Lookup & Settlement (Charges, Tax, Tips, Split)
  // ---------------------------------------------------------------------------

  _findTableCheck(tableNumber, checkCode) {
    const t = typeof tableNumber === "string" ? tableNumber.trim().toUpperCase() : "";
    const c = typeof checkCode === "string" ? checkCode.trim().toUpperCase() : "";
    return (
      this.tableChecks.find(
        (chk) =>
          chk.tableNumber.toUpperCase() === t && chk.checkCode.toUpperCase() === c,
      ) || null
    );
  }

  _priceTableCheck(check, tipPercent, customTipDollars, splitCount = 1) {
    if (!Number.isInteger(splitCount) || splitCount < 1 || splitCount > 8) {
      return {
        ok: false,
        field: "splitCount",
        reason: "splitCount must be a whole number from 1 to 8.",
      };
    }
    let subtotalCents = 0;
    const items = check.items.map((item) => {
      const lineTotalCents = item.unitPriceCents * item.quantity;
      subtotalCents += lineTotalCents;
      return {
        dishId: item.dishId,
        name: item.name,
        quantity: item.quantity,
        unitPrice: RestaurantData.formatCents(item.unitPriceCents),
        lineTotalCents,
        lineTotal: RestaurantData.formatCents(lineTotalCents),
      };
    });
    const taxCents = Math.round(
      subtotalCents * RestaurantData.RESTAURANT.pricingRules.taxRate,
    );
    const tip = this._computeTip(subtotalCents, tipPercent, customTipDollars);
    if (!tip.ok) {
      return tip;
    }
    const totalCents = subtotalCents + taxCents + tip.tipCents;
    const perPersonCents = Math.ceil(totalCents / splitCount);

    const suggestedTips = RestaurantData.RESTAURANT.pricingRules.suggestedTipPercents.map(
      (pct) => {
        const amtCents = Math.round((subtotalCents * pct) / 100);
        return {
          percent: pct,
          tip: RestaurantData.formatCents(amtCents),
          totalWithTip: RestaurantData.formatCents(subtotalCents + taxCents + amtCents),
        };
      },
    );

    return {
      ok: true,
      items,
      pricing: {
        subtotalCents,
        subtotal: RestaurantData.formatCents(subtotalCents),
        taxRate: RestaurantData.RESTAURANT.pricingRules.taxRateLabel,
        taxCents,
        tax: RestaurantData.formatCents(taxCents),
        tipCents: tip.tipCents,
        tip: RestaurantData.formatCents(tip.tipCents),
        tipLabel: tip.tipLabel,
        totalCents,
        total: RestaurantData.formatCents(totalCents),
        splitCount,
        perPersonCents,
        perPerson: RestaurantData.formatCents(perPersonCents),
      },
      suggestedTips,
    };
  }

  lookUpTableBill(args = {}) {
    if (!args.tableNumber || !args.checkCode) {
      return {
        ok: false,
        field: "tableNumber",
        reason: "Provide both tableNumber (e.g. T-04) and checkCode (e.g. CHK-402).",
      };
    }
    const check = this._findTableCheck(args.tableNumber, args.checkCode);
    if (!check) {
      return {
        ok: false,
        field: "checkCode",
        reason: "No table check found for that tableNumber and checkCode.",
      };
    }
    const splitCount = args.splitCount === undefined ? 1 : args.splitCount;
    const priced = this._priceTableCheck(
      check,
      args.tipPercent,
      args.customTipDollars,
      splitCount,
    );
    if (!priced.ok) {
      return priced;
    }
    return {
      ok: true,
      bill: {
        tableNumber: check.tableNumber,
        checkCode: check.checkCode,
        zone: check.zone,
        guests: check.guests,
        openedAt: check.openedAt,
        status: check.status,
        version: check.version,
        items: priced.items,
        pricing: priced.pricing,
        suggestedTips: priced.suggestedTips,
        paymentReceipt: check.paymentReceipt,
      },
    };
  }

  checkPayTableBill(args = {}) {
    if (!args.tableNumber || !args.checkCode) {
      return {
        ok: false,
        field: "tableNumber",
        reason: "Provide both tableNumber and checkCode to settle a table bill.",
      };
    }
    const check = this._findTableCheck(args.tableNumber, args.checkCode);
    if (!check) {
      return {
        ok: false,
        field: "checkCode",
        reason: "No table check found for that tableNumber and checkCode.",
      };
    }
    if (check.status === "paid") {
      return {
        ok: false,
        field: "checkCode",
        reason: `Table ${check.tableNumber} (${check.checkCode}) is already paid (receipt ${check.paymentReceipt?.receiptCode}).`,
      };
    }
    if (args.expectedVersion !== check.version) {
      return {
        ok: false,
        field: "expectedVersion",
        reason: `Table check version mismatch (expected ${args.expectedVersion}, current ${check.version}). Look up the table bill again.`,
      };
    }
    const payerName = typeof args.payerName === "string" ? args.payerName.trim() : "";
    if (payerName.length < 2 || payerName.length > 80) {
      return { ok: false, field: "payerName", reason: "Enter the payer's name (2 to 80 characters)." };
    }
    const methodLabel = RestaurantData.PAYMENT_METHODS[args.paymentMethod];
    if (!methodLabel) {
      return {
        ok: false,
        field: "paymentMethod",
        reason: `Choose a supported demo payment method: ${Object.keys(RestaurantData.PAYMENT_METHODS).join(", ")}. Never supply raw card numbers.`,
      };
    }
    const splitCount = args.splitCount === undefined ? 1 : args.splitCount;
    const priced = this._priceTableCheck(
      check,
      args.tipPercent,
      args.customTipDollars,
      splitCount,
    );
    if (!priced.ok) {
      return priced;
    }
    if (args.expectedSubtotalCents !== priced.pricing.subtotalCents) {
      return {
        ok: false,
        field: "expectedSubtotalCents",
        reason: `Subtotal mismatch (expected ${args.expectedSubtotalCents} cents, current ${priced.pricing.subtotalCents} cents). Look up the table bill again.`,
      };
    }
    return {
      ok: true,
      check,
      normalized: {
        tableNumber: check.tableNumber,
        checkCode: check.checkCode,
        zone: check.zone,
        payerName,
        paymentMethod: args.paymentMethod,
        paymentMethodLabel: methodLabel,
        items: priced.items,
        pricing: priced.pricing,
      },
    };
  }

  payTableBill(args = {}) {
    const validated = this.checkPayTableBill(args);
    if (!validated.ok) {
      return { ok: false, field: validated.field, reason: validated.reason };
    }
    const receipt = {
      receiptCode: this._nextCode("SH-P"),
      tableNumber: validated.normalized.tableNumber,
      checkCode: validated.normalized.checkCode,
      zone: validated.normalized.zone,
      payerName: validated.normalized.payerName,
      paymentMethod: validated.normalized.paymentMethodLabel,
      pricing: validated.normalized.pricing,
      paidAt: this._now().toISOString(),
      status: "paid_demo",
      notice: "Demo table settlement recorded locally in this browser. No real payment card was charged.",
    };
    validated.check.status = "paid";
    validated.check.version += 1;
    validated.check.paymentReceipt = receipt;
    this._saveToStorage();
    return {
      ok: true,
      receipt,
    };
  }
}
