--!nonstrict
-- Fighting styles and cursed fruits. Pure data.

local Styles = {}

Styles.Order = { "Swordsman", "Brawler", "Gunner" }

Styles.Info = {
	Swordsman = {
		name = "Swordsman",
		desc = "Long reach and clean cuts. Strong against single targets.",
		color = { 150, 210, 255 },
		weapon = "Sword",
		lightRangeBonus = 1.5, -- extra light-attack reach
		lightDamageMult = 1.05,
	},
	Brawler = {
		name = "Brawler",
		desc = "Fast, heavy fists. Best air combos and launchers.",
		color = { 255, 180, 90 },
		weapon = "Fists",
		lightRangeBonus = 0,
		lightDamageMult = 1.0,
		lightIntervalMult = 0.85, -- faster combo
	},
	Gunner = {
		name = "Gunner",
		desc = "Keep your distance. Light attacks are short-range pistol shots.",
		color = { 255, 230, 150 },
		weapon = "Pistol",
		lightRangeBonus = 6,
		lightDamageMult = 0.85,
	},
}

-- Cursed fruits. `elemental` fruits can phase through physical hits that lack Iron Will.
-- Prices are in Doubloons at the fruit dealer. `spawnWeight` is the relative chance in world spawns.
Styles.FruitOrder = { "Cinder", "Rime", "Tempest", "Umbra", "Gravitas", "Wildheart", "Haze", "Coil" }

Styles.Fruits = {
	Cinder = {
		name = "Cinder Fruit", element = "Magma", rarity = "Legendary", price = 4_800_000, spawnWeight = 4,
		elemental = true, color = { 255, 90, 20 }, color2 = { 60, 20, 10 },
		passive = "Molten Body: physical hits without Iron Will can pass through you, and you never burn.",
		passiveKey = "Molten",
	},
	Rime = {
		name = "Rime Fruit", element = "Frost", rarity = "Legendary", price = 4_500_000, spawnWeight = 4,
		elemental = true, color = { 170, 230, 255 }, color2 = { 255, 255, 255 },
		passive = "Frostbound: the sea freezes under your feet so you never sink, and your hits chill enemies.",
		passiveKey = "Frostbound",
	},
	Tempest = {
		name = "Tempest Fruit", element = "Storm", rarity = "Mythic", price = 6_500_000, spawnWeight = 2,
		elemental = true, color = { 255, 245, 120 }, color2 = { 90, 110, 200 },
		passive = "Static Body: physical hits can pass through you, and you move 10% faster.",
		passiveKey = "Static",
	},
	Umbra = {
		name = "Umbra Fruit", element = "Shadow", rarity = "Mythic", price = 6_000_000, spawnWeight = 2,
		elemental = false, color = { 90, 40, 140 }, color2 = { 20, 10, 30 },
		passive = "Night Veil: your dodge dash travels farther and keeps you untouchable longer.",
		passiveKey = "NightVeil",
	},
	Gravitas = {
		name = "Gravitas Fruit", element = "Gravity", rarity = "Mythic", price = 7_000_000, spawnWeight = 2,
		elemental = false, color = { 160, 110, 255 }, color2 = { 40, 20, 80 },
		passive = "Heavy Presence: enemies near you are slowed by 15%.",
		passiveKey = "HeavyPresence",
	},
	Wildheart = {
		name = "Wildheart Fruit", element = "Beast", rarity = "Rare", price = 2_400_000, spawnWeight = 8,
		elemental = false, color = { 230, 170, 90 }, color2 = { 90, 50, 20 },
		passive = "Beast Blood: +15% max health and +10% damage on physical light and heavy attacks.",
		passiveKey = "BeastBlood",
	},
	Haze = {
		name = "Haze Fruit", element = "Smoke", rarity = "Rare", price = 2_800_000, spawnWeight = 8,
		elemental = true, color = { 200, 200, 205 }, color2 = { 110, 110, 120 },
		passive = "Drifting Body: physical hits can pass through you, and you fall slowly.",
		passiveKey = "Drifting",
	},
	Coil = {
		name = "Coil Fruit", element = "Spring", rarity = "Uncommon", price = 1_200_000, spawnWeight = 12,
		elemental = false, color = { 120, 255, 160 }, color2 = { 30, 90, 50 },
		passive = "Coiled Legs: you jump 45% higher and take no fall damage.",
		passiveKey = "Coiled",
	},
}

Styles.FruitRules = {
	ElementalPhaseChance = 0.35, -- chance a physical hit without Iron Will passes through an elemental user
	MaxStored = 3, -- fruits you can carry uneaten (Robux purchases may exceed this)
	WorldSpawnInterval = { 420, 900 }, -- seconds between world spawn attempts (random in range)
	WorldSpawnChance = 0.65, -- chance an attempt actually spawns a fruit
	WorldDespawnTime = 900,
	MaxWorldFruits = 3,
	HeavyPresenceRadius = 16,
	HeavyPresenceSlow = 0.15,
	BeastHealthBonus = 0.15,
	BeastDamageBonus = 0.10,
	StaticSpeedBonus = 0.10,
	CoiledJumpBonus = 0.45,
	NightVeilDashMult = 1.4,
	NightVeilIFrameBonus = 0.12,
	FrostboundIceLife = 2.5,
}

return Styles
