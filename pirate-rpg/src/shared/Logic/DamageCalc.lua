--!strict
-- The one damage formula used for every hit in the game. Pure.

local DamageCalc = {}

export type HitInput = {
	base: number,
	scaling: string, -- "Physical" | "Fruit" | "True"
	attackerLevel: number,
	strength: number,
	fruitPower: number,
	mastery: number,
	attackerIronWill: number, -- 0 when off, otherwise willpower level
	unbound: boolean, -- attacker has no fruit
	attackerBuff: number?, -- extra damage fraction (e.g. beast form)
	npcMult: number?, -- NPC damage multiplier (NPC attackers only)
	defense: number, -- defender Defense points
	defenderIronWill: number, -- 0 when off
	defenderBuff: number?, -- extra reduction fraction (e.g. beast form)
	blocking: boolean,
	pvp: boolean,
	crit: boolean?,
}

export type HitResult = { damage: number, blocked: boolean, crit: boolean }

function DamageCalc.compute(i: HitInput, balance: any, will: any): HitResult
	local d = balance.Damage
	local base = math.max(0, i.base)
	if i.scaling == "True" then
		-- Fixed damage (e.g. a share of max health): only PvP softening applies.
		local dmg = base * (if i.pvp then d.PvPMultiplier else 1)
		return { damage = math.max(d.MinDamage, math.floor(dmg + 0.5)), blocked = false, crit = false }
	end
	local mult = 1 + d.LevelScale * math.max(0, i.attackerLevel - 1)

	if i.scaling == "Physical" then
		mult *= 1 + d.StrengthScale * i.strength
		if i.unbound then
			mult *= 1 + d.UnboundPhysicalBonus
		end
	elseif i.scaling == "Fruit" then
		mult *= 1 + d.FruitScale * i.fruitPower
	end

	mult *= 1 + d.MasteryScale * math.max(0, i.mastery)

	if i.attackerIronWill > 0 then
		mult *= 1 + will.IronWill.damageBase + will.IronWill.damagePerLevel * i.attackerIronWill
	end
	if i.attackerBuff then
		mult *= 1 + i.attackerBuff
	end
	if i.npcMult then
		mult *= i.npcMult
	end
	if i.crit then
		mult *= balance.Combat.CritMultiplier
	end

	local raw = base * mult

	-- Defense: diminishing returns, capped.
	local reduction = math.min(d.MaxReduction, i.defense / (i.defense + d.DefenseK))
	local dmg = raw * (1 - reduction)

	if i.defenderIronWill > 0 then
		dmg *= 1 - math.min(0.4, will.IronWill.defenseBase + will.IronWill.defensePerLevel * i.defenderIronWill)
	end
	if i.defenderBuff then
		dmg *= 1 - math.min(0.5, i.defenderBuff)
	end
	if i.pvp then
		dmg *= d.PvPMultiplier
	end
	if i.blocking then
		dmg *= 1 - balance.Combat.BlockReduction
	end

	return {
		damage = math.max(d.MinDamage, math.floor(dmg + 0.5)),
		blocked = i.blocking,
		crit = i.crit == true,
	}
end

-- Elemental fruit users can phase through physical hits that lack Iron Will.
-- `roll` is a random number in [0, 1).
function DamageCalc.shouldPhase(defenderElemental: boolean, scaling: string, attackerIronWill: number, chance: number, roll: number): boolean
	if not defenderElemental then
		return false
	end
	if scaling ~= "Physical" then
		return false
	end
	if attackerIronWill > 0 then
		return false
	end
	return roll < chance
end

-- Is `attackerPos` in front of the blocker? Vectors are {X,Y,Z}-style tables or Vector3s.
function DamageCalc.isFrontal(blockerPos: any, blockerLook: any, attackerPos: any, minDot: number): boolean
	local dx, dz = attackerPos.X - blockerPos.X, attackerPos.Z - blockerPos.Z
	local len = math.sqrt(dx * dx + dz * dz)
	if len < 1e-3 then
		return true
	end
	local lx, lz = blockerLook.X, blockerLook.Z
	local llen = math.sqrt(lx * lx + lz * lz)
	if llen < 1e-3 then
		return true
	end
	local dot = (dx / len) * (lx / llen) + (dz / len) * (lz / llen)
	return dot >= minDot
end

return DamageCalc
