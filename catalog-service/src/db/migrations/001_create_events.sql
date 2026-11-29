CREATE TABLE IF NOT EXISTS events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title VARCHAR(200) NOT NULL CHECK (length(trim(title)) > 0),
    description TEXT NOT NULL CHECK (length(trim(description)) > 0),
    category VARCHAR(80) NOT NULL CHECK (length(trim(category)) > 0),
    venue VARCHAR(200) NOT NULL CHECK (length(trim(venue)) > 0),
    city VARCHAR(100) NOT NULL CHECK (length(trim(city)) > 0),
    event_date TIMESTAMPTZ NOT NULL,
    price NUMERIC(10, 2) NOT NULL CHECK (price >= 0),
    available_tickets INTEGER NOT NULL CHECK (available_tickets >= 0),
    poster_url TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS events_event_date_id_idx ON events (event_date, id);
CREATE INDEX IF NOT EXISTS events_category_event_date_idx ON events (lower(category), event_date);
CREATE INDEX IF NOT EXISTS events_city_event_date_idx ON events (lower(city), event_date);
CREATE INDEX IF NOT EXISTS events_title_idx ON events (title);
