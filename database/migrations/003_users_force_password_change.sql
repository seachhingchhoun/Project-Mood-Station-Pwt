USE mood_station_reporting;

ALTER TABLE users
  ADD COLUMN must_change_password BOOLEAN NOT NULL DEFAULT TRUE AFTER is_active;
