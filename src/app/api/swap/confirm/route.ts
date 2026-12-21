import { NextRequest, NextResponse } from 'next/server';
import { getFoodProvider } from '@/lib/providers/factory';
import { attachSessionCookie, readSession } from '@/lib/server/api-session';
import { pushAnalyticsEvent } from '@/lib/server/session-store';
import type { CartLine, SwapMode, UserGoal } from '@/lib/types';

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

    const originalLine = currentCart.items.find(
      (i) => i.menu_item_id === body.originalItemId
    );
    if (!originalLine) {
      return NextResponse.json(
        { error: 'Original item is no longer in your cart.' },
        { status: 409 }
      );
    }

    const liveMenu = await provider.getMenu(body.alternativeRestaurantId);
    const liveAlt = liveMenu.find(
      (m) => m.menu_item_id === body.alternativeItemId
    );

    if (!liveAlt || !liveAlt.inStock) {
      return NextResponse.json(
        {
          error:
            'This alternative just went out of stock. Your original cart has been kept safely.',
        },
        { status: 409 }
      );
    }

    if (liveAlt.availabilityStatus && liveAlt.availabilityStatus !== 'OPEN') {
      return NextResponse.json(
        {
          error:
            'This restaurant is currently unavailable. Your original cart has been kept safely.',
        },
        { status: 409 }
      );
    }

    const isCrossRestaurant =
      body.alternativeRestaurantId !== currentCart.restaurantId;

    let newItems: CartLine[];
    if (isCrossRestaurant) {
      // Mode B: replacing cart with the chosen item from the new restaurant
      await provider.flushCart();
      newItems = [
        {
          menu_item_id: liveAlt.menu_item_id,
          name: liveAlt.name,
          quantity: originalLine.quantity,
          price: liveAlt.price,
          isVeg: liveAlt.isVeg,
          restaurant_id: body.alternativeRestaurantId,
          image: liveAlt.image,
          description: liveAlt.description,
        },
      ];
    } else {
      // Mode A: replace the original line in-place inside the same restaurant cart
      newItems = currentCart.items.map((item) =>
        item.menu_item_id === body.originalItemId
          ? {
              menu_item_id: liveAlt.menu_item_id,
              name: liveAlt.name,
              quantity: item.quantity,
              price: liveAlt.price,
              isVeg: liveAlt.isVeg,
              restaurant_id: body.alternativeRestaurantId!,
              image: liveAlt.image,
              description: liveAlt.description,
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
      alternativeItemName: liveAlt.name,
      priceDelta: Math.round(liveAlt.price - originalLine.price),
      etaDelta:
        (updatedCart.deliveryTimeMinutes ?? 0) -
        (currentCart.deliveryTimeMinutes ?? 0),
      isCrossRestaurant,
      provider: provider.mode,
    });

    const res = NextResponse.json({
      ok: true,
      revalidated: true,
      isCrossRestaurant,
      replacedItem: originalLine.name,
      newItem: liveAlt.name,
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
