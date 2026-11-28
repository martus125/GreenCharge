INSERT INTO chargers (name, location, power_kw)
VALUES
    ('GreenCharge 01', 'London - Central', 22),
    ('GreenCharge 02', 'London - West', 50),
    ('GreenCharge 03', 'London - North', 150)
ON CONFLICT (name) DO NOTHING;