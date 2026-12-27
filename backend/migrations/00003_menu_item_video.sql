-- +goose Up
-- A file name in the videos folder, or '' when the item has no video.
ALTER TABLE menu_items ADD COLUMN video TEXT NOT NULL DEFAULT '';

-- +goose Down
ALTER TABLE menu_items DROP COLUMN video;
