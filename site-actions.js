// Registers Saffron & Hearth's local site actions as website_* tools for the browser runtime.
// Imports App from ./js/app.js by the exact same URL as index.html so both share one state.

import { App } from "./js/app.js";
import { RestaurantData } from "./js/restaurant-data.js";

const DISH_IDS = RestaurantData.DISH_IDS;
const SEATING_PREFS = ["any", ...RestaurantData.SEATING_ZONES.map((z) => z.id)];
const TIME_SLOTS = RestaurantData.TIME_SLOTS;
const PAYMENT_METHOD_IDS = Object.keys(RestaurantData.PAYMENT_METHODS);

export function registerActions(actions) {
  actions.register({
    name: "get_restaurant_state",
    description:
      "Read Saffron & Hearth's full menu (dish IDs, prices, ingredients, dietary tags, allergens), hours, policies, today's date, seating zones, demo table check codes, and current online cart with cartVersion. Changes nothing. Call again in each turn that needs current state or menu IDs.",
    effect: "read",
    inputSchema: {
      type: "object",
      properties: {},
      additionalProperties: false,
    },
    execute: () => App.page.getState({ includeVisitorSession: true }),
  });

  actions.register({
    name: "check_table_availability",
    description:
      "Check available dinner tables and time slots for a date (YYYY-MM-DD), partySize (1-8), optional time (HH:MM), and optional seatingPreference. Restaurant is closed Mondays. Changes nothing.",
    effect: "read",
    inputSchema: {
      type: "object",
      properties: {
        date: {
          type: "string",
          format: "date",
          description: "Dinner date in YYYY-MM-DD format within 30 days of today.",
        },
        partySize: {
          type: "integer",
          minimum: 1,
          maximum: 8,
          description: "Number of guests (1 to 8).",
        },
        time: {
          type: "string",
          enum: TIME_SLOTS,
          description: "Optional specific dinner time slot (HH:MM).",
        },
        seatingPreference: {
          type: "string",
          enum: SEATING_PREFS,
          description: "Optional zone: any, indoor, hearth_counter, patio, or private_alcove.",
        },
      },
      required: ["date", "partySize"],
      additionalProperties: false,
    },
    execute: (args) => App.page.checkTableAvailability(args),
  });

  actions.register({
    name: "look_up_reservation",
    description:
      "Look up an existing table reservation by confirmationCode and exact guest lastName. Changes nothing.",
    effect: "read",
    inputSchema: {
      type: "object",
      properties: {
        confirmationCode: {
          type: "string",
          minLength: 3,
          maxLength: 24,
          description: "Reservation code, e.g. SH-R204.",
        },
        lastName: {
          type: "string",
          minLength: 1,
          maxLength: 60,
          description: "Guest's exact last name.",
        },
      },
      required: ["confirmationCode", "lastName"],
      additionalProperties: false,
    },
    execute: (args) => App.page.lookUpReservation(args),
  });

  actions.register({
    name: "quote_online_order",
    description:
      "Calculate an itemized online order quote (subtotal, 8.5% tax, $4.50 delivery fee or $0 pickup, optional tip, and total) without changing the cart. Changes nothing.",
    effect: "read",
    inputSchema: {
      type: "object",
      properties: {
        items: {
          type: "array",
          minItems: 1,
          maxItems: 20,
          description: "Dishes and quantities to quote.",
          items: {
            type: "object",
            properties: {
              dishId: { type: "string", enum: DISH_IDS, description: "Menu dish ID." },
              quantity: { type: "integer", minimum: 1, maximum: 20, description: "Quantity (1-20)." },
            },
            required: ["dishId", "quantity"],
            additionalProperties: false,
          },
        },
        fulfillment: {
          type: "string",
          enum: ["pickup", "delivery"],
          description: "pickup ($0 fee) or delivery ($4.50 fee).",
        },
        tipPercent: {
          type: "number",
          minimum: 0,
          maximum: 50,
          description: "Optional tip percentage on subtotal (0-50). Do not combine with customTipDollars.",
        },
        customTipDollars: {
          type: "number",
          minimum: 0,
          maximum: 500,
          description: "Optional custom tip in USD. Do not combine with tipPercent.",
        },
      },
      required: ["items", "fulfillment"],
      additionalProperties: false,
    },
    execute: (args) => App.page.quoteOnlineOrder(args),
  });

  actions.register({
    name: "update_online_cart",
    description:
      "Add dishes to or set exact quantities in the visitor's online order cart (quantity 0 in mode 'set' removes an item). Call only when the visitor asks to build or change their order. Returns updated cart and new cartVersion.",
    effect: "write",
    inputSchema: {
      type: "object",
      properties: {
        mode: {
          type: "string",
          enum: ["add", "set"],
          description: "'add' increments quantities; 'set' sets exact quantities (0 removes).",
        },
        items: {
          type: "array",
          minItems: 1,
          maxItems: 20,
          description: "Dish updates.",
          items: {
            type: "object",
            properties: {
              dishId: { type: "string", enum: DISH_IDS, description: "Menu dish ID." },
              quantity: { type: "integer", minimum: 0, maximum: 20, description: "Quantity (0-20)." },
            },
            required: ["dishId", "quantity"],
            additionalProperties: false,
          },
        },
      },
      required: ["mode", "items"],
      additionalProperties: false,
    },
    execute: (args) => App.page.updateOnlineCart(args),
  });

  actions.register({
    name: "look_up_table_bill",
    description:
      "Look up an open or paid dine-in table check by tableNumber and checkCode, including itemized dishes, 8.5% tax, suggested tips, optional custom/percentage tip, split per person, subtotalCents, and version. Changes nothing.",
    effect: "read",
    inputSchema: {
      type: "object",
      properties: {
        tableNumber: {
          type: "string",
          minLength: 2,
          maxLength: 16,
          description: "Table number, e.g. T-04.",
        },
        checkCode: {
          type: "string",
          minLength: 3,
          maxLength: 24,
          description: "Table check code, e.g. CHK-402.",
        },
        tipPercent: {
          type: "number",
          minimum: 0,
          maximum: 50,
          description: "Optional tip percentage on pre-tax subtotal.",
        },
        customTipDollars: {
          type: "number",
          minimum: 0,
          maximum: 500,
          description: "Optional custom tip in USD.",
        },
        splitCount: {
          type: "integer",
          minimum: 1,
          maximum: 8,
          description: "Optional number of people splitting the check (1-8).",
        },
      },
      required: ["tableNumber", "checkCode"],
      additionalProperties: false,
    },
    execute: (args) => App.page.lookUpTableBill(args),
  });

  actions.register({
    name: "book_table",
    description:
      "Confirm and record a dinner table reservation. Irreversible: browser asks the visitor to confirm first. Check availability in the same turn and collect date, time, partySize, guestName, email, and phone from the visitor before calling.",
    effect: "irreversible",
    inputSchema: {
      type: "object",
      properties: {
        date: {
          type: "string",
          format: "date",
          description: "Dinner date in YYYY-MM-DD format.",
        },
        time: {
          type: "string",
          enum: TIME_SLOTS,
          description: "Dinner time slot (HH:MM).",
        },
        partySize: {
          type: "integer",
          minimum: 1,
          maximum: 8,
          description: "Number of guests (1-8).",
        },
        seatingPreference: {
          type: "string",
          enum: SEATING_PREFS,
          description: "Seating zone preference (default 'any').",
        },
        guestName: {
          type: "string",
          minLength: 2,
          maxLength: 80,
          description: "Guest's full name.",
        },
        email: {
          type: "string",
          minLength: 5,
          maxLength: 120,
          description: "Guest's email address.",
        },
        phone: {
          type: "string",
          minLength: 7,
          maxLength: 30,
          description: "Guest's phone number.",
        },
        specialRequests: {
          type: "string",
          maxLength: 240,
          description: "Optional allergies or seating notes.",
        },
      },
      required: ["date", "time", "partySize", "guestName", "email", "phone"],
      additionalProperties: false,
    },
    execute: (args) => App.page.bookTable(args),
  });

  actions.register({
    name: "place_online_order",
    description:
      "Place the demo online order for the current cart. Irreversible: browser asks the visitor to confirm first. Read get_restaurant_state in the same turn to pass the current expectedCartVersion. Collect fulfillment, customerName, phone, deliveryAddress (if delivery), and tip preference first.",
    effect: "irreversible",
    inputSchema: {
      type: "object",
      properties: {
        fulfillment: {
          type: "string",
          enum: ["pickup", "delivery"],
          description: "pickup or delivery.",
        },
        customerName: {
          type: "string",
          minLength: 2,
          maxLength: 80,
          description: "Customer full name.",
        },
        phone: {
          type: "string",
          minLength: 7,
          maxLength: 30,
          description: "Customer phone number.",
        },
        deliveryAddress: {
          type: "string",
          maxLength: 200,
          description: "Required for delivery orders; omit for pickup.",
        },
        tipPercent: {
          type: "number",
          minimum: 0,
          maximum: 50,
          description: "Optional tip percentage on subtotal (0-50).",
        },
        customTipDollars: {
          type: "number",
          minimum: 0,
          maximum: 500,
          description: "Optional custom tip in USD.",
        },
        expectedCartVersion: {
          type: "integer",
          minimum: 1,
          description: "Latest onlineCart.cartVersion read in this turn.",
        },
        notes: {
          type: "string",
          maxLength: 240,
          description: "Optional kitchen or delivery instructions.",
        },
      },
      required: ["fulfillment", "customerName", "phone", "expectedCartVersion"],
      additionalProperties: false,
    },
    execute: (args) => App.page.placeOnlineOrder(args),
  });

  actions.register({
    name: "pay_table_bill",
    description:
      "Settle an open dine-in table check including charges, 8.5% tax, and tip using a tokenized demo payment method (never collect raw card numbers). Irreversible: browser asks the visitor to confirm first. Call look_up_table_bill in the same turn to pass expectedSubtotalCents and expectedVersion.",
    effect: "irreversible",
    inputSchema: {
      type: "object",
      properties: {
        tableNumber: {
          type: "string",
          minLength: 2,
          maxLength: 16,
          description: "Table number, e.g. T-04.",
        },
        checkCode: {
          type: "string",
          minLength: 3,
          maxLength: 24,
          description: "Table check code, e.g. CHK-402.",
        },
        payerName: {
          type: "string",
          minLength: 2,
          maxLength: 80,
          description: "Name of the guest paying the check.",
        },
        paymentMethod: {
          type: "string",
          enum: PAYMENT_METHOD_IDS,
          description: "Demo tokenized payment method: apple_pay_demo, google_pay_demo, card_on_file_demo, or upi_demo.",
        },
        tipPercent: {
          type: "number",
          minimum: 0,
          maximum: 50,
          description: "Optional tip percentage on pre-tax subtotal (0-50).",
        },
        customTipDollars: {
          type: "number",
          minimum: 0,
          maximum: 500,
          description: "Optional custom tip in USD.",
        },
        splitCount: {
          type: "integer",
          minimum: 1,
          maximum: 8,
          description: "Optional number of people splitting the check (1-8).",
        },
        expectedSubtotalCents: {
          type: "integer",
          minimum: 1,
          description: "Exact bill.pricing.subtotalCents read in this turn.",
        },
        expectedVersion: {
          type: "integer",
          minimum: 1,
          description: "Exact bill.version read in this turn.",
        },
      },
      required: [
        "tableNumber",
        "checkCode",
        "payerName",
        "paymentMethod",
        "expectedSubtotalCents",
        "expectedVersion",
      ],
      additionalProperties: false,
    },
    execute: (args) => App.page.payTableBill(args),
  });
}
