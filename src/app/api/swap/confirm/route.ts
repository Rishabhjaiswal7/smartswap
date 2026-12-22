import { NextRequest, NextResponse } from 'next/server';
import { getFoodProvider } from '@/lib/providers/factory';
import { attachSessionCookie, readSession } from '@/lib/server/api-session';
import { pushAnalyticsEvent } from '@/lib/server/session-store';
import type { CartLine, MenuItem, SwapMode, UserGoal } from '@/lib/types';

/**
 * Confirms an explicit user-approved swap:
 * 1. Revalidates live menu price, stock, and restaurant status before changing the cart (FR-13).
 * 2. Replaces item (same restaurant) or flushes & rebuilds cart (Mode B cross-restaurant, FR-14).
 * 3. Re-reads cart via get_food_cart so pricing and ETA are fresh (FR-10).
 * 4. Logs swap_confirm event for the pilot dashboard.
 */
export async function POST(req: NextRequest) {
  const { session } = await readSession();
  const provider = getFoodProvider(session);

  const body = (await req.json().catch(() => ({}))) as {
    originalItemId?: string;
    originalItemName?: string;
    alternativeItemId?: string;
    alternativeItemName?: string;
    alternativePrice?: number;
    alternativeIsVeg?: boolean;
    alternativeImage?: string;
    alternativeRestaurantId?: string;
    mode?: SwapMode;
    goal?: UserGoal;
  };

  if (
    !body.originalItemId ||
    !body.alternativeItemId ||
    !body.alternativeRestaurantId
  ) {
    return NextResponse.json(
      { error: 'Missing required swap identifiers.' },
      { status: 400 }
    );
  }

  try {
    // 1. Live read of current cart & candidate restaurant menu (revalidation)
    const currentCart = await provider.getCart();
    if (!currentCart.restaurantId || currentCart.items.length === 0) {
      return NextResponse.json(
        { error: 'Your cart is empty. Original item was not found.' },
        { status: 409 }
      );
    }

    const originalLine =
      currentCart.items.find((i) => i.menu_item_id === body.originalItemId) ??
      currentCart.items.find(
        (i) =>
          body.originalItemName &&
          i.name.toLowerCase() === body.originalItemName.toLowerCase()
      );
    if (!originalLine) {
      return NextResponse.json(
        { error: 'Original item is no longer in your cart.' },
        { status: 409 }
      );
    }

    const liveMenu = await provider
      .getMenu(body.alternativeRestaurantId)
      .catch(() => [] as MenuItem[]);
    let liveAlt = liveMenu.find(
      (m) => m.menu_item_id === body.alternativeItemId
    );

    // Live MCP fallback: if get_restaurant_menu is paginated/incomplete, try search_menu scoped to restaurant
    if (!liveAlt && body.alternativeItemName && provider.mode === 'swiggy_mcp') {
      const searched = await provider
        .searchMenu(
          body.alternativeItemName,
          { lat: 28.6815, lng: 77.2065, addressId: session.selectedAddressId },
          body.alternativeRestaurantId
        )
        .catch(() => [] as MenuItem[]);
      liveAlt =
        searched.find((m) => m.menu_item_id === body.alternativeItemId) ??
        searched.find(
          (m) => m.name.toLowerCase() === body.alternativeItemName!.toLowerCase()
        );
    }

    // Check explicit out-of-stock / closed only if live item was retrieved
    if (liveAlt && !liveAlt.inStock) {
      return NextResponse.json(
        {
          error:
            'This alternative just went out of stock. Your original cart has been kept safely.',
        },
        { status: 409 }
      );
    }

    if (liveAlt?.availabilityStatus && liveAlt.availabilityStatus !== 'OPEN') {
      return NextResponse.json(
        {
          error:
            'This restaurant is currently unavailable. Your original cart has been kept safely.',
        },
        { status: 409 }
      );
    }

    // On mock provider, require exact live item match; on live MCP fall back to verified cached metadata
    if (!liveAlt && provider.mode === 'mock') {
      return NextResponse.json(
        {
          error:
            'This alternative is currently unavailable. Your original cart has been kept safely.',
        },
        { status: 409 }
      );
    }

    const cachedMeta = session.liveItemMeta?.[body.alternativeItemId];
    const resolvedId = liveAlt?.menu_item_id ?? body.alternativeItemId;
    const resolvedName = liveAlt?.name ?? cachedMeta?.name ?? body.alternativeItemName ?? 'Replacement Item';
    const resolvedPrice =
      liveAlt && liveAlt.price > 0
        ? liveAlt.price
        : cachedMeta?.price ?? body.alternativePrice ?? originalLine.price;
    const resolvedIsVeg =
      liveAlt?.isVeg ?? cachedMeta?.isVeg ?? body.alternativeIsVeg ?? true;
    const resolvedImage =
      liveAlt?.image ?? cachedMeta?.image ?? body.alternativeImage;

    const isCrossRestaurant =
      body.alternativeRestaurantId !== currentCart.restaurantId;

    let newItems: CartLine[];
    if (isCrossRestaurant) {
      await provider.flushCart();
      newItems = [
        {
          menu_item_id: resolvedId,
          name: resolvedName,
          quantity: originalLine.quantity,
          price: resolvedPrice,
          isVeg: resolvedIsVeg,
          restaurant_id: body.alternativeRestaurantId,
          image: resolvedImage,
          description: liveAlt?.description,
        },
      ];
    } else {
      newItems = currentCart.items.map((item) =>
        item.menu_item_id === originalLine.menu_item_id
          ? {
              menu_item_id: resolvedId,
              name: resolvedName,
              quantity: item.quantity,
              price: resolvedPrice,
              isVeg: resolvedIsVeg,
              restaurant_id: body.alternativeRestaurantId!,
              image: resolvedImage,
              description: liveAlt?.description,
            }
          : item
      );
    }

    // 2. Write updated cart & 3. Re-read via get_food_cart inside setCart
    const updatedCart = await provider.setCart(
      body.alternativeRestaurantId,
      newItems
    );

    // 4. Record pilot analytics event
    pushAnalyticsEvent(session, {
      type: 'swap_confirm',
      mode: body.mode ?? session.swapConfig.mode,
      goal: body.goal ?? session.swapConfig.goal,
      originalItemName: body.originalItemName ?? originalLine.name,
      alternativeItemName: resolvedName,
      priceDelta: Math.round(resolvedPrice - originalLine.price),
      etaDelta:
        (updatedCart.deliveryTimeMinutes ?? 0) -
        (currentCart.deliveryTimeMinutes ?? 0),
      isCrossRestaurant,
      provider: provider.mode,
    });

    const res = NextResponse.json({
      ok: true,
      revalidated: Boolean(liveAlt),
      isCrossRestaurant,
      replacedItem: originalLine.name,
      newItem: resolvedName,
      cart: updatedCart,
      provider: provider.mode,
    });
    return attachSessionCookie(res, session);
  } catch (err) {
    const res = NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : 'Swap failed. Original cart item has been preserved.',
      },
      { status: 500 }
    );
    return attachSessionCookie(res, session);
  }
}
