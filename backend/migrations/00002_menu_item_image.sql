-- +goose Up
-- A file name in the images folder, or '' when the item has no photo.
ALTER TABLE menu_items ADD COLUMN image TEXT NOT NULL DEFAULT '';

-- +goose Down
ALTER TABLE menu_items DROP COLUMN image;
