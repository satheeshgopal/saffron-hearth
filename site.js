// Mounts the Open Agentic Web browser runtime inside #agent-app on index.html,
// registers progressive WebMCP tools, and provides clear visitor confirmation dialogs
// for every irreversible restaurant action (book_table, place_online_order, pay_table_bill).

import { App } from "./js/app.js";
import { registerWebMcpTools } from "./js/webmcp-bridge.js";

export class AssistantMount {
  static GREETING =
    "Welcome to Saffron & Hearth. Ask me to show the wood-fired menu with prices and allergens, check availability and book a dinner table, build and place an online pickup or delivery order, or settle an open table check (try demo Table T-04 with code CHK-402) with tax and tip.";

  static DIALOGS = {
    book_table: {
      title: "Confirm your dinner reservation?",
      sentence:
        "Saffron & Hearth will record this table reservation using the details below.",
      confirm: "Book this table",
      decline: "Don't book",
    },
    place_online_order: {
      title: "Place this demo online order?",
      sentence:
        "Saffron & Hearth will submit this online order from your current cart (demo order recorded locally in your browser).",
      confirm: "Place online order",
      decline: "Keep editing cart",
    },
    pay_table_bill: {
      title: "Pay this table check and tip?",
      sentence:
        "Saffron & Hearth will settle this table bill with the charges and tip below using your selected demo payment method.",
      confirm: "Pay table bill",
      decline: "Don't pay yet",
    },
  };

  static async start() {
    const status = document.querySelector("#assistant-status");
    const siteBase = new URL("./", import.meta.url).href;
    try {
      const { boot } = await import("./runtime/index.js");
      const booted = await boot("#agent-app", {
        originUrl: siteBase,
        sandboxWorkerUrl: new URL("runtime/sandbox-worker.js", siteBase).href,
      });
      AssistantMount.engine = booted.engine;
      AssistantMount.defaultReview = booted.engine.onActionConfirm;
      booted.engine.onActionConfirm = AssistantMount.review;
      AssistantMount.defaultConsent = booted.engine.onConsent;
      booted.engine.onConsent = AssistantMount.consent;

      const webmcp = registerWebMcpTools(AssistantMount.review);
      AssistantMount.webmcp = webmcp;

      const needsKey = AssistantMount.needsKey(booted.engine);
      if (status) {
        status.textContent = needsKey
          ? "In-browser runtime ready. Add your own LLM provider API key in AI model settings below to interact here, or point your external AI agent to this URL."
          : webmcp.available
            ? `In-browser agent connected (${webmcp.count} WebMCP tools also active).`
            : "In-browser agent connected to Saffron & Hearth.";
      }
      if (!needsKey) {
        AssistantMount.greet();
      }
      return booted.engine;
    } catch (error) {
      if (status) {
        status.textContent =
          "The in-browser agent runtime could not load. External AI agents can still read ./agent-manifest.json and ./saffron_hearth.network.json directly.";
      }
      console.error("Assistant startup failed", error);
      return null;
    }
  }

  static needsKey(engine) {
    return (
      !engine.mockLLM &&
      !engine.publisherFundedLLM &&
      (!engine.byokKey || engine.byokKey === "demo")
    );
  }

  static greet() {
    const first = document.querySelector("#ns-msgs .ns-msg.bot");
    if (first) {
      first.textContent = AssistantMount.GREETING;
    }
  }

  static async review(items) {
    let confirmed = false;
    const pageOrigin = new URL(document.URL).origin;
    if (items.length > 1) {
      for (const item of items) {
        if (
          item.origin === pageOrigin &&
          Object.hasOwn(AssistantMount.DIALOGS, item.action)
        ) {
          throw new Error(
            `Nothing ran. "${AssistantMount.DIALOGS[item.action].confirm}" needs its own confirmation, so ask the assistant to do that on its own.`,
          );
        }
      }
    }
    const own = items.length === 1 && items[0].origin === pageOrigin;
    if (own && Object.hasOwn(AssistantMount.DIALOGS, items[0].action)) {
      const content = AssistantMount.dialogContent(items[0]);
      if (content.refusal) {
        throw new Error(content.refusal);
      }
      confirmed = await new Promise(
        AssistantMount.openDialog.bind(null, content),
      );
    } else {
      confirmed = await AssistantMount.defaultReview(items);
    }
    AssistantMount.keepFocusInChat();
    return confirmed;
  }

  static async consent(info) {
    const answer = AssistantMount.defaultConsent(info);
    AssistantMount.focusConsentCard();
    const decision = await answer;
    AssistantMount.keepFocusInChat();
    return decision;
  }

  static focusConsentCard() {
    const cards = document.querySelectorAll("#ns-msgs .ns-consent");
    const card = cards[cards.length - 1];
    const title = card ? card.querySelector(".ns-consent-title") : null;
    if (!title) {
      return;
    }
    card.setAttribute("role", "group");
    card.setAttribute("aria-label", title.textContent);
    const active = document.activeElement;
    if (active && active !== document.body && !active.closest("#agent-app")) {
      return;
    }
    title.tabIndex = -1;
    title.focus();
  }

  static dialogContent(item) {
    let details = {};
    try {
      details = AssistantMount.reviewDetails(item.action, item.arguments) || {};
    } catch (error) {
      console.error("Could not add details to the confirmation dialog", error);
    }
    return {
      ...AssistantMount.DIALOGS[item.action],
      details,
      refusal: details.refusal,
      exact: `${item.action} on ${item.origin} (${item.effect})\n${JSON.stringify(item.arguments, null, 2)}`,
    };
  }

  static reviewDetails(action, args) {
    if (action === "book_table") {
      const check = App.page.checkBookTable(args);
      if (!check.ok) {
        return { refusal: check.reason };
      }
      const n = check.normalized;
      const details = {
        "Date & time": `${n.dateLabel} at ${n.time}`,
        "Party size": `${n.partySize} guest(s) (${n.diningDurationMinutes} min seating)`,
        Table: `${n.tableId} — ${n.seatingZoneName}`,
        Guest: n.guestName,
        Email: n.email,
        Phone: n.phone,
      };
      if (n.specialRequests) {
        details["Special requests"] = n.specialRequests;
      }
      return details;
    }

    if (action === "place_online_order") {
      const check = App.page.checkPlaceOnlineOrder(args);
      if (!check.ok) {
        return { refusal: check.reason };
      }
      const n = check.normalized;
      const itemSummary = n.items
        .map((i) => `${i.quantity}x ${i.name} (${i.lineTotal})`)
        .join("; ");
      const details = {
        Fulfillment:
          n.fulfillment === "delivery"
            ? `Delivery to ${n.deliveryAddress}`
            : "Pickup at 418 Ember Lane",
        Items: itemSummary,
        Subtotal: n.pricing.subtotal,
        [`Tax (${n.pricing.taxRate})`]: n.pricing.tax,
        "Delivery fee": n.pricing.deliveryFee,
        Tip: `${n.pricing.tip} (${n.pricing.tipLabel})`,
        Total: n.pricing.total,
        "Estimated ready": `~${n.estimatedReadyMinutes} minutes`,
        Customer: `${n.customerName} (${n.phone})`,
      };
      if (n.notes) {
        details.Notes = n.notes;
      }
      return details;
    }

    if (action === "pay_table_bill") {
      const check = App.page.checkPayTableBill(args);
      if (!check.ok) {
        return { refusal: check.reason };
      }
      const n = check.normalized;
      const itemSummary = n.items
        .map((i) => `${i.quantity}x ${i.name} (${i.lineTotal})`)
        .join("; ");
      const details = {
        Table: `${n.tableNumber} (${n.zone}) — Check ${n.checkCode}`,
        Items: itemSummary,
        Subtotal: n.pricing.subtotal,
        [`Tax (${n.pricing.taxRate})`]: n.pricing.tax,
        Tip: `${n.pricing.tip} (${n.pricing.tipLabel})`,
        "Total charge": n.pricing.total,
        "Payment method": n.paymentMethodLabel,
        "Paid by": n.payerName,
      };
      if (n.pricing.splitCount > 1) {
        details["Bill split"] =
          `${n.pricing.splitCount} ways (${n.pricing.perPerson} per person)`;
      }
      return details;
    }

    return {};
  }

  static openDialog(content, resolve) {
    const dialog = document.createElement("dialog");
    dialog.className = "assistant-review";
    dialog.setAttribute("aria-labelledby", "assistant-review-title");
    const heading = document.createElement("h2");
    heading.id = "assistant-review-title";
    heading.textContent = content.title;
    heading.tabIndex = -1;
    heading.autofocus = true;
    const sentence = document.createElement("p");
    sentence.textContent = content.sentence;
    dialog.append(heading, sentence);

    const exact = document.createElement("details");
    const exactLabel = document.createElement("summary");
    exactLabel.textContent = "Technical details";
    const exactText = document.createElement("pre");
    exactText.textContent = content.exact;
    exact.append(exactLabel, exactText);

    const entries = Object.entries(content.details);
    if (entries.length) {
      const list = document.createElement("dl");
      for (const [label, value] of entries) {
        const term = document.createElement("dt");
        term.textContent = label;
        const description = document.createElement("dd");
        description.textContent = String(value);
        list.append(term, description);
      }
      dialog.append(list);
    } else {
      exact.open = true;
    }

    const confirmButton = document.createElement("button");
    confirmButton.textContent = content.confirm;
    confirmButton.addEventListener(
      "click",
      dialog.close.bind(dialog, "confirm"),
    );
    const declineButton = document.createElement("button");
    declineButton.className = "assistant-decline";
    declineButton.textContent = content.decline;
    declineButton.addEventListener(
      "click",
      dialog.close.bind(dialog, "decline"),
    );
    dialog.addEventListener(
      "close",
      AssistantMount.finishDialog.bind(null, dialog, resolve),
    );
    dialog.append(exact, confirmButton, declineButton);
    document.body.append(dialog);
    dialog.showModal();
  }

  static finishDialog(dialog, resolve) {
    dialog.remove();
    resolve(dialog.returnValue === "confirm");
  }

  static keepFocusInChat() {
    if (
      document.activeElement === document.body ||
      document.activeElement === null
    ) {
      document.querySelector("#ns-input")?.focus();
    }
  }
}

if (typeof window !== "undefined") {
  await AssistantMount.start();
}
