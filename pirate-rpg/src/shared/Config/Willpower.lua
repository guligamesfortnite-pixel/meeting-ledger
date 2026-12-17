--!nonstrict
-- Willpower: three original powers of the spirit.

local Willpower = {}

Willpower.MaxLevel = 50

-- XP to reach the next willpower level = Base + Mult * level ^ Exp
Willpower.Curve = { Base = 30, Mult = 12, Exp = 1.4 }

Willpower.IronWill = {
	name = "Iron Will",
	desc = "Coat your body and weapon in hardened will. More damage, more defense, and you can strike elemental bodies.",
	unlockLevel = 10, -- player level needed
	unlockCost = 150_000, -- Doubloons, paid once to the trainer
	energyDrainPerSecond = 2.5,
	damageBase = 0.08,
	damagePerLevel = 0.006, -- +0.6% per willpower level
	defenseBase = 0.05,
	defensePerLevel = 0.004,
	xpPerHit = 2,
}

Willpower.SixthSight = {
	name = "Sixth Sight",
	desc = "Sense enemies through walls and automatically dodge a limited number of attacks.",
	unlockLevel = 30,
	unlockCost = 600_000,
	energyDrainPerSecond = 2,
	senseRadiusBase = 70,
	senseRadiusPerLevel = 2,
	dodgesBase = 2,
	dodgesPerTenLevels = 1, -- +1 stored dodge every 10 levels
	rechargeSeconds = 6, -- seconds to restore one dodge
	xpPerDodge = 6,
}

Willpower.SovereignWill = {
	name = "Sovereign Will",
	desc = "A rare will that crashes over everyone nearby. Weak enemies collapse; strong ones stagger.",
	radius = 45,
	cooldown = 150,
	-- An NPC is "weak" if its level is below this fraction of yours (and it is not a boss).
	weakLevelRatio = 0.75,
	staggerTime = 2.0,
	playerStagger = 1.2,
	playerDamagePercent = 0.05,
	minLevel = 1,
}

-- Rolling for Sovereign Will. These exact numbers are shown to the player before every roll.
Willpower.Roll = {
	BaseChance = 0.04, -- 4% per roll
	PityAt = 25, -- the 25th roll in a row without success is guaranteed
	FreeRolls = 3,
}

return Willpower
