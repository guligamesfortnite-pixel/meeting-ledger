--!nonstrict
-- Core balance numbers. Every tunable gameplay number lives in a Config module.
-- This module must stay pure (no requires, no Roblox types) so it can be tested outside Studio.

local Balance = {}

Balance.GameName = "Tides of Infamy"
Balance.CurrencyName = "Doubloons"

Balance.MaxLevel = 300
Balance.StatPointsPerLevel = 3
Balance.StartingMoney = 2500
Balance.StatNames = { "Strength", "Defense", "Energy", "Fruit" }
-- Each stat may receive at most this many points (total points available = 3 * 299 = 897).
Balance.StatCap = 600

-- XP needed to go from `level` to `level + 1` = Base + Mult * level ^ Exp
Balance.XP = { Base = 120, Mult = 26, Exp = 1.62 }

Balance.Health = { Base = 120, PerLevel = 10, PerDefense = 16 }
Balance.Energy = { Base = 100, PerPoint = 4, RegenBase = 9, RegenPerPoint = 0.08 }

Balance.Damage = {
	LevelScale = 0.012, -- +1.2% damage per level above 1
	StrengthScale = 0.018, -- per Strength point (Physical moves)
	FruitScale = 0.02, -- per Fruit point (Fruit moves)
	MasteryScale = 0.004, -- per mastery level of the style/fruit used
	DefenseK = 300, -- reduction = def / (def + K)
	MaxReduction = 0.5,
	PvPMultiplier = 0.55, -- player-vs-player hits are softened so fights last
	MinDamage = 1,
	-- Fighters without a cursed fruit get these bonuses so skill can beat fruit power.
	UnboundPhysicalBonus = 0.15,
	UnboundEnergyRegenBonus = 0.25,
	UnboundDashCooldownMult = 0.8,
}

Balance.Combat = {
	LightInterval = 0.28, -- seconds between light attacks
	ComboReset = 0.9, -- combo resets if no light attack for this long
	ComboLength = 4,
	LightDamage = { 7, 7, 9, 13 },
	LightRange = 7.5,
	LightWindup = 0.08,
	FinisherKnockback = 55,
	HeavyDamage = 20,
	HeavyCooldown = 1.6,
	HeavyWindup = 0.32,
	HeavyRange = 8,
	HeavyLaunch = 58, -- heavy on the ground launches the target into the air (air combo starter)
	HeavyBreaksBlock = true,
	HitStun = 0.32,
	AirHangVelocity = 16, -- upward velocity given during air combos to stay airborne
	AirComboMaxHits = 8,
	BlockReduction = 0.75,
	BlockFrontDot = 0.1, -- attacker must be in front of the blocker (dot product)
	PostureMax = 100,
	PosturePerDamage = 1.6,
	PostureRegen = 18, -- per second when not blocking
	GuardBreakStun = 1.4,
	ParryWindow = 0.22,
	ParryStun = 1.1,
	DashCooldown = 1.1,
	DashIFrames = 0.26,
	DashSpeed = 95,
	DashDuration = 0.18,
	BlockWalkSpeed = 8,
	BaseWalkSpeed = 20,
	KillCreditWindow = 12, -- seconds a hit counts for kill credit
	CritChance = 0.06,
	CritMultiplier = 1.5,
}

Balance.Mastery = {
	MaxLevel = 100,
	Base = 40,
	Mult = 6,
	Exp = 1.35,
	XPPerHit = 5,
	XPPerSkillHit = 9,
	XPPerKill = 45,
	SkillUnlock = { Z = 1, X = 10, C = 30, V = 60 },
}

Balance.Rewards = {
	-- Kill rewards per NPC tier; scaled by NPC level in Logic/Progression.
	XPPerNpcLevel = 14,
	MoneyPerNpcLevel = 9,
	LowLevelPenaltyGap = 30, -- NPCs this many levels below you give 10% rewards
}

Balance.PvP = {
	MinLevel = 25, -- players below this level cannot hit or be hit by players
	SpawnProtection = 10, -- seconds of PvP immunity after spawning
}

Balance.Water = {
	SeaLevel = 0,
	SinkDepth = 3, -- fruit users take damage once this far below sea level over open water
	DrownPercentPerSecond = 0.12,
}

return Balance
