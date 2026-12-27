-- +goose Up
CREATE TABLE users (
    id            BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    email         TEXT NOT NULL CHECK (email ~ '\S'),
    password_hash TEXT NOT NULL,
    first_name    TEXT NOT NULL CHECK (first_name ~ '\S'),
    last_name     TEXT NOT NULL CHECK (last_name ~ '\S'),
    date_of_birth DATE NOT NULL,
    role          TEXT NOT NULL DEFAULT 'customer' CHECK (role IN ('customer', 'admin')),
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX users_email_key ON users (lower(email));

CREATE TABLE sessions (
    token_hash BYTEA PRIMARY KEY,
    user_id    BIGINT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX sessions_user_id_idx ON sessions (user_id);
CREATE INDEX sessions_expires_at_idx ON sessions (expires_at);

CREATE TABLE menu_items (
    id           BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name         TEXT NOT NULL CHECK (name ~ '\S'),
    description  TEXT NOT NULL DEFAULT '',
    price_cents  BIGINT NOT NULL CHECK (price_cents > 0),
    is_available BOOLEAN NOT NULL DEFAULT TRUE,
    archived_at  TIMESTAMPTZ,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE combos (
    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name        TEXT NOT NULL CHECK (name ~ '\S'),
    description TEXT NOT NULL DEFAULT '',
    price_cents BIGINT NOT NULL CHECK (price_cents > 0),
    archived_at TIMESTAMPTZ,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE combo_items (
    combo_id     BIGINT NOT NULL REFERENCES combos (id) ON DELETE CASCADE,
    menu_item_id BIGINT NOT NULL REFERENCES menu_items (id),
    quantity     INTEGER NOT NULL CHECK (quantity > 0),
    PRIMARY KEY (combo_id, menu_item_id)
);
CREATE INDEX combo_items_menu_item_id_idx ON combo_items (menu_item_id);

CREATE TABLE promotion_groups (
    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name        TEXT NOT NULL CHECK (name ~ '\S'),
    description TEXT NOT NULL DEFAULT ''
);
CREATE UNIQUE INDEX promotion_groups_name_key ON promotion_groups (lower(name));

-- discount_value is a whole percentage for 'percent' and cents for 'fixed'.
CREATE TABLE promotions (
    id             BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    group_id       BIGINT REFERENCES promotion_groups (id) ON DELETE SET NULL,
    name           TEXT NOT NULL CHECK (name ~ '\S'),
    discount_type  TEXT NOT NULL CHECK (discount_type IN ('percent', 'fixed')),
    discount_value BIGINT NOT NULL CHECK (discount_value > 0),
    starts_at      TIMESTAMPTZ NOT NULL,
    ends_at        TIMESTAMPTZ NOT NULL,
    created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT promotions_end_after_start CHECK (ends_at > starts_at),
    CONSTRAINT promotions_percent_max CHECK (discount_type <> 'percent' OR discount_value <= 100)
);
CREATE INDEX promotions_group_id_idx ON promotions (group_id);

CREATE TABLE promotion_items (
    promotion_id BIGINT NOT NULL REFERENCES promotions (id) ON DELETE CASCADE,
    menu_item_id BIGINT NOT NULL REFERENCES menu_items (id),
    PRIMARY KEY (promotion_id, menu_item_id)
);
CREATE INDEX promotion_items_menu_item_id_idx ON promotion_items (menu_item_id);

CREATE TABLE orders (
    id               BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id          BIGINT NOT NULL REFERENCES users (id),
    status           TEXT NOT NULL DEFAULT 'pending' CHECK (status IN
                     ('pending', 'accepted', 'preparing', 'completed', 'rejected', 'cancelled')),
    rejection_reason TEXT,
    subtotal_cents   BIGINT NOT NULL CHECK (subtotal_cents >= 0),
    discount_cents   BIGINT NOT NULL CHECK (discount_cents >= 0),
    total_cents      BIGINT NOT NULL CHECK (total_cents >= 0),
    created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT orders_total_adds_up CHECK (total_cents = subtotal_cents - discount_cents),
    -- COALESCE matters: a CHECK that evaluates to NULL would pass.
    CONSTRAINT orders_rejection_reason CHECK (
        (status = 'rejected') = (COALESCE(rejection_reason, '') ~ '\S'))
);
CREATE INDEX orders_user_id_idx ON orders (user_id, created_at DESC);
CREATE INDEX orders_status_idx ON orders (status, created_at DESC);

-- Names and prices are copies taken when the order is placed.
CREATE TABLE order_lines (
    id                  BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    order_id            BIGINT NOT NULL REFERENCES orders (id) ON DELETE CASCADE,
    menu_item_id        BIGINT REFERENCES menu_items (id),
    combo_id            BIGINT REFERENCES combos (id),
    name                TEXT NOT NULL,
    unit_price_cents    BIGINT NOT NULL CHECK (unit_price_cents > 0),
    unit_discount_cents BIGINT NOT NULL DEFAULT 0
                        CHECK (unit_discount_cents BETWEEN 0 AND unit_price_cents),
    promotion_name      TEXT,
    quantity            INTEGER NOT NULL CHECK (quantity > 0),
    CONSTRAINT order_lines_one_product CHECK (num_nonnulls(menu_item_id, combo_id) = 1)
);
CREATE INDEX order_lines_order_id_idx ON order_lines (order_id);

CREATE TABLE order_line_components (
    id            BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    order_line_id BIGINT NOT NULL REFERENCES order_lines (id) ON DELETE CASCADE,
    name          TEXT NOT NULL,
    quantity      INTEGER NOT NULL CHECK (quantity > 0)
);
CREATE INDEX order_line_components_line_id_idx ON order_line_components (order_line_id);

-- +goose Down
DROP TABLE order_line_components, order_lines, orders, promotion_items, promotions,
    promotion_groups, combo_items, combos, menu_items, sessions, users;
