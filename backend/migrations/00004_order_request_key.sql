-- +goose Up
-- Sent by the browser with every attempt to place the same cart, so repeating
-- a request whose answer got lost doesn't create a second order.
ALTER TABLE orders ADD COLUMN request_key TEXT;
CREATE UNIQUE INDEX orders_request_key_idx ON orders (user_id, request_key);

-- +goose Down
DROP INDEX orders_request_key_idx;
ALTER TABLE orders DROP COLUMN request_key;
