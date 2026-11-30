CREATE EXTENSION IF NOT EXISTS btree_gist;

CREATE TABLE IF NOT EXISTS chargers (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name VARCHAR(100) NOT NULL UNIQUE,
    location VARCHAR(255) NOT NULL,
    power_kw INTEGER NOT NULL CHECK (power_kw > 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS reservations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    charger_id INTEGER NOT NULL
        REFERENCES chargers(id) ON DELETE RESTRICT,

    user_id UUID NOT NULL,

    start_time TIMESTAMPTZ NOT NULL,
    end_time TIMESTAMPTZ NOT NULL,

    status VARCHAR(20) NOT NULL DEFAULT 'active'
        CHECK (status IN ('active', 'cancelled')),

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    cancelled_at TIMESTAMPTZ,

    CONSTRAINT reservation_start_half_hour CHECK (
        date_bin(INTERVAL '30 minutes', start_time, TIMESTAMPTZ '2000-01-01 00:00:00+00') = start_time
    ),

    CONSTRAINT valid_reservation_duration CHECK (
        end_time - start_time >= INTERVAL '1 hour'
        AND end_time - start_time <= INTERVAL '6 hours'
        AND MOD(
            EXTRACT(EPOCH FROM (end_time - start_time)),
            3600
        ) = 0
    ),

    CONSTRAINT valid_cancellation_status CHECK (
        (status = 'active' AND cancelled_at IS NULL)
        OR
        (status = 'cancelled' AND cancelled_at IS NOT NULL)
    ),

    CONSTRAINT no_overlapping_reservations
        EXCLUDE USING gist (
            charger_id WITH =,
            tstzrange(start_time, end_time, '[)') WITH &&
        )
        WHERE (status = 'active')
);

CREATE INDEX IF NOT EXISTS idx_reservations_user_id
    ON reservations(user_id);

CREATE INDEX IF NOT EXISTS idx_reservations_charger_start
    ON reservations(charger_id, start_time);
