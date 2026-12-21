# Smart Swap — Swiggy Clone Prototype (FoodForThought 2.0)

> **Same budget. Same time. Better plate.**

A fully functional Next.js + TypeScript web prototype styled like **Swiggy**, featuring **Smart Swap** right inside the cart's **"Complete your meal"** slot and wired to the **Swiggy MCP Server** (`https://mcp.swiggy.com/food`) with an automatic offline **Demo Pack (`MockProvider`)** fallback.

---

## Key Features Built

### 1. Swiggy-Themed Web Clone
- Sticky top header with Delhi NCR **Location selector**, search bar, **Live MCP / Demo Pack** status badge, **Swap Rules / Lab**, and live **Cart** counter.
- Home discovery page: *"What's on your mind?"* category carousel, filter chips, restaurant cards with authentic dark gradient offers, ratings, ETAs, and a `CLOSED` restaurant state (`Midnight Momos Express`) to showcase eligibility filtering.
- Restaurant menu page with Veg-Only filter, menu search, dish nutrition preview chips (labeled `Est.`), Bestseller tags, Swiggy `ADD` / `− 1 +` steppers, and single-restaurant cart replacement modal.

### 2. Smart Swap Cart Feature (All 5 Spec Screens)
- **Screen 1 — Cart (`Complete your meal` slot):** Shows original vs recommended dish, restaurant, prices, ETA, nutrition highlight chips, honest **`Estimated`** status pill, optional mocked **Campus Streak pts** chip, one-line computed explanation (zero unsupported words like *"healthy"*), and **Swap Item / Compare / Keep** actions. Supports **More options (Tier 2)** in Mode B.
- **Screen 2 & 3 — Recommendation Detail & Nutrition Comparison Modal:** Serving-size basis, full side-by-side table (**Calories, Protein, Carbs, Total Fat, Saturated Fat, Sugar, Fibre**) with **`Estimated` / `Unavailable`** badges, source citations (`IFCT 2017 (NIN)`, `USDA FoodData Central`), missing values shown strictly as **`Not available`** (never zero), accessible non-color-only delta arrows (`▲` / `▼`), and ranking score breakdown (`45% nutrition · 25% price · 15% ETA · 15% relevance`).
- **Screen 4 — Explicit Swap Confirmation:** Nothing changes without user confirmation! Shows price & ETA changes, live revalidation notice, and a prominent **amber cart-replacement warning** in Mode B when switching restaurants.
- **Screen 5 — Updated Cart:** Refreshes subtotal, delivery fee, GST/charges, total, and ETA via `get_food_cart`. Includes **Undo Swap** and a hard stop before payment (`place_food_order` is never called).

### 3. Swiggy MCP Server Integration
- `FoodProvider` interface with two interchangeable implementations:
  - **`SwiggyMcpProvider`** (`src/lib/providers/swiggy-mcp-provider.ts`): Real Streamable HTTP JSON-RPC 2.0 client targeting `https://mcp.swiggy.com/food` with **OAuth 2.1 + PKCE** (`POST /auth/register`, `GET /auth/authorize`, `POST /auth/token`, refresh handling, server-side HTTP-only session tokens).
  - **`MockProvider`** (`src/lib/providers/mock-provider.ts`): Stateful offline fallback backed by a curated Delhi NCR campus demo pack (`src/data/demo-pack.json`) so demos never break if OAuth access is delayed.
- **Hard Safety Guard:** `place_food_order` is blocked at the MCP client layer and visibly marked **`BLOCKED`** in the **Swiggy MCP Inspector** (`tools/list` viewer).

### 4. Built-In Smart Swap & MCP Lab Drawer
- **Controls & Demo Scenarios:** 1-click scenarios for recording your 2–3 minute hackathon video:
  1. *Burger Swap (Mode A)* — same restaurant
  2. *High-Protein Wrap* — goal-driven protein upgrade
  3. *Cross-Restaurant (Mode B)* — Tier 2 options + cart-replace warning
  4. *No Nutrition Data Case* — unmatched dish graceful fallback
- **Swiggy MCP Tab:** Connect via OAuth 2.1 + PKCE, inspect live `tools/list`, view `update_food_cart` item shape contract, and browse live chronological MCP tool call logs.
- **Metrics Tab:** Live event tracking for `card_impression`, `compare_open`, `swap_confirm`, `swap_cancel`, `keep_original`, `no_alternative`, Compare CTR, and Swap Accept Rate.

---

## Run Locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

Optional environment variables (see `.env.example`):
- `SWIGGY_MCP_URL` (default: `https://mcp.swiggy.com/food`)
- `SWIGGY_OAUTH_REDIRECT_URI` (default: `http://localhost:3000/api/auth/callback`)

> **Disclaimer:** Nutrition values are informational estimates derived from IFCT 2017 (NIN), USDA FoodData Central, and standard recipe assumptions — not restaurant-verified data or medical advice. Real Swiggy orders cannot be placed from this prototype.
