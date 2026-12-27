# Restaurant ordering app

React and TypeScript frontend, Go API, PostgreSQL. Everything runs in Docker Compose.

## Run

```sh
cp .env.example .env    # then change POSTGRES_PASSWORD and fill in ADMIN_*
docker compose up --build
```

- App: http://localhost:5173
- Health check: http://localhost:8080/healthz

Migrations run when the API starts. Edits in `frontend/src` reload by themselves;
after changing Go code, run `docker compose up --build` again.
To stop: `docker compose down`. Adding `-v` also **deletes the database**.

## Create the first admin

Public registration only creates customers. Fill in the `ADMIN_*` settings in `.env`, then:

```sh
docker compose run --rm --build seed-admin
```

Running it again changes nothing. It never turns a customer account into an admin.

## Dish photos and videos

Photos live in `images/` and ingredient videos in `videos/`. The API serves them at
`/api/v1/images/<file>` and `/api/v1/videos/<file>`. The `image` and `video` columns of
`menu_items` hold each dish's file names.

Use compressed files: 1200 x 900 JPG photos and short MP4 (H.264) videos.
Both folders are left out of Git, so copy them yourself to any other computer or server.

The landing page (`/`) plays these videos too, with a color per dish from
`frontend/src/features/home/dish-colors.ts`. The menu is at `/menu`.

Clicking a dish on the menu opens its page, `/menu/<id>`. The video plays once, without sound, and then
the ingredient names appear over its last frame. Their text and positions are in
`frontend/src/features/menu/video-labels.ts`, by video file name.

## Orders

Customers add dishes to the cart, log in and place the order. The cart is kept in the browser
with only item IDs and quantities; the API calculates every price and total.

Admins manage orders at `/admin/orders`:

```
pending   -> accepted or rejected (with a reason), or cancelled by the customer
accepted  -> preparing, or cancelled by the customer
preparing -> completed
```

Order pages refresh every 10 seconds.

## Promotions and combos

Admins manage them at `/admin/promotions` and `/admin/combos`.

- A promotion takes a percentage or a fixed amount off the chosen items, from its start until
  its end. If several are active for an item, only the biggest discount applies.
- Start and end are in the restaurant's time zone (`RESTAURANT_TZ`).
- Groups only organize promotions. Deleting a group keeps its promotions.
- A combo has its own price, so promotions don't apply to it. It can't be ordered while any of
  its items is unavailable, and an item can't be removed while a combo uses it.

## Test

```sh
docker compose run --rm --build api-test
docker compose run --rm --no-deps --build web npm test
docker compose run --rm --no-deps web npm run build
```

## Settings

See `.env.example`. `RESTAURANT_TZ` sets the time zone for promotion times and the age check.

`COOKIE_SECURE` defaults to `true`, which limits the session cookie to HTTPS.
`docker-compose.yml` turns it off for local development only.
