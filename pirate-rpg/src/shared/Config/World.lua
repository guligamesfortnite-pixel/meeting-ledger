--!nonstrict
-- World layout. Positions are {x, z} offsets in studs from each island's center; sea level is Y = 0.
-- The server builds everything in Server/Services/WorldService from this data.

local World = {}

World.SeaLevel = 0
World.SeaDepth = 44
World.SeaBounds = { minX = -1700, maxX = 2200, minZ = -2100, maxZ = 1900 }
World.GroundHeight = 6 -- top of island ground above sea level

World.StartIsland = "Driftwood"

World.IslandOrder = { "Driftwood", "Coral", "Ashen", "Frostfang", "Thunderveil", "Bastion" }

World.Islands = {
	Driftwood = {
		name = "Driftwood Harbor", levels = { 1, 15 }, center = { 0, 0 }, radius = 230, theme = "Grass",
		-- The start harbor: a large safe zone over the whole town.
		safeZone = { offset = { 0, 0 }, radius = 105 },
		spawn = { 0, 20 }, dock = { 0, 205 }, shipSpawn = { 0, 285 },
		questGiver = { 18, 30 }, shipwright = { -20, 150 }, fruitDealer = { 30, -10 }, trainer = { -30, -20 },
		cosmeticShop = { 40, 40 }, wantedBoard = { 0, -35 },
		camps = {
			{ offset = { 150, -60 }, npc = "DeckhandBrute", count = 5 },
			{ offset = { -150, -90 }, npc = "CutlassRaider", count = 4 },
			{ offset = { 40, -170 }, npc = "BanditGunner", count = 4 },
		},
		boss = { offset = { -90, -175 }, npc = "BossMoll" },
		chests = { { 180, 40 }, { -180, 30 }, { 100, -150 }, { -60, -190 } },
		fruitSpots = { { 140, 100 }, { -120, 120 }, { 170, -130 } },
		houses = 9,
	},
	Coral = {
		name = "Coral Shoals", levels = { 15, 40 }, center = { 950, -350 }, radius = 210, theme = "Beach",
		safeZone = { offset = { -150, 60 }, radius = 45 },
		spawn = { -150, 60 }, dock = { -195, 60 }, shipSpawn = { -275, 60 },
		questGiver = { -140, 80 },
		camps = {
			{ offset = { 60, -80 }, npc = "ReefMarauder", count = 5 },
			{ offset = { 100, 90 }, npc = "NavyRecruit", count = 4 },
			{ offset = { -20, 150 }, npc = "CoralCorsair", count = 4 },
		},
		boss = { offset = { 130, -10 }, npc = "BossYsolde" },
		chests = { { 150, 120 }, { -40, -160 }, { 170, -100 } },
		fruitSpots = { { 20, 20 }, { -60, -110 } },
		houses = 4,
	},
	Ashen = {
		name = "Ashen Peak", levels = { 40, 90 }, center = { 1550, 550 }, radius = 240, theme = "Volcanic",
		safeZone = { offset = { -170, -90 }, radius = 45 },
		spawn = { -170, -90 }, dock = { -210, -115 }, shipSpawn = { -285, -160 },
		questGiver = { -160, -70 },
		camps = {
			{ offset = { -60, 120 }, npc = "AshlandRaider", count = 5 },
			{ offset = { 140, 100 }, npc = "NavyGunner", count = 4 },
			{ offset = { 150, -110 }, npc = "CinderCultist", count = 4 },
		},
		boss = { offset = { 40, -20 }, npc = "BossDask" },
		chests = { { -100, 170 }, { 190, 20 }, { 20, -190 } },
		fruitSpots = { { -120, 40 }, { 100, -170 } },
		houses = 3,
	},
	Frostfang = {
		name = "Frostfang Isle", levels = { 90, 150 }, center = { 650, 1350 }, radius = 225, theme = "Snow",
		safeZone = { offset = { 0, -170 }, radius = 45 },
		spawn = { 0, -170 }, dock = { 0, -205 }, shipSpawn = { 0, -285 },
		questGiver = { 20, -160 },
		camps = {
			{ offset = { -120, -40 }, npc = "FrostReaver", count = 5 },
			{ offset = { 120, -30 }, npc = "NavyLieutenant", count = 4 },
			{ offset = { 0, 130 }, npc = "IcePeltBrute", count = 4 },
		},
		boss = { offset = { 0, 40 }, npc = "BossHalvard" },
		chests = { { -170, 80 }, { 170, 90 }, { -60, 190 } },
		fruitSpots = { { 100, 160 }, { -150, -120 } },
		houses = 4,
	},
	Thunderveil = {
		name = "Thunderveil Reach", levels = { 150, 220 }, center = { -750, 1150 }, radius = 215, theme = "Storm",
		safeZone = { offset = { 170, 0 }, radius = 45 },
		spawn = { 170, 0 }, dock = { 200, 0 }, shipSpawn = { 280, 0 },
		questGiver = { 160, 20 },
		camps = {
			{ offset = { 40, 120 }, npc = "StormZealot", count = 5 },
			{ offset = { 40, -120 }, npc = "NavyCommander", count = 4 },
			{ offset = { -120, 60 }, npc = "SkyDuelist", count = 4 },
		},
		boss = { offset = { -80, -60 }, npc = "BossVex" },
		chests = { { -170, -40 }, { 0, 190 }, { 60, -180 } },
		fruitSpots = { { -40, 150 }, { -150, -110 } },
		houses = 3,
	},
	Bastion = {
		name = "Bastion of Tides", levels = { 220, 300 }, center = { -950, -750 }, radius = 200, theme = "Fortress",
		safeZone = { offset = { 160, 120 }, radius = 40 },
		spawn = { 160, 120 }, dock = { 180, 140 }, shipSpawn = { 245, 200 },
		questGiver = { 150, 100 },
		camps = {
			{ offset = { 60, -60 }, npc = "FortressMarine", count = 6 },
			{ offset = { -80, 60 }, npc = "MarineElite", count = 5 },
			{ offset = { -90, -90 }, npc = "MarineCaptain", count = 3 },
		},
		boss = { offset = { 0, 0 }, npc = "BossHessa" },
		chests = { { 120, -140 }, { -160, 20 }, { 30, 160 } },
		fruitSpots = { { -40, -150 } },
		houses = 0,
	},
}

-- Crew battles happen at sea in this ring, far from every island.
World.BattleArena = { center = { 350, -1600 }, radius = 300 }

World.Chest = { RespawnSeconds = 240, MoneyBase = 1500, MoneyPerIslandLevel = 900, FruitChance = 0.01, XPBase = 150 }

World.DayLength = 1200 -- seconds for a full day/night cycle

return World
