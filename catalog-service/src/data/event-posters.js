const eventPosters = [
    {
        eventId: '10000000-0000-4000-8000-000000000001',
        blobName: 'aurora-nights-live-in-concert.jpg',
        sourceUrl: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a3/BUCKLE_N_BOOTS_live_performance_Chidfest_Fesival_2025.jpg/960px-BUCKLE_N_BOOTS_live_performance_Chidfest_Fesival_2025.jpg',
        sourcePage: 'https://commons.wikimedia.org/wiki/File:BUCKLE_N_BOOTS_live_performance_Chidfest_Fesival_2025.jpg',
        creator: 'BeeMusicUK',
        license: 'CC BY-SA 4.0',
        licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0'
    },
    {
        eventId: '10000000-0000-4000-8000-000000000002',
        blobName: 'midnight-at-the-grand.jpg',
        sourceUrl: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f0/Berlin_Filmtheater_am_Friedrichshain_asv2024-06_img6.jpg/960px-Berlin_Filmtheater_am_Friedrichshain_asv2024-06_img6.jpg',
        sourcePage: 'https://commons.wikimedia.org/wiki/File:Berlin_Filmtheater_am_Friedrichshain_asv2024-06_img6.jpg',
        creator: 'A. Savin',
        license: 'Free Art License (FAL)',
        licenseUrl: 'https://artlibre.org/licence/lal/en/'
    },
    {
        eventId: '10000000-0000-4000-8000-000000000003',
        blobName: 'city-lights-football-derby.jpg',
        sourceUrl: 'https://upload.wikimedia.org/wikipedia/commons/e/ed/Football_match_at_Dasharath_Rangashala_stadium.jpg',
        sourcePage: 'https://commons.wikimedia.org/wiki/File:Football_match_at_Dasharath_Rangashala_stadium.jpg',
        creator: 'Krish Dulal',
        license: 'CC BY-SA 3.0',
        licenseUrl: 'https://creativecommons.org/licenses/by-sa/3.0'
    },
    {
        eventId: '10000000-0000-4000-8000-000000000004',
        blobName: 'the-last-monsoon.jpg',
        sourceUrl: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/0/0a/Indian_historical_Traditional_drama%28_In_stage_performance_-2%29.jpg/960px-Indian_historical_Traditional_drama%28_In_stage_performance_-2%29.jpg',
        sourcePage: 'https://commons.wikimedia.org/wiki/File:Indian_historical_Traditional_drama(_In_stage_performance_-2).jpg',
        creator: 'TAPAS KUMAR HALDER',
        license: 'CC BY-SA 4.0',
        licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0'
    },
    {
        eventId: '10000000-0000-4000-8000-000000000005',
        blobName: 'sundown-sessions.jpg',
        sourceUrl: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/3/34/Detroit_Electronic_Music_Festival_2002_main_stage_after_dark.jpg/960px-Detroit_Electronic_Music_Festival_2002_main_stage_after_dark.jpg',
        sourcePage: 'https://commons.wikimedia.org/wiki/File:Detroit_Electronic_Music_Festival_2002_main_stage_after_dark.jpg',
        creator: 'Myself248',
        license: 'CC BY-SA 4.0',
        licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0'
    },
    {
        eventId: '10000000-0000-4000-8000-000000000006',
        blobName: 'championship-night.jpg',
        sourceUrl: 'https://upload.wikimedia.org/wikipedia/commons/4/48/Basketball_game_at_Mellon_Arena_%28cropped%29.jpg',
        sourcePage: 'https://commons.wikimedia.org/wiki/File:Basketball_game_at_Mellon_Arena_(cropped).jpg',
        creator: 'Joey Gannon',
        license: 'CC BY-SA 2.0',
        licenseUrl: 'https://creativecommons.org/licenses/by-sa/2.0'
    },
    {
        eventId: '10000000-0000-4000-8000-000000000007',
        blobName: 'delhi-comedy-assembly.jpg',
        sourceUrl: 'https://upload.wikimedia.org/wikipedia/commons/9/98/Comedian_Chad_Daniels_performing_live.jpg',
        sourcePage: 'https://commons.wikimedia.org/wiki/File:Comedian_Chad_Daniels_performing_live.jpg',
        creator: 'WCS100',
        license: 'CC BY-SA 3.0',
        licenseUrl: 'https://creativecommons.org/licenses/by-sa/3.0'
    },
    {
        eventId: '10000000-0000-4000-8000-000000000008',
        blobName: 'bengaluru-indie-weekender.jpg',
        sourceUrl: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d9/Loupe_live_in_Paradiso_Bitterzoet%2C_Amsterdam%2C_3_mei_2024.jpg/960px-Loupe_live_in_Paradiso_Bitterzoet%2C_Amsterdam%2C_3_mei_2024.jpg',
        sourcePage: 'https://commons.wikimedia.org/wiki/File:Loupe_live_in_Paradiso_Bitterzoet,_Amsterdam,_3_mei_2024.jpg',
        creator: 'Frhuy',
        license: 'CC BY 4.0',
        licenseUrl: 'https://creativecommons.org/licenses/by/4.0'
    },
    {
        eventId: '10000000-0000-4000-8000-000000000009',
        blobName: 'the-glass-menagerie.jpg',
        sourceUrl: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/8/8b/Actor_from_The_Konkani_tiatr_%28traditional_theatre%29_stage._Prince_Jacob%27s_troupe._May_2023._56.jpg/960px-Actor_from_The_Konkani_tiatr_%28traditional_theatre%29_stage._Prince_Jacob%27s_troupe._May_2023._56.jpg',
        sourcePage: 'https://commons.wikimedia.org/wiki/File:Actor_from_The_Konkani_tiatr_(traditional_theatre)_stage._Prince_Jacob%27s_troupe._May_2023._56.jpg',
        creator: 'Frederick Noronha',
        license: 'CC BY-SA 4.0',
        licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0'
    },
    {
        eventId: '10000000-0000-4000-8000-000000000010',
        blobName: 'hyderabad-grand-prix.jpg',
        sourceUrl: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/2/29/Killarney_Race_Track_in_Tableview_Cape_Town.jpg/960px-Killarney_Race_Track_in_Tableview_Cape_Town.jpg',
        sourcePage: 'https://commons.wikimedia.org/wiki/File:Killarney_Race_Track_in_Tableview_Cape_Town.jpg',
        creator: 'SkyPixels',
        license: 'CC BY-SA 4.0',
        licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0'
    }
];

module.exports = eventPosters;
