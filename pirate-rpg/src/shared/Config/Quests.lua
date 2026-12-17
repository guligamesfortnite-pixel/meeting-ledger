--!nonstrict
-- Quests offered by each island's quest giver. The giver offers the highest quest you qualify for.
-- kind: "Kill" (defeat `count` of `target`), "Boss" (defeat the island boss), "Chest" (open `count` chests on any island)

local Quests = {}

Quests.Givers = {
	Driftwood = { name = "Harbormaster Tobin", shirt = { 90, 120, 160 } },
	Coral = { name = "Old Reef-Keeper Nessa", shirt = { 80, 170, 170 } },
	Ashen = { name = "Ashwalker Brannoc", shirt = { 120, 60, 40 } },
	Frostfang = { name = "Huntress Liv", shirt = { 200, 220, 240 } },
	Thunderveil = { name = "Stormwatcher Iro", shirt = { 70, 80, 140 } },
	Bastion = { name = "Turncoat Quartermaster Fenn", shirt = { 200, 200, 210 } },
}

Quests.List = {
	{ id = "D1", island = "Driftwood", minLevel = 1, kind = "Kill", target = "DeckhandBrute", count = 5, xp = 600, money = 3000, bounty = 500_000 },
	{ id = "D2", island = "Driftwood", minLevel = 6, kind = "Kill", target = "CutlassRaider", count = 6, xp = 1600, money = 6000, bounty = 1_000_000 },
	{ id = "D3", island = "Driftwood", minLevel = 10, kind = "Kill", target = "BanditGunner", count = 6, xp = 3200, money = 9000, bounty = 1_500_000 },
	{ id = "D4", island = "Driftwood", minLevel = 13, kind = "Boss", target = "BossMoll", count = 1, xp = 8000, money = 25000, bounty = 5_000_000 },
	{ id = "D5", island = "Driftwood", minLevel = 1, kind = "Chest", count = 3, xp = 900, money = 5000, bounty = 0 },

	{ id = "C1", island = "Coral", minLevel = 15, kind = "Kill", target = "ReefMarauder", count = 7, xp = 9000, money = 20000, bounty = 3_000_000 },
	{ id = "C2", island = "Coral", minLevel = 22, kind = "Kill", target = "NavyRecruit", count = 7, xp = 15000, money = 30000, bounty = 5_000_000 },
	{ id = "C3", island = "Coral", minLevel = 28, kind = "Kill", target = "CoralCorsair", count = 7, xp = 24000, money = 42000, bounty = 7_000_000 },
	{ id = "C4", island = "Coral", minLevel = 36, kind = "Boss", target = "BossYsolde", count = 1, xp = 60000, money = 120000, bounty = 15_000_000 },

	{ id = "A1", island = "Ashen", minLevel = 40, kind = "Kill", target = "AshlandRaider", count = 8, xp = 60000, money = 90000, bounty = 10_000_000 },
	{ id = "A2", island = "Ashen", minLevel = 55, kind = "Kill", target = "NavyGunner", count = 8, xp = 95000, money = 130000, bounty = 15_000_000 },
	{ id = "A3", island = "Ashen", minLevel = 70, kind = "Kill", target = "CinderCultist", count = 8, xp = 150000, money = 180000, bounty = 20_000_000 },
	{ id = "A4", island = "Ashen", minLevel = 82, kind = "Boss", target = "BossDask", count = 1, xp = 320000, money = 450000, bounty = 40_000_000 },

	{ id = "F1", island = "Frostfang", minLevel = 90, kind = "Kill", target = "FrostReaver", count = 8, xp = 260000, money = 300000, bounty = 30_000_000 },
	{ id = "F2", island = "Frostfang", minLevel = 108, kind = "Kill", target = "NavyLieutenant", count = 8, xp = 360000, money = 380000, bounty = 40_000_000 },
	{ id = "F3", island = "Frostfang", minLevel = 125, kind = "Kill", target = "IcePeltBrute", count = 8, xp = 480000, money = 460000, bounty = 50_000_000 },
	{ id = "F4", island = "Frostfang", minLevel = 140, kind = "Boss", target = "BossHalvard", count = 1, xp = 900000, money = 1_000_000, bounty = 90_000_000 },

	{ id = "T1", island = "Thunderveil", minLevel = 150, kind = "Kill", target = "StormZealot", count = 9, xp = 800000, money = 800000, bounty = 70_000_000 },
	{ id = "T2", island = "Thunderveil", minLevel = 172, kind = "Kill", target = "NavyCommander", count = 9, xp = 1_050_000, money = 1_000_000, bounty = 90_000_000 },
	{ id = "T3", island = "Thunderveil", minLevel = 195, kind = "Kill", target = "SkyDuelist", count = 9, xp = 1_350_000, money = 1_250_000, bounty = 110_000_000 },
	{ id = "T4", island = "Thunderveil", minLevel = 210, kind = "Boss", target = "BossVex", count = 1, xp = 2_400_000, money = 2_500_000, bounty = 180_000_000 },

	{ id = "B1", island = "Bastion", minLevel = 220, kind = "Kill", target = "FortressMarine", count = 10, xp = 2_000_000, money = 2_000_000, bounty = 150_000_000 },
	{ id = "B2", island = "Bastion", minLevel = 245, kind = "Kill", target = "MarineElite", count = 10, xp = 2_600_000, money = 2_600_000, bounty = 200_000_000 },
	{ id = "B3", island = "Bastion", minLevel = 268, kind = "Kill", target = "MarineCaptain", count = 8, xp = 3_300_000, money = 3_200_000, bounty = 260_000_000 },
	{ id = "B4", island = "Bastion", minLevel = 285, kind = "Boss", target = "BossHessa", count = 1, xp = 6_000_000, money = 6_000_000, bounty = 400_000_000 },
}

return Quests
