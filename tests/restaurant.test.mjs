import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { RestaurantData } from "../js/restaurant-data.js";
import { RestaurantEngine } from "../js/restaurant-engine.js";
import { App } from "../js/app.js";
import { registerWebMcpTools } from "../js/webmcp-bridge.js";
import { registerActions } from "../site-actions.js";
import { registerActions as registerBridgeActions } from "../bridge/bridge-actions.js";
import { AssistantMount } from "../site.js";
import { ActionRegistry } from "../runtime/actions.js";
import { AgentNetwork } from "../runtime/kernel.js";
import { runAgent } from "../runtime/runner.js";

import { authHeadersForRouter } from "../runtime/llm.js";
import { TraceBus } from "../runtime/trace.js";

const SITE_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const MANIFEST = JSON.parse(fs.readFileSync(path.join(SITE_DIR, "agent-manifest.json"), "utf8"));
const NETWORK_JSON = JSON.parse(
  fs.readFileSync(path.join(SITE_DIR, "saffron_hearth.network.json"), "utf8"),
);
const SCOPE = { base: "http://127.0.0.1:8080/", network: "saffron_hearth" };

function registerInto(registry, registerFn) {
  registerFn({
    register(def) {
      return registry.register(SCOPE, def);
    },
  });
}

// Helper: next Tuesday-Sunday ISO date starting `offsetDays` from today.
function nextOpenDate(offsetDays = 3) {
  const now = new Date();
  const base = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offsetDays);
  if (base.getDay() === 1) {
    base.setDate(base.getDate() + 1);
  }
  return RestaurantData.formatIsoDate(base);
}

// Helper: next Monday ISO date within the 30-day window.
function nextMondayDate() {
  const now = new Date();
  const base = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  while (base.getDay() !== 1) {
    base.setDate(base.getDate() + 1);
  }
  return RestaurantData.formatIsoDate(base);
}

test("public JSON files in data/ stay strictly in sync with RestaurantData", () => {
  const menuFile = JSON.parse(fs.readFileSync(path.join(SITE_DIR, "data/menu.json"), "utf8"));
  const tablesFile = JSON.parse(fs.readFileSync(path.join(SITE_DIR, "data/tables.json"), "utf8"));
  const checksFile = JSON.parse(
    fs.readFileSync(path.join(SITE_DIR, "data/active-tables.json"), "utf8"),
  );

  assert.deepEqual(menuFile.restaurant, RestaurantData.RESTAURANT);
  assert.deepEqual(menuFile.menu, RestaurantData.MENU);
  assert.deepEqual(tablesFile.seatingZones, RestaurantData.SEATING_ZONES);
  assert.deepEqual(tablesFile.timeSlots, RestaurantData.TIME_SLOTS);
  assert.deepEqual(tablesFile.tables, RestaurantData.TABLES);
  assert.deepEqual(checksFile.checks, RestaurantData.SEEDED_CHECKS);
});

test("every manifest agentTool is registered as local-only and bridge shares public reads", () => {
  const localReg = new ActionRegistry("http://127.0.0.1:8080");
  registerInto(localReg, registerActions);
  const localEntries = localReg.catalog(SCOPE);
  const localNames = new Set(localEntries.map((e) => e.name));

  for (const toolName of MANIFEST.actions.agentTools) {
    assert.ok(localNames.has(toolName), `Missing registered action: ${toolName}`);
    const entry = localEntries.find((e) => e.name === toolName);
    assert.equal(entry.availability, "local-only");
  }

  const bridgeReg = new ActionRegistry("http://127.0.0.1:8080");
  registerInto(bridgeReg, registerBridgeActions);
  const bridgeEntries = [...bridgeReg.entries.values()];
  assert.deepEqual(
    bridgeEntries.map((e) => e.name).sort(),
    ["check_table_availability", "get_restaurant_state", "quote_online_order"],
  );
  for (const entry of bridgeEntries) {
    assert.equal(entry.effect, "read");
    assert.equal(entry.availability, "bridge");
    assert.deepEqual(entry.callerOrigins, ["*"]);
  }
});

test("privacy: getState omits other guests' reservations and lookUpReservation rejects near misses", () => {
  const engine = new RestaurantEngine({ persist: false });
  const date = nextOpenDate(4);
  const booked = engine.bookTable({
    date,
    time: "18:30",
    partySize: 2,
    seatingPreference: "patio",
    guestName: "Priya Narayanan",
    email: "priya.n@example.com",
    phone: "+1-415-555-0199",
    specialRequests: "Severe peanut allergy",
  });
  assert.equal(booked.ok, true);

  const stateJson = JSON.stringify(engine.getState({ includeVisitorSession: true }));
  assert.equal(stateJson.includes("Priya"), false);
  assert.equal(stateJson.includes("priya.n@example.com"), false);
  assert.equal(stateJson.includes("Severe peanut allergy"), false);
  assert.equal(stateJson.includes("Meera Patel"), false);
  assert.equal(stateJson.includes("meera.patel@example.com"), false);

  // Prefix of last name must fail.
  const badLookup = engine.lookUpReservation({
    confirmationCode: booked.reservation.confirmationCode,
    lastName: "Nara",
  });
  assert.equal(badLookup.ok, false);

  const goodLookup = engine.lookUpReservation({
    confirmationCode: booked.reservation.confirmationCode,
    lastName: "Narayanan",
  });
  assert.equal(goodLookup.ok, true);
  assert.equal(goodLookup.reservation.guestName, "Priya Narayanan");
});

test("table availability and reservations enforce Mondays, capacity, validation, and dialog details", () => {
  App.page = new RestaurantEngine({ persist: false });
  const monday = nextMondayDate();
  assert.equal(
    App.page.checkTableAvailability({ date: monday, partySize: 2 }).ok,
    false,
  );

  const openDay = nextOpenDate(5);
  const avail = App.page.checkTableAvailability({
    date: openDay,
    partySize: 6,
    time: "19:30",
    seatingPreference: "private_alcove",
  });
  assert.equal(avail.ok, true);
  assert.equal(avail.requestedSlotAvailable, true);
  assert.equal(avail.diningDurationMinutes, 120);

  // Confirmation dialog check refuses bad email before opening a dialog.
  const badDialog = AssistantMount.dialogContent({
    action: "book_table",
    origin: "http://127.0.0.1:8080",
    effect: "irreversible",
    arguments: {
      date: openDay,
      time: "19:30",
      partySize: 6,
      seatingPreference: "private_alcove",
      guestName: "Maya Chen",
      email: "not-an-email",
      phone: "+1-415-555-0177",
    },
  });
  assert.ok(badDialog.refusal);

  // Valid booking dialog content matches normalized details.
  const validArgs = {
    date: openDay,
    time: "19:30",
    partySize: 6,
    seatingPreference: "private_alcove",
    guestName: "  Maya Chen  ",
    email: "maya.chen@example.com",
    phone: "+1-415-555-0177",
    specialRequests: "Birthday dessert candle",
  };
  const goodDialog = AssistantMount.dialogContent({
    action: "book_table",
    origin: "http://127.0.0.1:8080",
    effect: "irreversible",
    arguments: validArgs,
  });
  assert.equal(goodDialog.refusal, undefined);
  assert.equal(goodDialog.details.Guest, "Maya Chen");
  assert.match(goodDialog.details.Table, /T-12/);

  const res = App.page.bookTable(validArgs);
  assert.equal(res.ok, true);
  assert.equal(res.reservation.tableId, "T-12");

  // Second booking for the same only private_alcove table at same slot must fail.
  const conflict = App.page.bookTable(validArgs);
  assert.equal(conflict.ok, false);
});

test("online ordering: quote, cart updates, version locking, tax, delivery fee, and tip math", () => {
  App.page = new RestaurantEngine({ persist: false });

  // Quote: 1x lamb_shank ($38.00) + 2x saffron_flatbread ($28.00) = $66.00 subtotal
  // Tax 8.5%: Math.round(6600 * 0.085) = 561 ($5.61)
  // Delivery fee: $4.50 (450)
  // 20% tip on subtotal: Math.round(6600 * 20 / 100) = 1320 ($13.20)
  // Total = 6600 + 561 + 450 + 1320 = 8931 ($89.31)
  const quote = App.page.quoteOnlineOrder({
    items: [
      { dishId: "lamb_shank", quantity: 1 },
      { dishId: "saffron_flatbread", quantity: 2 },
    ],
    fulfillment: "delivery",
    tipPercent: 20,
  });
  assert.equal(quote.ok, true);
  assert.equal(quote.pricing.subtotal, "$66.00");
  assert.equal(quote.pricing.tax, "$5.61");
  assert.equal(quote.pricing.deliveryFee, "$4.50");
  assert.equal(quote.pricing.tip, "$13.20");
  assert.equal(quote.pricing.total, "$89.31");

  // Update cart atomically.
  const added = App.page.updateOnlineCart({
    mode: "add",
    items: [
      { dishId: "lamb_shank", quantity: 1 },
      { dishId: "saffron_flatbread", quantity: 2 },
    ],
  });
  assert.equal(added.ok, true);
  assert.equal(added.cart.cartVersion, 2);

  // Stale expectedCartVersion must be refused without mutating cart.
  const stale = App.page.placeOnlineOrder({
    fulfillment: "delivery",
    customerName: "Arjun Rao",
    phone: "+1-415-555-0133",
    deliveryAddress: "742 Valencia St, San Francisco",
    tipPercent: 20,
    expectedCartVersion: 1,
  });
  assert.equal(stale.ok, false);
  assert.equal(App.page.getCartSummary().itemCount, 3);

  // Delivery without address must fail.
  const noAddr = App.page.placeOnlineOrder({
    fulfillment: "delivery",
    customerName: "Arjun Rao",
    phone: "+1-415-555-0133",
    expectedCartVersion: 2,
  });
  assert.equal(noAddr.ok, false);

  // Dialog content matches exact math.
  const dialog = AssistantMount.dialogContent({
    action: "place_online_order",
    origin: "http://127.0.0.1:8080",
    effect: "irreversible",
    arguments: {
      fulfillment: "delivery",
      customerName: "Arjun Rao",
      phone: "+1-415-555-0133",
      deliveryAddress: "742 Valencia St, San Francisco",
      tipPercent: 20,
      expectedCartVersion: 2,
    },
  });
  assert.equal(dialog.refusal, undefined);
  assert.equal(dialog.details.Total, "$89.31");

  // Place order succeeds and clears cart.
  const placed = App.page.placeOnlineOrder({
    fulfillment: "delivery",
    customerName: "Arjun Rao",
    phone: "+1-415-555-0133",
    deliveryAddress: "742 Valencia St, San Francisco",
    tipPercent: 20,
    expectedCartVersion: 2,
  });
  assert.equal(placed.ok, true);
  assert.equal(placed.order.pricing.total, "$89.31");
  assert.equal(App.page.getCartSummary().itemCount, 0);
  assert.equal(App.page.cartVersion, 3);
});

test("table bill lookup, custom/percent tip, bill split, and demo settlement", () => {
  App.page = new RestaurantEngine({ persist: false });

  // Table T-04 / CHK-402 items:
  // 1800 + 1400 + 3800 + 3600 + 2*1100 = 12800 ($128.00)
  // Tax 8.5%: Math.round(12800 * 0.085) = 1088 ($10.88)
  // 20% tip: Math.round(12800 * 20 / 100) = 2560 ($25.60)
  // Total = 12800 + 1088 + 2560 = 16448 ($164.48)
  // Split 2 ways = $82.24
  const looked = App.page.lookUpTableBill({
    tableNumber: "T-04",
    checkCode: "CHK-402",
    tipPercent: 20,
    splitCount: 2,
  });
  assert.equal(looked.ok, true);
  assert.equal(looked.bill.pricing.subtotal, "$128.00");
  assert.equal(looked.bill.pricing.tax, "$10.88");
  assert.equal(looked.bill.pricing.tip, "$25.60");
  assert.equal(looked.bill.pricing.total, "$164.48");
  assert.equal(looked.bill.pricing.perPerson, "$82.24");

  // Both tipPercent and customTipDollars must be rejected.
  const dualTip = App.page.payTableBill({
    tableNumber: "T-04",
    checkCode: "CHK-402",
    payerName: "Maya Chen",
    paymentMethod: "apple_pay_demo",
    tipPercent: 20,
    customTipDollars: 25,
    expectedSubtotalCents: 12800,
    expectedVersion: 1,
  });
  assert.equal(dualTip.ok, false);

  // Dialog details check.
  const payArgs = {
    tableNumber: "T-04",
    checkCode: "CHK-402",
    payerName: "Maya Chen",
    paymentMethod: "apple_pay_demo",
    tipPercent: 20,
    splitCount: 2,
    expectedSubtotalCents: 12800,
    expectedVersion: 1,
  };
  const dialog = AssistantMount.dialogContent({
    action: "pay_table_bill",
    origin: "http://127.0.0.1:8080",
    effect: "irreversible",
    arguments: payArgs,
  });
  assert.equal(dialog.refusal, undefined);
  assert.equal(dialog.details["Total charge"], "$164.48");
  assert.match(dialog.details["Bill split"], /\$82\.24/);

  const paid = App.page.payTableBill(payArgs);
  assert.equal(paid.ok, true);
  assert.equal(paid.receipt.status, "paid_demo");
  assert.equal(paid.receipt.pricing.total, "$164.48");

  // Paying the same check a second time must be refused.
  const doublePay = App.page.payTableBill(payArgs);
  assert.equal(doublePay.ok, false);
});

test("progressive WebMCP bridge registers all 9 tools and enforces confirmation on irreversible tools", async () => {
  App.page = new RestaurantEngine({ persist: false });
  const registered = [];
  const prevNavigator = Object.getOwnPropertyDescriptor(globalThis, "navigator");
  Object.defineProperty(globalThis, "navigator", {
    configurable: true,
    value: {
      modelContext: {
        registerTool(tool) {
          registered.push(tool);
        },
      },
    },
  });

  try {
    let confirmCalled = 0;
    const result = registerWebMcpTools(async () => {
      confirmCalled += 1;
      return false; // Visitor declines.
    });
    assert.equal(result.available, true);
    assert.equal(result.count, 9);
    assert.equal(registered.length, 9);

    const payTool = registered.find((t) => t.name === "saffron_hearth_pay_table_bill");
    assert.ok(payTool);
    const declined = await payTool.execute({
      tableNumber: "T-04",
      checkCode: "CHK-402",
      payerName: "Maya Chen",
      paymentMethod: "apple_pay_demo",
      expectedSubtotalCents: 12800,
      expectedVersion: 1,
    });
    assert.equal(confirmCalled, 1);
    assert.equal(declined.ok, false);
    assert.equal(declined.status, "cancelled");
    assert.equal(App.page.lookUpTableBill({ tableNumber: "T-04", checkCode: "CHK-402" }).bill.status, "open");
  } finally {
    if (prevNavigator) {
      Object.defineProperty(globalThis, "navigator", prevNavigator);
    }
  }
});

test("scripted model runs maitre_d via runtime/runner.js, calls website_get_restaurant_state, and stays under 16k prompt budget", async () => {
  App.page = new RestaurantEngine({ persist: false });
  const network = new AgentNetwork(NETWORK_JSON, "saffron_hearth");
  const actionRegistry = new ActionRegistry("http://127.0.0.1:8080");
  registerInto(actionRegistry, registerActions);

  const capturedCalls = [];
  let step = 0;
  const scriptedLlm = {
    async chat({ messages, tools }) {
      const systemLen = messages
        .filter((m) => m.role === "system")
        .reduce((sum, m) => sum + (m.content?.length || 0), 0);
      const toolsLen = JSON.stringify(tools || []).length;
      capturedCalls.push({
        systemLen,
        toolsLen,
        totalLen: systemLen + toolsLen,
        toolNames: (tools || []).map((t) => t.function.name),
      });

      step += 1;
      if (step === 1) {
        return {
          content: "",
          toolCalls: [
            {
              id: "call_1",
              type: "function",
              function: { name: "website_get_restaurant_state", arguments: "{}" },
            },
          ],
          usage: { prompt_tokens: 100, completion_tokens: 20, total_tokens: 120 },
        };
      }
      const toolMsg = messages.find((m) => m.role === "tool");
      const parsed = JSON.parse(toolMsg.content);
      assert.equal(parsed.status, "succeeded");
      assert.equal(parsed.result.menu.length, 12);
      return {
        content: `Saffron & Hearth offers ${parsed.result.menu.length} wood-fired dishes including Charred Heirloom Tomato & Burrata ($18.00).`,
        toolCalls: [],
        usage: { prompt_tokens: 200, completion_tokens: 30, total_tokens: 230 },
      };
    },
  };

  const ctx = {
    network,
    manifest: MANIFEST,
    llm: scriptedLlm,
    trace: new TraceBus(),
    actions: actionRegistry,
    base: SCOPE.base,
    baseOrigin: SCOPE.base,
    displayOrigin: "127.0.0.1:8080",
    isTop: true,
    frontMan: "maitre_d",
    history: [],
    slyData: {},
    invocation: "test-inv-1",
    confirmWebsiteActions: async () => false,
    composition: { maxDepth: 4, maxCalls: 20, calls: 0, maxRemoteCalls: 4, remoteCalls: 0, deadlineMs: Date.now() + 60000 },
  };

  const result = await runAgent(ctx, "maitre_d", "Show me the menu.");

  assert.match(result.text, /12 wood-fired dishes/);
  assert.ok(capturedCalls.length >= 2);
  // Ensure front agent does NOT receive irreversible tools directly (separation of permissions).
  assert.equal(capturedCalls[0].toolNames.includes("website_book_table"), false);
  assert.equal(capturedCalls[0].toolNames.includes("website_place_online_order"), false);
  assert.equal(capturedCalls[0].toolNames.includes("website_pay_table_bill"), false);
  // Prompt + tool definitions must stay under the 16,000-character call budget.
  for (const call of capturedCalls) {
    assert.ok(
      call.totalLen < 16000,
      `Prompt + tool schema size ${call.totalLen} exceeds 16,000 char budget`,
    );
  }
});

test("authHeadersForRouter sends x-goog-api-key for Google Gemini endpoints", () => {
  assert.deepEqual(
    authHeadersForRouter("https://generativelanguage.googleapis.com/v1beta", "AQ.test-key"),
    { "x-goog-api-key": "AQ.test-key" },
  );
  assert.deepEqual(
    authHeadersForRouter("https://generativelanguage.googleapis.com/v1beta/openai", "AIzaTestKey"),
    { "x-goog-api-key": "AIzaTestKey", Authorization: "Bearer AIzaTestKey" },
  );
  assert.deepEqual(
    authHeadersForRouter("https://api.otari.ai/api/v1", "otk_test"),
    { Authorization: "Bearer otk_test" },
  );
  assert.deepEqual(
    authHeadersForRouter("https://generativelanguage.googleapis.com/v1beta/openai", ""),
    {},
  );
});

