# Saffron & Hearth — Open Agentic Restaurant Website

**Saffron & Hearth** is an agent-only restaurant website built on the [Worldwide Agentic Web MVP Specification (Profile 0.3)](https://github.com/cognizant-ai-labs/agentic-web/blob/main/docs/worldwide_agentic_web_mvp_spec.md) for the [Open Agentic Web Challenge](https://cognizant-agenticweb.devpost.com).

## Vision

Human visitors see only **one clean page**: an instruction to enter the URL into their AI agent, a photography gallery of six wood-fired dishes, and zero traditional restaurant buttons, menus, booking forms, or checkout forms.

Everything a diner does — browsing dishes, prices, and allergens; checking availability and booking a table; building and placing an online pickup or delivery order; and looking up and paying an open dine-in table check with tax, tips, and bill splitting — happens exclusively through AI agents reading our public JSON network and tools:

1. **External AI Agents & Peer Agent Sites**: Fetch `agent-manifest.json`, `saffron_hearth.network.json`, `data/menu.json`, `data/tables.json`, and `data/active-tables.json` (all CORS-enabled), or call our shared read actions cross-origin via `bridge/action-bridge.html`.
2. **WebMCP-Capable Browsers**: Automatically discovers all 9 restaurant tools registered on `navigator.modelContext` (`js/webmcp-bridge.js`).
3. **In-Browser Runtime (BYOK)**: Visitors can also run the three-agent Neuro SAN network directly in the browser on the same page using their own LLM provider and API key via **⚙ AI model settings** (supports Otari, OpenRouter, OpenAI, Google AI Studio / Gemini, Anthropic, Groq, and custom OpenAI-compatible endpoints).

## Multi-Agent Network (`saffron_hearth`)

Defined declaratively in `saffron_hearth.hocon` and compiled into `saffron_hearth.network.json`:

| Agent | Role | Tools |
| --- | --- | --- |
| `maitre_d` (front agent) | Presents the menu, checks table slots, quotes online orders, updates the online cart, looks up reservations and table bills, and delegates commitments | `website_get_restaurant_state`, `website_check_table_availability`, `website_look_up_reservation`, `website_quote_online_order`, `website_update_online_cart`, `website_look_up_table_bill`, `reservations_desk`, `orders_and_billing_desk` |
| `reservations_desk` | Validates and commits dinner table reservations | `website_check_table_availability`, `website_look_up_reservation`, `website_book_table` *(irreversible)* |
| `orders_and_billing_desk` | Validates cart/check versions and commits online orders and table bill payments with tips | `website_get_restaurant_state`, `website_look_up_table_bill`, `website_place_online_order` *(irreversible)*, `website_pay_table_bill` *(irreversible)* |

All irreversible operations (`book_table`, `place_online_order`, `pay_table_bill`) are isolated on specialist desks and require an explicit visitor browser confirmation dialog showing exact itemized details, tax (8.5%), delivery fees, tips, and per-person splits before running.

## Demo Table Checks for Testing Payments & Tips

- **Table `T-04` · Check `CHK-402`** — 2 guests, Main Dining Room ($128.00 subtotal)
- **Table `T-07` · Check `CHK-709`** — 2 guests, Courtyard Patio ($80.00 subtotal)
- **Table `T-12` · Check `CHK-125`** — 4 guests, Saffron Alcove ($272.00 subtotal)

Payments use simulated tokenized demo methods (`apple_pay_demo`, `google_pay_demo`, `card_on_file_demo`, `upi_demo`) recorded locally in the browser; raw payment card numbers are never requested or accepted.

## Running Locally & Testing

Requires Node.js 22+:

```bash
# Serve with required CORS headers on public JSON artifacts
node serve.mjs --port 8080

# Run unit & runtime tests
node --test "tests/*.test.mjs"
```

## Static Hosting & CORS Headers

Deploy the folder as-is to any HTTPS static host (Cloudflare Pages, Netlify, Vercel, or GitHub Pages). Ready-to-use CORS configs are included in `_headers` (Cloudflare Pages / Netlify) and `vercel.json` (Vercel), exposing `Access-Control-Allow-Origin: *` on:

- `agent-manifest.json`
- `saffron_hearth.network.json`
- `links.json`
- `agent-mcp.json`
- `.well-known/nsdeploy.json`, `.well-known/nsdeploy-agent.json`
- `data/menu.json`, `data/tables.json`, `data/active-tables.json`
- `bridge/agent-manifest.json`
