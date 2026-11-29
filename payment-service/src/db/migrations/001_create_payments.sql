CREATE TABLE IF NOT EXISTS payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    booking_id UUID NOT NULL,
    user_id UUID NOT NULL,
    amount NUMERIC(20, 2) NOT NULL CHECK (amount >= 0),
    status VARCHAR(16) NOT NULL CHECK (status IN ('PENDING', 'SUCCESS', 'FAILED')),
    payment_method VARCHAR(32) NOT NULL DEFAULT 'DEMO_SIMULATED'
        CHECK (payment_method = 'DEMO_SIMULATED'),
    transaction_reference VARCHAR(80) NOT NULL UNIQUE,
    idempotency_key VARCHAR(128),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT payments_user_idempotency_key_unique UNIQUE (user_id, idempotency_key),
    CONSTRAINT payments_idempotency_key_nonempty CHECK (
        idempotency_key IS NULL OR length(trim(idempotency_key)) > 0
    )
);

CREATE INDEX IF NOT EXISTS payments_user_created_at_idx ON payments (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS payments_booking_created_at_idx ON payments (booking_id, created_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS payments_one_success_per_booking_idx
    ON payments (booking_id)
    WHERE status = 'SUCCESS';
