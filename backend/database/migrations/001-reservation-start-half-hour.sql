BEGIN;

-- Apply after resolving any existing rows outside the half-hour grid.
ALTER TABLE reservations ADD CONSTRAINT reservation_start_half_hour CHECK (
    date_bin(INTERVAL '30 minutes', start_time, TIMESTAMPTZ '2000-01-01 00:00:00+00') = start_time
);

COMMIT;
