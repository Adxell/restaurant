# Tasks

If this file and the code disagree, the code is right; update this file.

## Customers, mostly on a phone

1. **Find a dish and see what's in it.** `/menu`, then `/menu/<id>`
2. **Order it.** Add to cart, `/cart`, log in if needed, "Place order"
3. **Know what's happening.** `/orders/<id>`, refreshed every 10 seconds
4. **Cancel in time.** Only while the order is pending or accepted

## The restaurant, in a hurry, between other jobs

1. **See new orders and move them on.** `/admin/orders`: accept or reject, start preparing, complete
2. **Turn off a dish that ran out.** The switch at `/admin/menu`
3. **Set up offers.** `/admin/combos` and `/admin/promotions`

The first two happen many times a day. Never add a step to them.

## What must stay true

- Every price and total comes from the API. The page never works out its own final total.
- "Place order" is off until the total matches the cart. If a price changes, the customer sees it before ordering.
- A dish that ran out can't be ordered, and the cart says which one it is.
- A failed load says it failed and offers "Try again". It never looks like an empty list.
- A rejected order shows the restaurant's reason.
- After logging in, people return to where they were, with their cart.
- A finished order never goes back.
- Pressing "Place order" again after a lost answer never makes a second order.
- The kitchen sees open orders with the oldest first.
- An orders page that stops updating says so.

## Decided already

Don't report these:

- Cancelling an order and removing things in admin ask first, because neither can be undone.
- Orders need an account.
- Admins can't place orders.
- The cart lives in the browser, so it isn't shared between devices.
- The menu can be read without an account.
