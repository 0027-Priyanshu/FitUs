-- FitUs Phase 6 Achievement Catalogue Seed (16 badges, deterministic UUIDs, idempotent)
INSERT INTO achievements (id, slug, title, description, category, tier, metric_type, target_value, xp_reward, accent)
VALUES
    ('a6000000-0000-4000-8000-000000000001', 'first-workout',  'First Step',       'Complete your first workout session.',                    'GETTING_STARTED', 'BRONZE',   'COMPLETED_WORKOUTS',     1,      50,  'lime'),
    ('a6000000-0000-4000-8000-000000000002', 'workouts-10',    'Dedicated 10',     'Complete 10 workout sessions.',                           'WORKOUTS',        'BRONZE',   'COMPLETED_WORKOUTS',     10,     100, 'lime'),
    ('a6000000-0000-4000-8000-000000000003', 'workouts-50',    'Iron 50',          'Complete 50 workout sessions.',                           'WORKOUTS',        'GOLD',     'COMPLETED_WORKOUTS',     50,     300, 'amber'),
    ('a6000000-0000-4000-8000-000000000004', 'workouts-100',   'Century Club',     'Complete 100 workout sessions.',                          'WORKOUTS',        'PLATINUM', 'COMPLETED_WORKOUTS',     100,    750, 'dual'),
    ('a6000000-0000-4000-8000-000000000005', 'streak-3',       'Warming Up',       'Reach a 3-day consecutive workout streak.',               'STREAK',          'BRONZE',   'DAILY_STREAK_LONGEST',   3,      50,  'lime'),
    ('a6000000-0000-4000-8000-000000000006', 'streak-7',       'Streak 7 Days',    'Reach a 7-day consecutive workout streak.',               'STREAK',          'SILVER',   'DAILY_STREAK_LONGEST',   7,      150, 'lime'),
    ('a6000000-0000-4000-8000-000000000007', 'streak-30',      'Unstoppable 30',   'Reach a 30-day consecutive workout streak.',              'STREAK',          'PLATINUM', 'DAILY_STREAK_LONGEST',   30,     500, 'dual'),
    ('a6000000-0000-4000-8000-000000000008', 'weekly-4',       'Consistent Month', 'Meet your weekly workout target 4 weeks in a row.',       'CONSISTENCY',     'SILVER',   'WEEKLY_STREAK_LONGEST',  4,      200, 'purple'),
    ('a6000000-0000-4000-8000-000000000009', 'volume-10k',     '10 Ton Club',      'Lift 10,000 kg cumulative working volume.',               'VOLUME',          'SILVER',   'TOTAL_VOLUME_KG',        10000,  150, 'lime'),
    ('a6000000-0000-4000-8000-000000000010', 'volume-50k',     'Heavy Mover',      'Lift 50,000 kg cumulative working volume.',               'VOLUME',          'GOLD',     'TOTAL_VOLUME_KG',        50000,  350, 'amber'),
    ('a6000000-0000-4000-8000-000000000011', 'volume-100k',    'Titan Volume',     'Lift 100,000 kg cumulative working volume.',              'VOLUME',          'PLATINUM', 'TOTAL_VOLUME_KG',        100000, 750, 'dual'),
    ('a6000000-0000-4000-8000-000000000012', 'pr-first',       'Record Breaker',   'Set your first personal record.',                         'STRENGTH',        'BRONZE',   'PERSONAL_RECORDS',       1,      75,  'purple'),
    ('a6000000-0000-4000-8000-000000000013', 'pr-10',          'Peak Performer',   'Set 10 personal records across exercises.',               'STRENGTH',        'GOLD',     'PERSONAL_RECORDS',       10,     250, 'amber'),
    ('a6000000-0000-4000-8000-000000000014', 'calories-10k',   'Burn 10k Calories','Log 10,000 estimated kcal across completed workouts.',    'VOLUME',          'GOLD',     'ESTIMATED_CALORIES',     10000,  250, 'purple'),
    ('a6000000-0000-4000-8000-000000000015', 'level-5',        'Rising Athlete',   'Reach FitUs Level 5.',                                    'GETTING_STARTED', 'SILVER',   'USER_LEVEL',             5,      150, 'purple'),
    ('a6000000-0000-4000-8000-000000000016', 'level-10',       'Elite Tier',       'Reach FitUs Level 10.',                                   'CONSISTENCY',     'PLATINUM', 'USER_LEVEL',             10,     500, 'dual')
ON CONFLICT (slug) DO NOTHING;
