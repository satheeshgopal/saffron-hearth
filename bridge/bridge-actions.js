// Cross-site action bridge for Saffron & Hearth.
// When another Open Agentic Web site calls saffron_hearth, the runtime loads this module
// inside a hidden iframe on this origin so peer agents can read our public menu, check
// dinner table availability, and quote online orders without exposing any visitor's session.

import { RestaurantData } from "../js/restaurant-data.js";
import { RestaurantEngine } from "../js/restaurant-engine.js";

const DISH_IDS = RestaurantData.DISH_IDS;
const SEATING_PREFS = ["any", ...RestaurantData.SEATING_ZONES.map((z) => z.id)];
const TIME_SLOTS = RestaurantData.TIME_SLOTS;

// Public read-only data (menu, hours, table schedule, and order quotes) can be read by any peer site.
const EVERY_SITE = ["*"];

function createPublicEngine() {
  return new RestaurantEngine({ persist: false });
}

export function registerActions(actions) {
  actions.register({
    name: "get_restaurant_state",
    description:
      "Read Saffron & Hearth's public menu (dish IDs, prices, ingredients, dietary tags, allergens), hours, seating zones, policies, and today's date. Changes nothing.",
    effect: "read",
    availability: "bridge",
    callerOrigins: EVERY_SITE,
    inputSchema: {
      type: "object",
      properties: {},
      additionalProperties: false,
    },
    execute: () => createPublicEngine().getState({ includeVisitorSession: false }),
  });

  actions.register({
    name: "check_table_availability",
    description:
      "Check publicly available dinner table slots at Saffron & Hearth for a date (YYYY-MM-DD), partySize (1-8), optional time, and optional seatingPreference. Changes nothing.",
    effect: "read",
    availability: "bridge",
    callerOrigins: EVERY_SITE,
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
          description: "Optional dinner time slot (HH:MM).",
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
    execute: (args) => createPublicEngine().checkTableAvailability(args),
  });

  actions.register({
    name: "quote_online_order",
    description:
      "Calculate an itemized online order quote (subtotal, 8.5% tax, $4.50 delivery fee or $0 pickup, optional tip, and total) at Saffron & Hearth. Changes nothing.",
    effect: "read",
    availability: "bridge",
    callerOrigins: EVERY_SITE,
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
          description: "pickup or delivery.",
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
      },
      required: ["items", "fulfillment"],
      additionalProperties: false,
    },
    execute: (args) => createPublicEngine().quoteOnlineOrder(args),
  });
}
