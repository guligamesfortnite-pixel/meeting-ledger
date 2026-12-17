--!nonstrict
-- Ship classes. Every class can be bought with Doubloons; Robux only buys cosmetics.

local Ships = {}

Ships.Order = { "Rowboat", "Sloop", "Brigantine", "Frigate", "GrandGalleon" }

Ships.Classes = {
	Rowboat = {
		name = "Rowboat", price = 0, level = 1, hp = 600, speed = 36, turn = 1.4,
		length = 16, width = 7, deck = 2.2, masts = 0, cannonsPerSide = 0,
		desc = "A sturdy little boat. Free for every pirate.",
	},
	Sloop = {
		name = "Sloop", price = 250_000, level = 10, hp = 2_200, speed = 46, turn = 1.1,
		length = 34, width = 12, deck = 4, masts = 1, cannonsPerSide = 1,
		desc = "Quick and nimble with one cannon on each side.",
	},
	Brigantine = {
		name = "Brigantine", price = 1_500_000, level = 40, hp = 5_000, speed = 44, turn = 0.85,
		length = 50, width = 16, deck = 5, masts = 2, cannonsPerSide = 2,
		desc = "Two masts, four cannons and room for a crew.",
	},
	Frigate = {
		name = "Frigate", price = 6_000_000, level = 90, hp = 11_000, speed = 42, turn = 0.7,
		length = 68, width = 20, deck = 6, masts = 3, cannonsPerSide = 4,
		desc = "A true warship with eight cannons.",
	},
	GrandGalleon = {
		name = "Grand Galleon", price = 25_000_000, level = 150, hp = 24_000, speed = 40, turn = 0.55,
		length = 90, width = 26, deck = 8, masts = 3, cannonsPerSide = 6, sterncastle = true,
		desc = "A floating fortress with twelve cannons. Rule the seas.",
	},
	-- NPC-only: the Navy warship sent after high bounties.
	NavyWarship = {
		name = "Navy Warship", price = -1, level = 1, hp = 9_000, speed = 40, turn = 0.75,
		length = 64, width = 20, deck = 6, masts = 2, cannonsPerSide = 3, npcOnly = true,
		desc = "Navy pursuit vessel.",
	},
}

Ships.Rules = {
	SpawnCooldown = 8,
	SinkRespawnCooldown = 30,
	MaxDistanceToSpawn = 120, -- you must be near an island dock to spawn your ship
	CannonReload = 3.5,
	CannonSpeed = 190,
	CannonGravity = 40,
	CannonRange = 320,
	CannonShipDamage = 140,
	CannonCharacterDamage = 55,
	CannonCharacterDamagePerLevel = 1.2,
	CannonBlastRadius = 9,
	CollisionDamagePerSpeed = 6,
	SinkTime = 7,
	OwnerLeaveDespawn = 5,
	RepairPerSecondAtDock = 0.04, -- fraction of max HP per second near a dock
	IdleDespawn = 900, -- despawn if nobody is aboard this long
}

return Ships
