--!strict
-- Sovereign Will rolls with a pity guarantee. Pure: the caller provides the random number.

local RollLogic = {}

export type RollState = { free: number, paid: number, failStreak: number, total: number }

-- The exact odds shown to the player before every roll.
function RollLogic.odds(state: RollState, cfg: any): { chance: number, pityAt: number, rollsUntilGuaranteed: number, nextGuaranteed: boolean }
	local untilPity = math.max(1, cfg.PityAt - state.failStreak)
	return {
		chance = cfg.BaseChance,
		pityAt = cfg.PityAt,
		rollsUntilGuaranteed = untilPity,
		nextGuaranteed = untilPity <= 1,
	}
end

function RollLogic.available(state: RollState): number
	return math.max(0, state.free) + math.max(0, state.paid)
end

-- Performs one roll. Spends a free roll first, then a paid roll.
-- Returns ok, success, error message. Mutates `state` only when ok.
function RollLogic.roll(state: RollState, alreadyUnlocked: boolean, random01: number, cfg: any): (boolean, boolean, string?)
	if alreadyUnlocked then
		return false, false, "You already have Sovereign Will"
	end
	if RollLogic.available(state) <= 0 then
		return false, false, "No rolls left"
	end
	if type(random01) ~= "number" or random01 ~= random01 or random01 < 0 or random01 >= 1 then
		return false, false, "Bad random value"
	end
	if state.free > 0 then
		state.free -= 1
	else
		state.paid -= 1
	end
	state.total += 1
	local guaranteed = state.failStreak + 1 >= cfg.PityAt
	local success = guaranteed or random01 < cfg.BaseChance
	if success then
		state.failStreak = 0
	else
		state.failStreak += 1
	end
	return true, success, nil
end

return RollLogic
