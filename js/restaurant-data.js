// Canonical structured restaurant data for Saffron & Hearth.
// Mirrors /data/menu.json, /data/tables.json, and /data/active-tables.json
// (verified for byte-equivalent parity in tests/restaurant.test.mjs).

export class RestaurantData {
  static RESTAURANT = {
    name: "Saffron & Hearth",
    tagline: "Wood-Fired Contemporary Kitchen — Agent-Only Open Web Edition",
    cuisine: "Wood-Fired Indian-Mediterranean",
    address: "418 Ember Lane, Arts District, San Francisco, CA 94107",
    phone: "+1 (415) 555-0194",
    hours: {
      dinner: "Tue–Sun, 5:00 PM – 10:30 PM",
      onlineOrdering: "Tue–Sun, 4:30 PM – 9:45 PM",
      closed: "Mondays",
    },
    currency: "USD",
    pricingRules: {
      taxRate: 0.085,
      taxRateLabel: "8.5%",
      deliveryFeeCents: 450,
      deliveryFee: "$4.50",
      pickupFeeCents: 0,
      pickupFee: "$0.00",
      suggestedTipPercents: [15, 18, 20, 25],
      maxTipPercent: 50,
      maxCustomTipCents: 50000,
    },
    policies: {
      reservationWindowDays: 30,
      maxPartySize: 8,
      diningDurationMinutes: {
        smallParty: 90,
        largeParty: 120,
      },
      paymentNotice:
        "Demo settlement only. Tokenized payment methods (Apple Pay, Google Pay, Card on File, UPI) are simulated locally in the browser; never provide real credit card numbers or CVV codes.",
      notSupported: [
        "Real payment card processing or storing credit card numbers",
        "Promo codes, coupons, or gift cards",
        "Live GPS courier tracking",
        "Modifying an existing reservation or online order after placement",
        "Private buyouts for parties larger than 8 (call +1 (415) 555-0194)",
      ],
    },
  };

  static MENU = [
    {
      id: "charred_burrata",
      name: "Charred Heirloom Tomato & Burrata",
      category: "Starters",
      priceCents: 1800,
      price: "$18.00",
      description:
        "Blistered wood-fired heirloom tomatoes, artisan burrata, emerald basil oil, roasted pistachio dukkah, and hearth-grilled sourdough.",
      ingredients: [
        "burrata",
        "heirloom tomatoes",
        "basil oil",
        "pistachio dukkah",
        "sourdough bread",
        "flaky sea salt",
      ],
      dietary: ["vegetarian"],
      allergens: ["dairy", "tree nuts", "gluten"],
      spiceLevel: "mild",
      prepMinutes: 10,
      availableForOnlineOrder: true,
      image: "./img/charred-burrata.jpg",
    },
    {
      id: "smoked_eggplant",
      name: "Wood-Smoked Eggplant Mezzeh",
      category: "Starters",
      priceCents: 1500,
      price: "$15.00",
      description:
        "Whole hearth-roasted eggplant with whipped tahini yogurt, pomegranate jewels, crispy spiced chickpeas, za'atar, and cold-pressed olive oil.",
      ingredients: [
        "eggplant",
        "tahini",
        "greek yogurt",
        "pomegranate",
        "chickpeas",
        "za'atar",
        "olive oil",
      ],
      dietary: ["vegetarian", "gluten-free"],
      allergens: ["dairy", "sesame"],
      spiceLevel: "mild",
      prepMinutes: 12,
      availableForOnlineOrder: true,
      image: "./img/smoked-eggplant.jpg",
    },
    {
      id: "saffron_flatbread",
      name: "Saffron Shallot Wood-Fired Flatbread",
      category: "Starters",
      priceCents: 1400,
      price: "$14.00",
      description:
        "Blistered naturally leavened sourdough flatbread brushed with saffron garlic butter, caramelized shallots, rosemary, and shaved aged sheep cheese.",
      ingredients: [
        "sourdough",
        "saffron butter",
        "garlic",
        "shallots",
        "rosemary",
        "aged sheep cheese",
      ],
      dietary: ["vegetarian"],
      allergens: ["gluten", "dairy"],
      spiceLevel: "none",
      prepMinutes: 10,
      availableForOnlineOrder: true,
      image: "./img/saffron-flatbread.jpg",
    },
    {
      id: "spiced_cauliflower",
      name: "Ember-Roasted Kashmiri Cauliflower",
      category: "Starters",
      priceCents: 1600,
      price: "$16.00",
      description:
        "Charred cauliflower florets glazed with Kashmiri chili, tamarind reduction, toasted sesame, and herb coconut crema.",
      ingredients: [
        "cauliflower",
        "kashmiri chili",
        "tamarind",
        "sesame seeds",
        "coconut crema",
        "cilantro",
      ],
      dietary: ["vegan", "vegetarian", "gluten-free", "dairy-free"],
      allergens: ["sesame"],
      spiceLevel: "medium",
      prepMinutes: 14,
      availableForOnlineOrder: true,
      image: null,
    },
    {
      id: "lamb_shank",
      name: "Saffron & Pomegranate Braised Lamb Shank",
      category: "Wood-Fired Mains",
      priceCents: 3800,
      price: "$38.00",
      description:
        "Eight-hour slow-braised lamb shank finished in the wood hearth with pomegranate molasses jus, toasted pine nuts, and fresh thyme.",
      ingredients: [
        "lamb shank",
        "saffron",
        "pomegranate molasses",
        "pine nuts",
        "thyme",
        "aromatic mirepoix",
      ],
      dietary: ["gluten-free", "dairy-free"],
      allergens: ["tree nuts"],
      spiceLevel: "mild",
      prepMinutes: 22,
      availableForOnlineOrder: true,
      image: "./img/lamb-shank.jpg",
    },
    {
      id: "hearth_seabass",
      name: "Hearth-Roasted Mediterranean Sea Bass",
      category: "Wood-Fired Mains",
      priceCents: 3600,
      price: "$36.00",
      description:
        "Crispy-skin line-caught sea bass fillet in golden saffron fennel broth with charred lemon and wilted heirloom greens.",
      ingredients: [
        "mediterranean sea bass",
        "saffron",
        "fennel",
        "charred lemon",
        "swiss chard",
        "olive oil",
      ],
      dietary: ["gluten-free", "dairy-free"],
      allergens: ["fish"],
      spiceLevel: "mild",
      prepMinutes: 18,
      availableForOnlineOrder: true,
      image: "./img/hearth-seabass.jpg",
    },
    {
      id: "paneer_tagine",
      name: "Charred Paneer & Apricot Hearth Tagine",
      category: "Wood-Fired Mains",
      priceCents: 2700,
      price: "$27.00",
      description:
        "House-pressed paneer seared over white oak, simmered with spiced tomato-almond gravy, roasted apricots, and crispy curry leaves.",
      ingredients: [
        "paneer",
        "tomatoes",
        "almonds",
        "apricots",
        "garam masala",
        "curry leaves",
      ],
      dietary: ["vegetarian", "gluten-free"],
      allergens: ["dairy", "tree nuts"],
      spiceLevel: "medium",
      prepMinutes: 18,
      availableForOnlineOrder: true,
      image: null,
    },
    {
      id: "black_lentil_bowl",
      name: "24-Hour Hearth Black Lentil & Mushroom Stew",
      category: "Wood-Fired Mains",
      priceCents: 2500,
      price: "$25.00",
      description:
        "Overnight ember-simmered black urad lentils with roasted maitake mushrooms, ginger, smoked olive oil, and basmati rice.",
      ingredients: [
        "black lentils",
        "maitake mushrooms",
        "ginger",
        "tomato",
        "olive oil",
        "aged basmati rice",
      ],
      dietary: ["vegan", "vegetarian", "gluten-free", "dairy-free"],
      allergens: [],
      spiceLevel: "mild",
      prepMinutes: 16,
      availableForOnlineOrder: true,
      image: null,
    },
    {
      id: "saffron_pilaf",
      name: "Jeweled Saffron Basmati Pilaf",
      category: "Sides",
      priceCents: 900,
      price: "$9.00",
      description:
        "Aged long-grain basmati steamed with saffron threads, barberries, and crisp fried shallots.",
      ingredients: [
        "basmati rice",
        "saffron",
        "barberries",
        "shallots",
        "olive oil",
      ],
      dietary: ["vegan", "vegetarian", "gluten-free", "dairy-free"],
      allergens: [],
      spiceLevel: "none",
      prepMinutes: 8,
      availableForOnlineOrder: true,
      image: null,
    },
    {
      id: "pistachio_kulfi",
      name: "Cardamom Pistachio Kulfi Semifreddo",
      category: "Desserts",
      priceCents: 1300,
      price: "$13.00",
      description:
        "Slow-reduced cardamom cream kulfi finished with crushed Bronte pistachios, dried damask rose petals, and warm saffron honey.",
      ingredients: [
        "reduced milk",
        "green cardamom",
        "bronte pistachios",
        "rose petals",
        "saffron honey",
      ],
      dietary: ["vegetarian", "gluten-free"],
      allergens: ["dairy", "tree nuts"],
      spiceLevel: "none",
      prepMinutes: 6,
      availableForOnlineOrder: true,
      image: "./img/pistachio-kulfi.jpg",
    },
    {
      id: "saffron_negroni_zero",
      name: "Smoked Saffron & Blood Orange Spritz (Zero-Proof)",
      category: "Beverages",
      priceCents: 1100,
      price: "$11.00",
      description:
        "Botanical bitter citrus aperitif infused with saffron, charred blood orange, and sparkling spring water.",
      ingredients: [
        "blood orange",
        "saffron infusion",
        "botanical bitters",
        "sparkling water",
      ],
      dietary: ["vegan", "vegetarian", "gluten-free", "dairy-free"],
      allergens: [],
      spiceLevel: "none",
      prepMinutes: 4,
      availableForOnlineOrder: true,
      image: null,
    },
    {
      id: "cardamom_cold_brew",
      name: "Cardamom & Jaggery Espresso Tonic",
      category: "Beverages",
      priceCents: 800,
      price: "$8.00",
      description:
        "Single-origin espresso shaken over ice with green cardamom jaggery syrup and dry botanical tonic.",
      ingredients: ["espresso", "green cardamom", "jaggery", "tonic water"],
      dietary: ["vegan", "vegetarian", "gluten-free", "dairy-free"],
      allergens: [],
      spiceLevel: "none",
      prepMinutes: 4,
      availableForOnlineOrder: true,
      image: null,
    },
  ];

  static DISH_IDS = RestaurantData.MENU.map((item) => item.id);

  static SEATING_ZONES = [
    {
      id: "indoor",
      name: "Main Dining Room",
      description: "Warm candlelit banquettes and linen-dressed walnut tables.",
    },
    {
      id: "hearth_counter",
      name: "Wood-Fired Hearth Counter",
      description: "Front-row seats facing the live oak hearth and open kitchen.",
    },
    {
      id: "patio",
      name: "Courtyard Patio",
      description: "Heated olive-tree garden patio under string lanterns.",
    },
    {
      id: "private_alcove",
      name: "Saffron Alcove",
      description: "Semi-private vaulted dining table for groups of 5 to 8.",
    },
  ];

  static TIME_SLOTS = [
    "17:00",
    "17:30",
    "18:00",
    "18:30",
    "19:00",
    "19:30",
    "20:00",
    "20:30",
    "21:00",
    "21:30",
  ];

  static TABLES = [
    { id: "T-01", zone: "hearth_counter", minGuests: 1, maxGuests: 2 },
    { id: "T-02", zone: "hearth_counter", minGuests: 1, maxGuests: 2 },
    { id: "T-03", zone: "indoor", minGuests: 2, maxGuests: 4 },
    { id: "T-04", zone: "indoor", minGuests: 2, maxGuests: 4 },
    { id: "T-05", zone: "indoor", minGuests: 2, maxGuests: 4 },
    { id: "T-06", zone: "patio", minGuests: 2, maxGuests: 4 },
    { id: "T-07", zone: "patio", minGuests: 2, maxGuests: 4 },
    { id: "T-08", zone: "indoor", minGuests: 4, maxGuests: 6 },
    { id: "T-09", zone: "patio", minGuests: 4, maxGuests: 6 },
    { id: "T-12", zone: "private_alcove", minGuests: 5, maxGuests: 8 },
  ];

  static PAYMENT_METHODS = {
    apple_pay_demo: "Apple Pay (Demo Token)",
    google_pay_demo: "Google Pay (Demo Token)",
    card_on_file_demo: "Card on File (Demo Token)",
    upi_demo: "UPI Instant Pay (Demo Token)",
  };

  static SEEDED_CHECKS = [
    {
      tableNumber: "T-04",
      checkCode: "CHK-402",
      zone: "Main Dining Room",
      guests: 2,
      openedAt: "19:05",
      status: "open",
      items: [
        { dishId: "charred_burrata", name: "Charred Heirloom Tomato & Burrata", quantity: 1, unitPriceCents: 1800 },
        { dishId: "saffron_flatbread", name: "Saffron Shallot Wood-Fired Flatbread", quantity: 1, unitPriceCents: 1400 },
        { dishId: "lamb_shank", name: "Saffron & Pomegranate Braised Lamb Shank", quantity: 1, unitPriceCents: 3800 },
        { dishId: "hearth_seabass", name: "Hearth-Roasted Mediterranean Sea Bass", quantity: 1, unitPriceCents: 3600 },
        { dishId: "saffron_negroni_zero", name: "Smoked Saffron & Blood Orange Spritz (Zero-Proof)", quantity: 2, unitPriceCents: 1100 },
      ],
    },
    {
      tableNumber: "T-07",
      checkCode: "CHK-709",
      zone: "Courtyard Patio",
      guests: 2,
      openedAt: "19:30",
      status: "open",
      items: [
        { dishId: "smoked_eggplant", name: "Wood-Smoked Eggplant Mezzeh", quantity: 1, unitPriceCents: 1500 },
        { dishId: "paneer_tagine", name: "Charred Paneer & Apricot Hearth Tagine", quantity: 1, unitPriceCents: 2700 },
        { dishId: "black_lentil_bowl", name: "24-Hour Hearth Black Lentil & Mushroom Stew", quantity: 1, unitPriceCents: 2500 },
        { dishId: "pistachio_kulfi", name: "Cardamom Pistachio Kulfi Semifreddo", quantity: 1, unitPriceCents: 1300 },
      ],
    },
    {
      tableNumber: "T-12",
      checkCode: "CHK-125",
      zone: "Saffron Alcove",
      guests: 4,
      openedAt: "18:45",
      status: "open",
      items: [
        { dishId: "charred_burrata", name: "Charred Heirloom Tomato & Burrata", quantity: 2, unitPriceCents: 1800 },
        { dishId: "spiced_cauliflower", name: "Ember-Roasted Kashmiri Cauliflower", quantity: 1, unitPriceCents: 1600 },
        { dishId: "lamb_shank", name: "Saffron & Pomegranate Braised Lamb Shank", quantity: 2, unitPriceCents: 3800 },
        { dishId: "hearth_seabass", name: "Hearth-Roasted Mediterranean Sea Bass", quantity: 2, unitPriceCents: 3600 },
        { dishId: "saffron_pilaf", name: "Jeweled Saffron Basmati Pilaf", quantity: 2, unitPriceCents: 900 },
        { dishId: "pistachio_kulfi", name: "Cardamom Pistachio Kulfi Semifreddo", quantity: 2, unitPriceCents: 1300 },
        { dishId: "cardamom_cold_brew", name: "Cardamom & Jaggery Espresso Tonic", quantity: 4, unitPriceCents: 800 },
      ],
    },
  ];

  static DEMO_CHECK_DIRECTORY = [
    { tableNumber: "T-04", checkCode: "CHK-402", note: "Demo open dinner check (2 guests, Main Dining Room)" },
    { tableNumber: "T-07", checkCode: "CHK-709", note: "Demo open dinner check (2 guests, Courtyard Patio)" },
    { tableNumber: "T-12", checkCode: "CHK-125", note: "Demo open dinner check (4 guests, Saffron Alcove)" },
  ];

  static formatCents(cents) {
    const sign = cents < 0 ? "-" : "";
    const abs = Math.abs(Math.round(cents));
    return `${sign}$${(abs / 100).toFixed(2)}`;
  }

  static menuById(id) {
    return RestaurantData.MENU.find((item) => item.id === id) || null;
  }

  static zoneById(id) {
    return RestaurantData.SEATING_ZONES.find((zone) => zone.id === id) || null;
  }

  static formatIsoDate(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  static parseIsoDate(iso) {
    if (typeof iso !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) {
      return null;
    }
    const [y, m, d] = iso.split("-").map(Number);
    const parsed = new Date(y, m - 1, d);
    if (
      parsed.getFullYear() !== y ||
      parsed.getMonth() !== m - 1 ||
      parsed.getDate() !== d
    ) {
      return null;
    }
    return parsed;
  }

  static formatDateWithWeekday(date) {
    return date.toLocaleDateString("en-US", {
      weekday: "short",
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  }

  static addDays(date, days) {
    const next = new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
    return next;
  }
}
