ALTER TABLE event_requests DROP CONSTRAINT event_requests_status_check;
ALTER TABLE event_requests ADD CONSTRAINT event_requests_status_check
  CHECK (status IN ('pending','approved','confirmed','withdrawn','declined'));
UPDATE event_requests SET status='approved' WHERE status='confirmed' AND payment_status='pending';
DROP INDEX confirmed_event_slot;
CREATE UNIQUE INDEX held_event_slot ON event_requests(venue,preferred_date,preferred_time)
  WHERE status IN ('approved','confirmed') AND NOT is_deleted;
