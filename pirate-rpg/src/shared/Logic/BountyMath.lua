--!strict
-- Bounty arithmetic. Pure.

local BountyMath = {}

local function clamp(n: number, lo: number, hi: number): number
	if n ~= n then
		return lo
	end
	return math.max(lo, math.min(hi, n))
end

function BountyMath.clamp(b: number, cfg: any): number
	return math.floor(clamp(b, cfg.Starting, cfg.Max))
end

-- Bounty for defeating an NPC.
function BountyMath.npcReward(npcLevel: number, faction: string, isBoss: boolean, bossBounty: number?, playerLevel: number, cfg: any): number
	local reward
	if isBoss and bossBounty then
		reward = bossBounty
	else
		reward = cfg.PerNpcLevel * npcLevel * (cfg.KindMult[faction] or 1)
	end
	if playerLevel - npcLevel >= cfg.LowLevelGap then
		reward *= cfg.LowLevelMult
	end
	return math.floor(reward)
end

-- Removes kill timestamps older than the farm window. Returns a new list.
function BountyMath.pruneHistory(history: { number }?, now: number, window: number): { number }
	local out = {}
	if history then
		for _, t in history do
			if type(t) == "number" and now - t < window and t <= now then
				table.insert(out, t)
			end
		end
	end
	return out
end

-- Bounty transfer when a player defeats another player.
-- `history` = timestamps of earlier kills of this same victim by this killer.
-- Returns gain for killer, loss for victim, and the updated history.
function BountyMath.pvpTransfer(
	killerBounty: number,
	victimBounty: number,
	killerLevel: number,
	victimLevel: number,
	history: { number }?,
	now: number,
	cfg: any
): (number, number, { number })
	local p = cfg.PvP
	local recent = BountyMath.pruneHistory(history, now, p.FarmWindow)
	local index = #recent + 1
	local mult = p.FarmMultipliers[math.min(index, #p.FarmMultipliers)]
	table.insert(recent, now)

	if victimLevel < killerLevel * p.MinVictimLevelRatio then
		mult = 0
	end

	local gain = math.floor(math.min(p.MaxGain, victimBounty * p.StealShare) * mult)
	gain = math.min(gain, cfg.Max - killerBounty)
	gain = math.max(0, gain)

	local loss = 0
	if mult > 0 then
		loss = math.floor(victimBounty * p.VictimLossShare)
		loss = math.max(0, math.min(loss, victimBounty - cfg.Starting))
	end
	return gain, loss, recent
end

-- Keeps the per-killer victim log bounded. `log` maps victim id -> timestamps.
function BountyMath.trimLog(log: { [string]: { number } }, now: number, cfg: any): { [string]: { number } }
	local out: { [string]: { number } } = {}
	local count = 0
	for k, list in log do
		local pruned = BountyMath.pruneHistory(list, now, cfg.PvP.FarmWindow)
		if #pruned > 0 and count < cfg.PvP.MaxTrackedVictims then
			out[k] = pruned
			count += 1
		end
	end
	return out
end

-- Highest hunter tier the bounty qualifies for (index, tier) or nil.
function BountyMath.hunterTier(bounty: number, tiers: { any }): (number?, any)
	local best, bestTier = nil, nil
	for i, t in tiers do
		if bounty >= t.min then
			best, bestTier = i, t
		end
	end
	return best, bestTier
end

function BountyMath.crewTotal(bounties: { number }): number
	local sum = 0
	for _, b in bounties do
		if type(b) == "number" and b == b then
			sum += b
		end
	end
	return sum
end

-- Crew battle: share of the losing crew's bounty given to each winner.
function BountyMath.crewBattleGain(loserCrewBounty: number, winners: number, cfg: any): number
	if winners <= 0 then
		return 0
	end
	local cb = cfg.CrewBattle
	local each = loserCrewBounty * cb.LoserShare / winners + cb.FlatPrize
	return math.floor(math.min(each, cb.MaxGainPerMember))
end

return BountyMath
