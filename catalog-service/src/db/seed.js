require('dotenv').config({ path: require('node:path').join(__dirname, '../../.env') });

const pool = require('../config/db');
const runMigrations = require('./run-migrations');
const eventPosters = require('../data/event-posters');
const posterUrls = new Map(eventPosters.map(({ eventId, sourceUrl }) => [eventId, sourceUrl]));

const events = [
    ['10000000-0000-4000-8000-000000000001', 'Aurora Nights: Live in Concert', 'A high-energy evening of live music and immersive visuals.', 'Concerts', 'Jio World Garden', 'Mumbai', '2026-12-12T14:00:00.000Z', 1499, 2400, posterUrls.get('10000000-0000-4000-8000-000000000001')],
    ['10000000-0000-4000-8000-000000000002', 'Midnight at the Grand', 'A special big-screen presentation followed by a director conversation.', 'Movies', 'PVR ICON, Lower Parel', 'Mumbai', '2026-12-08T14:30:00.000Z', 320, 180, posterUrls.get('10000000-0000-4000-8000-000000000002')],
    ['10000000-0000-4000-8000-000000000003', 'City Lights Football Derby', 'A city rivalry under the lights with live pre-match entertainment.', 'Sports', 'Mumbai Football Arena', 'Mumbai', '2026-12-18T12:30:00.000Z', 799, 5200, posterUrls.get('10000000-0000-4000-8000-000000000003')],
    ['10000000-0000-4000-8000-000000000004', 'The Last Monsoon', 'An intimate contemporary play about home, memory, and change.', 'Theatre', 'NCPA Experimental Theatre', 'Mumbai', '2026-12-22T13:30:00.000Z', 950, 240, posterUrls.get('10000000-0000-4000-8000-000000000004')],
    ['10000000-0000-4000-8000-000000000005', 'Sundown Sessions', 'An open-air electronic music festival featuring local artists.', 'Concerts', 'Mahalaxmi Racecourse', 'Mumbai', '2027-01-09T11:00:00.000Z', 1199, 3500, posterUrls.get('10000000-0000-4000-8000-000000000005')],
    ['10000000-0000-4000-8000-000000000006', 'Championship Night', 'A fast-paced basketball double-header and halftime showcase.', 'Sports', 'NSCI Dome', 'Mumbai', '2027-01-16T13:30:00.000Z', 599, 3100, posterUrls.get('10000000-0000-4000-8000-000000000006')],
    ['10000000-0000-4000-8000-000000000007', 'Delhi Comedy Assembly', 'A night of stand-up with five sharp voices from across India.', 'Theatre', 'Kamani Auditorium', 'Delhi', '2027-01-23T14:00:00.000Z', 699, 800, posterUrls.get('10000000-0000-4000-8000-000000000007')],
    ['10000000-0000-4000-8000-000000000008', 'Bengaluru Indie Weekender', 'Two days of independent bands, food stalls, and late-evening sets.', 'Concerts', 'Jayamahal Palace Grounds', 'Bengaluru', '2027-02-06T12:00:00.000Z', 1299, 4200, posterUrls.get('10000000-0000-4000-8000-000000000008')],
    ['10000000-0000-4000-8000-000000000009', 'The Glass Menagerie', 'A new staging of the classic family drama with a live score.', 'Theatre', 'Balgandharva Rangmandir', 'Pune', '2027-02-14T13:00:00.000Z', 850, 360, posterUrls.get('10000000-0000-4000-8000-000000000009')],
    ['10000000-0000-4000-8000-000000000010', 'Hyderabad Grand Prix', 'A full day of high-speed motorsport and fan-zone experiences.', 'Sports', 'Hyderabad Street Circuit', 'Hyderabad', '2027-02-21T08:30:00.000Z', 1899, 6000, posterUrls.get('10000000-0000-4000-8000-000000000010')]
];

async function seed() {
    await runMigrations();
    const values = [];
    const tuples = events.map((event) => {
        const placeholders = event.map((value) => {
            values.push(value);
            return `$${values.length}`;
        });
        return `(${placeholders.join(', ')})`;
    });
    const result = await pool.query(
        `INSERT INTO events (
            id, title, description, category, venue, city, event_date, price, available_tickets, poster_url
         ) VALUES ${tuples.join(', ')}
         ON CONFLICT (id) DO UPDATE
         SET poster_url = COALESCE(events.poster_url, EXCLUDED.poster_url)
         WHERE events.poster_url IS NULL`,
        values
    );
    console.log(`Catalog seed complete: inserted or populated posters for ${result.rowCount} of ${events.length} sample events; existing poster URLs were preserved.`);
}

seed()
    .catch((error) => {
        console.error('Catalog seed failed:', error.message);
        process.exitCode = 1;
    })
    .finally(() => pool.end());
