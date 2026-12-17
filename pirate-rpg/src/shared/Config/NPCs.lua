--!nonstrict
-- Every enemy type. All names are original to this game.
-- hp = (HpBase + HpPerLevel * level) * hpMult. Damage scales by DamagePerLevel.

local NPCs = {}

NPCs.HpBase = 80
NPCs.HpPerLevel = 14
NPCs.GlobalDamageMult = 1.6 -- NPCs have no stat points, so their hits are scaled up to stay threatening
NPCs.DefensePerLevel = 0.8 -- NPC defense points per level
NPCs.LightBase = 6
NPCs.LightPerLevel = 0.32
NPCs.AIRate = 0.15 -- seconds between AI decisions
NPCs.MinSpawnDistanceFromPlayers = 40
NPCs.DespawnCorpseTime = 4

-- Colors: {R,G,B}. hat: "Bandana" | "Tricorn" | "NavyCap" | "OfficerCap" | "Horned" | "Hood" | "AdmiralHat" | nil
NPCs.Types = {
	------------------------------------------------ Driftwood Harbor (1-15)
	DeckhandBrute = { name = "Deckhand Brute", faction = "Pirate", level = 3, weapon = "Fists", hat = "Bandana",
		shirt = { 140, 60, 50 }, pants = { 70, 60, 50 }, speed = 15, moves = {}, blockChance = 0.05, dodgeChance = 0.0, respawn = 20 },
	CutlassRaider = { name = "Cutlass Raider", faction = "Pirate", level = 8, weapon = "Sword", hat = "Bandana",
		shirt = { 180, 160, 120 }, pants = { 50, 50, 70 }, speed = 16, moves = { "Swordsman_Z" }, blockChance = 0.1, dodgeChance = 0.05, respawn = 20 },
	BanditGunner = { name = "Bandit Gunner", faction = "Pirate", level = 12, weapon = "Pistol", hat = "Tricorn",
		shirt = { 90, 70, 50 }, pants = { 40, 40, 40 }, speed = 15, moves = { "Gunner_Z" }, ranged = true, blockChance = 0.05, dodgeChance = 0.1, respawn = 22 },
	BossMoll = { name = "Captain Moll Brinetooth", faction = "Pirate", level = 15, weapon = "Sword", hat = "Tricorn", boss = true,
		shirt = { 120, 20, 30 }, pants = { 30, 30, 30 }, speed = 17, hpMult = 8, damageMult = 1.3, scale = 1.25,
		moves = { "Swordsman_Z", "Swordsman_X", "Swordsman_C" }, blockChance = 0.25, dodgeChance = 0.15, bounty = 30_000_000, respawn = 300 },

	------------------------------------------------ Coral Shoals (15-40)
	ReefMarauder = { name = "Reef Marauder", faction = "Pirate", level = 20, weapon = "Sword", hat = "Bandana",
		shirt = { 60, 160, 170 }, pants = { 200, 190, 150 }, speed = 16, moves = { "Swordsman_Z" }, blockChance = 0.12, dodgeChance = 0.08, respawn = 20 },
	NavyRecruit = { name = "Navy Recruit", faction = "Navy", level = 25, weapon = "Rifle", hat = "NavyCap",
		shirt = { 240, 240, 245 }, pants = { 40, 60, 130 }, speed = 15, moves = { "Navy_Rifle" }, ranged = true, blockChance = 0.1, dodgeChance = 0.05, respawn = 20 },
	CoralCorsair = { name = "Coral Corsair", faction = "Pirate", level = 32, weapon = "Fists", hat = "Bandana",
		shirt = { 230, 120, 110 }, pants = { 60, 80, 90 }, speed = 17, moves = { "Brawler_Z", "Brawler_X" }, blockChance = 0.15, dodgeChance = 0.1, respawn = 22 },
	BossYsolde = { name = "Warden Ysolde Coralhart", faction = "Pirate", level = 40, weapon = "Sword", hat = "Hood", boss = true,
		shirt = { 255, 130, 140 }, pants = { 40, 110, 120 }, speed = 18, hpMult = 8, damageMult = 1.3, scale = 1.25,
		moves = { "Swordsman_Z", "Swordsman_X", "Swordsman_C", "Swordsman_V" }, blockChance = 0.3, dodgeChance = 0.18, bounty = 80_000_000, respawn = 300 },

	------------------------------------------------ Ashen Peak (40-90)
	AshlandRaider = { name = "Ashland Raider", faction = "Pirate", level = 50, weapon = "Sword", hat = "Hood",
		shirt = { 70, 60, 60 }, pants = { 40, 30, 30 }, speed = 16, moves = { "Swordsman_Z", "Swordsman_X" }, blockChance = 0.15, dodgeChance = 0.1, respawn = 20 },
	NavyGunner = { name = "Navy Gunner", faction = "Navy", level = 60, weapon = "Rifle", hat = "NavyCap",
		shirt = { 240, 240, 245 }, pants = { 40, 60, 130 }, speed = 15, moves = { "Navy_Rifle", "Navy_Cannonade" }, ranged = true, blockChance = 0.1, dodgeChance = 0.1, respawn = 20 },
	CinderCultist = { name = "Cinder Cultist", faction = "Pirate", level = 75, weapon = "Fists", hat = "Hood",
		shirt = { 150, 40, 20 }, pants = { 60, 20, 10 }, speed = 16, moves = { "Cinder_Z", "Cinder_X" }, blockChance = 0.12, dodgeChance = 0.12, respawn = 22 },
	BossDask = { name = "Pyrelord Dask", faction = "Pirate", level = 90, weapon = "Fists", hat = "Horned", boss = true,
		shirt = { 200, 50, 10 }, pants = { 50, 20, 10 }, speed = 18, hpMult = 9, damageMult = 1.35, scale = 1.35, ironWill = true,
		moves = { "Cinder_Z", "Cinder_X", "Cinder_C", "Cinder_V" }, blockChance = 0.3, dodgeChance = 0.2, bounty = 200_000_000, respawn = 360 },

	------------------------------------------------ Frostfang Isle (90-150)
	FrostReaver = { name = "Frost Reaver", faction = "Pirate", level = 100, weapon = "Sword", hat = "Horned",
		shirt = { 200, 220, 235 }, pants = { 70, 80, 100 }, speed = 16, moves = { "Swordsman_X", "Swordsman_C" }, blockChance = 0.18, dodgeChance = 0.1, respawn = 20 },
	NavyLieutenant = { name = "Navy Lieutenant", faction = "Navy", level = 115, weapon = "Sword", hat = "OfficerCap",
		shirt = { 245, 245, 250 }, pants = { 30, 50, 120 }, speed = 17, moves = { "Swordsman_Z", "Swordsman_X", "Navy_Cannonade" }, blockChance = 0.25, dodgeChance = 0.15, ironWill = true, respawn = 24 },
	IcePeltBrute = { name = "Ice-Pelt Brute", faction = "Pirate", level = 130, weapon = "Fists", hat = "Horned",
		shirt = { 230, 235, 240 }, pants = { 90, 80, 70 }, speed = 15, scale = 1.2, moves = { "Brawler_Z", "Brawler_C", "Rime_Z" }, blockChance = 0.2, dodgeChance = 0.05, respawn = 24 },
	BossHalvard = { name = "Jarl Halvard Rimeborn", faction = "Pirate", level = 150, weapon = "Sword", hat = "Horned", boss = true,
		shirt = { 180, 220, 255 }, pants = { 50, 60, 90 }, speed = 18, hpMult = 9, damageMult = 1.35, scale = 1.4, ironWill = true,
		moves = { "Rime_Z", "Rime_X", "Rime_C", "Rime_V", "Swordsman_X" }, blockChance = 0.32, dodgeChance = 0.2, bounty = 400_000_000, respawn = 360 },

	------------------------------------------------ Thunderveil Reach (150-220)
	StormZealot = { name = "Storm Zealot", faction = "Pirate", level = 160, weapon = "Fists", hat = "Hood",
		shirt = { 70, 80, 140 }, pants = { 30, 30, 60 }, speed = 17, moves = { "Tempest_Z", "Brawler_X" }, blockChance = 0.18, dodgeChance = 0.15, respawn = 20 },
	NavyCommander = { name = "Navy Commander", faction = "Navy", level = 180, weapon = "Sword", hat = "OfficerCap",
		shirt = { 250, 250, 250 }, pants = { 25, 40, 110 }, speed = 18, moves = { "Swordsman_X", "Swordsman_C", "Swordsman_V" }, blockChance = 0.3, dodgeChance = 0.18, ironWill = true, respawn = 24 },
	SkyDuelist = { name = "Sky Pirate Duelist", faction = "Pirate", level = 200, weapon = "Pistol", hat = "Tricorn",
		shirt = { 90, 30, 90 }, pants = { 30, 30, 30 }, speed = 19, ranged = true, moves = { "Gunner_Z", "Gunner_X", "Gunner_C" }, blockChance = 0.2, dodgeChance = 0.25, respawn = 24 },
	BossVex = { name = "Captain Vex Stormcaller", faction = "Pirate", level = 220, weapon = "Sword", hat = "Tricorn", boss = true,
		shirt = { 60, 60, 120 }, pants = { 20, 20, 40 }, speed = 20, hpMult = 10, damageMult = 1.4, scale = 1.3, ironWill = true,
		moves = { "Tempest_Z", "Tempest_X", "Tempest_C", "Tempest_V", "Swordsman_X" }, blockChance = 0.35, dodgeChance = 0.25, bounty = 700_000_000, respawn = 420 },

	------------------------------------------------ Bastion of Tides, the Navy fortress (220-300)
	FortressMarine = { name = "Fortress Marine", faction = "Navy", level = 235, weapon = "Rifle", hat = "NavyCap",
		shirt = { 245, 245, 250 }, pants = { 35, 55, 125 }, speed = 16, ranged = true, moves = { "Navy_Rifle", "Navy_Cannonade" }, blockChance = 0.2, dodgeChance = 0.12, ironWill = true, respawn = 20 },
	MarineElite = { name = "Marine Elite", faction = "Navy", level = 255, weapon = "Sword", hat = "NavyCap",
		shirt = { 245, 245, 250 }, pants = { 25, 40, 110 }, speed = 18, moves = { "Swordsman_X", "Swordsman_C", "Brawler_V" }, blockChance = 0.3, dodgeChance = 0.18, ironWill = true, respawn = 22 },
	MarineCaptain = { name = "Marine Captain", faction = "Navy", level = 275, weapon = "Sword", hat = "OfficerCap",
		shirt = { 250, 250, 255 }, pants = { 20, 30, 90 }, speed = 19, scale = 1.1, moves = { "Swordsman_Z", "Swordsman_X", "Swordsman_V", "Gravitas_Z" }, blockChance = 0.35, dodgeChance = 0.2, ironWill = true, respawn = 26 },
	BossHessa = { name = "Commodore Hessa Varn", faction = "Navy", level = 300, weapon = "Sword", hat = "AdmiralHat", boss = true,
		shirt = { 255, 255, 255 }, pants = { 20, 30, 80 }, speed = 20, hpMult = 12, damageMult = 1.5, scale = 1.4, ironWill = true,
		moves = { "Gravitas_Z", "Gravitas_X", "Gravitas_C", "Swordsman_V", "Swordsman_X" }, blockChance = 0.4, dodgeChance = 0.25, bounty = 1_200_000_000, respawn = 480 },

	------------------------------------------------ Bounty hunters (level follows the hunted player)
	HunterMarine = { name = "Navy Hunter", faction = "Navy", kind = "Hunter", level = 0, weapon = "Rifle", hat = "NavyCap",
		shirt = { 245, 245, 250 }, pants = { 30, 50, 120 }, speed = 18, ranged = true, moves = { "Navy_Rifle" }, blockChance = 0.15, dodgeChance = 0.12, ironWill = true },
	HunterOfficer = { name = "Navy Hunter Officer", faction = "Navy", kind = "Hunter", level = 0, levelBonus = 10, weapon = "Sword", hat = "OfficerCap",
		shirt = { 250, 250, 255 }, pants = { 25, 40, 110 }, speed = 19, moves = { "Swordsman_X", "Swordsman_C", "Navy_Cannonade" }, blockChance = 0.3, dodgeChance = 0.18, ironWill = true, hpMult = 2 },
	ViceAdmiralBlackwater = { name = "Vice Admiral Oren Blackwater", faction = "Navy", kind = "Hunter", level = 0, levelBonus = 25, weapon = "Sword", hat = "AdmiralHat", boss = true,
		shirt = { 255, 255, 255 }, pants = { 20, 30, 70 }, speed = 20, hpMult = 10, damageMult = 1.4, scale = 1.35, ironWill = true, leaper = true,
		moves = { "Gravitas_Z", "Gravitas_X", "Gravitas_V", "Swordsman_X" }, blockChance = 0.4, dodgeChance = 0.25, bounty = 900_000_000 },
	AdmiralAshgrave = { name = "Admiral Seraphine Ashgrave", faction = "Navy", kind = "Hunter", level = 0, levelBonus = 40, weapon = "Sword", hat = "AdmiralHat", boss = true,
		shirt = { 255, 255, 255 }, pants = { 40, 10, 50 }, speed = 21, hpMult = 13, damageMult = 1.55, scale = 1.4, ironWill = true, leaper = true,
		moves = { "Umbra_Z", "Umbra_X", "Umbra_C", "Umbra_V", "Tempest_X" }, blockChance = 0.45, dodgeChance = 0.3, bounty = 2_000_000_000 },
	GrandAdmiralSteelwake = { name = "Grand Admiral Corvane Steelwake", faction = "Navy", kind = "Hunter", level = 0, levelBonus = 60, weapon = "Fists", hat = "AdmiralHat", boss = true,
		shirt = { 255, 255, 255 }, pants = { 15, 20, 50 }, speed = 22, hpMult = 16, damageMult = 1.7, scale = 1.5, ironWill = true, leaper = true, sovereign = true,
		moves = { "Brawler_Z", "Brawler_X", "Brawler_C", "Brawler_V", "Gravitas_V" }, blockChance = 0.5, dodgeChance = 0.3, bounty = 5_000_000_000 },
}

NPCs.Defaults = {
	hpMult = 1, damageMult = 1, scale = 1, aggroRadius = 55, leashRadius = 110, attackRange = 7,
	rangedRange = 60, skillChance = 0.22, kind = nil :: string?,
}

return NPCs
