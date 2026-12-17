--!strict
-- Levels, XP, stat points, mastery and derived stats. Pure: callers pass config tables in.

local Progression = {}

local function isFiniteNumber(n: any): boolean
	return type(n) == "number" and n == n and n ~= math.huge and n ~= -math.huge
end

-- XP needed to go from `level` to `level + 1`.
function Progression.xpToNext(level: number, xpCfg: { Base: number, Mult: number, Exp: number }): number
	return math.floor(xpCfg.Base + xpCfg.Mult * level ^ xpCfg.Exp)
end

-- Adds XP to a {level, xp, statPoints} record. Returns the number of levels gained.
function Progression.addXP(rec: { level: number, xp: number, statPoints: number }, amount: number, balance: any): number
	if not isFiniteNumber(amount) or amount <= 0 then
		return 0
	end
	if rec.level >= balance.MaxLevel then
		rec.xp = 0
		return 0
	end
	rec.xp += math.floor(amount)
	local gained = 0
	while rec.level < balance.MaxLevel do
		local need = Progression.xpToNext(rec.level, balance.XP)
		if rec.xp < need then
			break
		end
		rec.xp -= need
		rec.level += 1
		rec.statPoints += balance.StatPointsPerLevel
		gained += 1
	end
	if rec.level >= balance.MaxLevel then
		rec.xp = 0
	end
	return gained
end

-- Validates and applies a stat allocation. Returns ok, error message.
function Progression.allocate(rec: { statPoints: number, stats: { [string]: number } }, stat: string, amount: number, balance: any): (boolean, string?)
	if type(stat) ~= "string" or rec.stats[stat] == nil then
		return false, "Unknown stat"
	end
	if not isFiniteNumber(amount) or amount ~= math.floor(amount) or amount < 1 then
		return false, "Invalid amount"
	end
	if amount > rec.statPoints then
		return false, "Not enough points"
	end
	if rec.stats[stat] + amount > balance.StatCap then
		return false, "That stat is maxed"
	end
	rec.stats[stat] += amount
	rec.statPoints -= amount
	return true, nil
end

-- Total stat points a player of `level` should have earned (used to repair corrupted saves).
function Progression.totalPointsForLevel(level: number, balance: any): number
	return (level - 1) * balance.StatPointsPerLevel
end

function Progression.maxHealth(level: number, defense: number, balance: any, bonusMult: number?): number
	local h = balance.Health
	return math.floor((h.Base + h.PerLevel * (level - 1) + h.PerDefense * defense) * (1 + (bonusMult or 0)))
end

function Progression.maxEnergy(energyPoints: number, balance: any): number
	return balance.Energy.Base + balance.Energy.PerPoint * energyPoints
end

function Progression.energyRegen(energyPoints: number, balance: any, unbound: boolean): number
	local e = balance.Energy
	local r = e.RegenBase + e.RegenPerPoint * energyPoints
	if unbound then
		r *= 1 + balance.Damage.UnboundEnergyRegenBonus
	end
	return r
end

-- Mastery (per style / fruit).
function Progression.masteryToNext(level: number, m: any): number
	return math.floor(m.Base + m.Mult * level ^ m.Exp)
end

function Progression.addMastery(entry: { level: number, xp: number }, amount: number, m: any): number
	if not isFiniteNumber(amount) or amount <= 0 or entry.level >= m.MaxLevel then
		return 0
	end
	entry.xp += math.floor(amount)
	local gained = 0
	while entry.level < m.MaxLevel do
		local need = Progression.masteryToNext(entry.level, m)
		if entry.xp < need then
			break
		end
		entry.xp -= need
		entry.level += 1
		gained += 1
	end
	if entry.level >= m.MaxLevel then
		entry.xp = 0
	end
	return gained
end

function Progression.skillUnlocked(masteryLevel: number, slot: string, m: any): boolean
	local req = m.SkillUnlock[slot]
	return req ~= nil and masteryLevel >= req
end

-- Willpower levels use their own curve.
function Progression.willXPToNext(level: number, curve: any): number
	return math.floor(curve.Base + curve.Mult * level ^ curve.Exp)
end

function Progression.addWillXP(entry: { level: number, xp: number }, amount: number, curve: any, maxLevel: number): number
	if not isFiniteNumber(amount) or amount <= 0 or entry.level >= maxLevel then
		return 0
	end
	entry.xp += amount
	local gained = 0
	while entry.level < maxLevel do
		local need = Progression.willXPToNext(entry.level, curve)
		if entry.xp < need then
			break
		end
		entry.xp -= need
		entry.level += 1
		gained += 1
	end
	return gained
end

-- XP / money for killing an NPC.
function Progression.npcRewards(npcLevel: number, playerLevel: number, isBoss: boolean, balance: any): (number, number)
	local r = balance.Rewards
	local xp = r.XPPerNpcLevel * npcLevel * (isBoss and 12 or 1)
	local money = r.MoneyPerNpcLevel * npcLevel * (isBoss and 15 or 1)
	if playerLevel - npcLevel >= r.LowLevelPenaltyGap then
		xp *= 0.1
		money *= 0.1
	end
	return math.floor(xp), math.floor(money)
end

return Progression
