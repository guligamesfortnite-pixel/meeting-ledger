--!nonstrict
-- Bounty rules. Bounties are whole Doubloon amounts and can reach the billions.

local Bounty = {}

Bounty.Starting = 3_000_000
Bounty.Max = 999_000_000_000 -- hard ceiling (999 billion)

-- NPC kills: reward = PerNpcLevel * npcLevel * kindMult (bosses use their own `bounty` value).
Bounty.PerNpcLevel = 25_000
Bounty.KindMult = { Pirate = 1.0, Navy = 1.25, Hunter = 2.0 }
Bounty.LowLevelGap = 30 -- NPCs this many levels below you give LowLevelMult of the reward
Bounty.LowLevelMult = 0.1

-- Player kills
Bounty.PvP = {
	StealShare = 0.08, -- killer gains 8% of the victim's bounty
	MaxGain = 500_000_000,
	VictimLossShare = 0.04, -- the victim loses 4% (never below Starting)
	MinVictimLevelRatio = 0.5, -- no bounty for victims below half your level
	-- Anti-farming: kills of the same victim within the window give a shrinking share.
	FarmWindow = 1800, -- seconds
	FarmMultipliers = { 1.0, 0.5, 0.0 }, -- 1st, 2nd, 3rd+ kill of the same victim in the window
	MaxTrackedVictims = 40,
}

-- Crew battle: winners split this share of the losing crew's total bounty, plus a flat prize.
Bounty.CrewBattle = { LoserShare = 0.05, MaxGainPerMember = 800_000_000, FlatPrize = 10_000_000, MoneyPrize = 750_000 }

-- Navy hunters chase players whose bounty reaches these tiers.
Bounty.HunterTiers = {
	{ min = 50_000_000, name = "Navy Patrol", squad = { "HunterMarine", "HunterMarine", "HunterMarine" } },
	{ min = 200_000_000, name = "Navy Pursuit Unit", squad = { "HunterOfficer", "HunterMarine", "HunterMarine", "HunterMarine" } },
	{ min = 600_000_000, name = "Navy Warship", squad = { "HunterOfficer", "HunterOfficer", "HunterMarine" }, warship = true },
	{ min = 1_500_000_000, name = "Vice Admiral Oren Blackwater", squad = { "ViceAdmiralBlackwater", "HunterOfficer" }, warship = true },
	{ min = 4_000_000_000, name = "Admiral Seraphine Ashgrave", squad = { "AdmiralAshgrave", "HunterOfficer", "HunterOfficer" }, warship = true },
	{ min = 10_000_000_000, name = "Grand Admiral Corvane Steelwake", squad = { "GrandAdmiralSteelwake", "AdmiralAshgrave" }, warship = true },
}
Bounty.Hunt = {
	CheckInterval = 60,
	PlayerCooldown = 300, -- seconds between hunts on the same player
	Lifetime = 240, -- hunters give up after this many seconds
	SpawnMin = 80,
	SpawnMax = 140,
}

Bounty.Leaderboard = { Size = 50, RefreshSeconds = 120, PosterCount = 8 }

return Bounty
