--!nonstrict
-- Server-authoritative combat. Clients only send intent (attack, block, dash, skill + aim direction);
-- the server checks timing, energy and state, finds targets from SERVER positions, and applies damage.
-- Every hit in the game (players, NPCs, skills, cannons) goes through CombatService.applyHit.

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Workspace = game:GetService("Workspace")

local Shared = ReplicatedStorage:WaitForChild("Shared")
local Balance = require(Shared.Config.Balance)
local Styles = require(Shared.Config.Styles)
local Moves = require(Shared.Config.Moves)
local NPCs = require(Shared.Config.NPCs)
local Willpower = require(Shared.Config.Willpower)
local DamageCalc = require(Shared.Logic.DamageCalc)
local Util = require(Shared.Util)

local CombatService = {}

local Reg: any
local rng = Random.new()
local C = Balance.Combat

export type PState = {
	energy: number,
	lastLight: number,
	combo: number,
	heavyReady: number,
	dashReady: number,
	skillReady: { [string]: number },
	sovereignReady: number,
	dodges: number,
	dodgeRecharge: number,
}

local pstates: { [Player]: PState } = {}

function CombatService.pstate(player: Player): PState
	local s = pstates[player]
	if not s then
		s = {
			energy = player:GetAttribute("MaxEnergy") or 100,
			lastLight = 0,
			combo = 0,
			heavyReady = 0,
			dashReady = 0,
			skillReady = {},
			sovereignReady = 0,
			dodges = 0,
			dodgeRecharge = 0,
		}
		pstates[player] = s
	end
	return s
end

function CombatService.resetState(player: Player)
	local s = CombatService.pstate(player)
	s.energy = player:GetAttribute("MaxEnergy") or 100
	s.combo = 0
	player:SetAttribute("Energy", s.energy)
	local char = player.Character
	if char then
		char:SetAttribute("IronWill", false)
		char:SetAttribute("SixthSight", false)
	end
end

function CombatService.energy(player: Player): number
	return CombatService.pstate(player).energy
end

function CombatService.spendEnergy(player: Player, amount: number): boolean
	local s = CombatService.pstate(player)
	if s.energy < amount then
		return false
	end
	s.energy -= amount
	player:SetAttribute("Energy", s.energy)
	return true
end

------------------------------------------------------------------ Actors and geometry
-- Every live fighter in the world: player characters and NPCs.
function CombatService.actors(): { Model }
	local list = {}
	for _, p in Players:GetPlayers() do
		local c = p.Character
		if c and Util.alive(c) then
			table.insert(list, c)
		end
	end
	for _, m in Reg.NPCService.models() do
		if Util.alive(m) then
			table.insert(list, m)
		end
	end
	return list
end

local PAD = 1.6 -- body size allowance around the root position

function CombatService.targetsInBox(cf: CFrame, size: Vector3, exclude: Model?): { Model }
	local out = {}
	local hx, hy, hz = size.X / 2 + PAD, size.Y / 2 + PAD, size.Z / 2 + PAD
	for _, m in CombatService.actors() do
		if m ~= exclude then
			local r = Util.root(m) :: BasePart
			local p = cf:PointToObjectSpace(r.Position)
			if math.abs(p.X) <= hx and math.abs(p.Y) <= hy and math.abs(p.Z) <= hz then
				table.insert(out, m)
			end
		end
	end
	return out
end

function CombatService.targetsInSphere(pos: Vector3, radius: number, exclude: Model?): { Model }
	local out = {}
	for _, m in CombatService.actors() do
		if m ~= exclude then
			local r = Util.root(m) :: BasePart
			if (r.Position - pos).Magnitude <= radius + PAD then
				table.insert(out, m)
			end
		end
	end
	return out
end

function CombatService.targetsAlongSegment(a: Vector3, b: Vector3, width: number, exclude: Model?): { Model }
	local out = {}
	local ab = b - a
	local len2 = ab:Dot(ab)
	for _, m in CombatService.actors() do
		if m ~= exclude then
			local p = (Util.root(m) :: BasePart).Position
			local t = if len2 > 0 then math.clamp((p - a):Dot(ab) / len2, 0, 1) else 0
			if (a + ab * t - p).Magnitude <= width / 2 + PAD then
				table.insert(out, m)
			end
		end
	end
	return out
end

local worldParams = RaycastParams.new()
worldParams.FilterType = Enum.RaycastFilterType.Exclude
worldParams.IgnoreWater = true

-- Raycast against map geometry only (ignores characters and NPCs).
function CombatService.worldRay(origin: Vector3, dir: Vector3): RaycastResult?
	local ignore: { Instance } = {}
	for _, p in Players:GetPlayers() do
		if p.Character then
			table.insert(ignore, p.Character)
		end
	end
	local npcFolder = Workspace:FindFirstChild("NPCs")
	if npcFolder then
		table.insert(ignore, npcFolder)
	end
	local fx = Workspace:FindFirstChild("FX")
	if fx then
		table.insert(ignore, fx)
	end
	worldParams.FilterDescendantsInstances = ignore
	return Workspace:Raycast(origin, dir, worldParams)
end

function CombatService.isAirborne(model: Model): boolean
	local r = Util.root(model)
	if not r then
		return false
	end
	return CombatService.worldRay(r.Position, Vector3.new(0, -4.6, 0)) == nil
end

-- Validates a client aim vector; falls back to where the character faces.
function CombatService.aim(value: any, root: BasePart, keepY: boolean?): Vector3
	if Util.isFiniteVector(value) and (value :: Vector3).Magnitude > 0.01 then
		local v = (value :: Vector3).Unit
		if keepY then
			return v
		end
		return Util.flat(v)
	end
	return Util.flat(root.CFrame.LookVector)
end

------------------------------------------------------------------ Rules
local function playerOf(model: Model?): Player?
	if not model then
		return nil
	end
	return Players:GetPlayerFromCharacter(model)
end
CombatService.playerOf = playerOf

function CombatService.inSafeZone(model: Model): boolean
	local r = Util.root(model)
	return r ~= nil and Reg.WorldService.inSafeZone(r.Position)
end

-- May `attacker` hurt `victim`?
function CombatService.canDamage(attacker: Model, victim: Model): boolean
	if attacker == victim or not Util.alive(victim) then
		return false
	end
	local ap, vp = playerOf(attacker), playerOf(victim)
	if not ap and not vp then
		return false -- NPCs never hurt each other
	end
	if victim:GetAttribute("Untargetable") then
		return false
	end
	if ap and vp then
		local battle = Reg.CrewBattleService.pvpRule(ap, vp)
		if battle ~= nil then
			return battle
		end
		local ac, vc = ap:GetAttribute("CrewId"), vp:GetAttribute("CrewId")
		if ac and ac ~= "" and ac == vc then
			return false -- no friendly fire inside a crew
		end
		if CombatService.inSafeZone(attacker) or CombatService.inSafeZone(victim) then
			return false
		end
		if (ap:GetAttribute("Level") or 1) < Balance.PvP.MinLevel or (vp:GetAttribute("Level") or 1) < Balance.PvP.MinLevel then
			return false
		end
		if (vp:GetAttribute("ProtectedUntil") or 0) > os.clock() then
			return false
		end
		return true
	end
	if vp and CombatService.inSafeZone(victim) then
		return false
	end
	if ap and (ap:GetAttribute("ProtectedUntil") or 0) > os.clock() then
		-- attacking ends your spawn protection
		ap:SetAttribute("ProtectedUntil", 0)
	end
	return true
end

------------------------------------------------------------------ Movement helpers
-- Pushes a character. Players move their own characters, so they are told to apply it.
function CombatService.applyVelocity(model: Model, vel: Vector3, duration: number)
	local p = playerOf(model)
	if p then
		Reg.Remote.knock(p, vel, duration, "knock")
		return
	end
	local root = Util.root(model)
	if not root then
		return
	end
	local att = root:FindFirstChild("KnockAttachment") :: Attachment?
	if not att then
		att = Instance.new("Attachment")
		;(att :: Attachment).Name = "KnockAttachment"
		;(att :: Attachment).Parent = root
	end
	local lv = Instance.new("LinearVelocity")
	lv.Attachment0 = att
	lv.MaxForce = 1e6
	lv.VectorVelocity = vel
	lv.RelativeTo = Enum.ActuatorRelativeTo.World
	lv.Parent = root
	task.delay(duration, function()
		lv:Destroy()
	end)
end

------------------------------------------------------------------ Damage
type Hit = {
	base: number,
	scaling: string,
	kind: string, -- "Light" | "Heavy" | "Skill" | "Cannon" | "Sovereign" | "Environment"
	moveId: string?,
	mastery: string?, -- style / fruit key that gains mastery
	knockback: number?,
	launch: number?,
	stun: number?,
	status: { [string]: any }?,
	breaksBlock: boolean?,
	air: boolean?,
	origin: Vector3?,
	color: { number }?,
	unblockable: boolean?,
	noDodge: boolean?,
}
CombatService.Hit = nil :: Hit?

local function buffDamage(model: Model): number
	local dmg = Reg.StatusService.buffs(model)
	return dmg
end

local function attackStats(attacker: Model, hit: Hit): { [string]: any }
	local p = playerOf(attacker)
	if p then
		local d = Reg.ProfileService.get(p)
		if not d then
			return { attackerLevel = 1, strength = 0, fruitPower = 0, mastery = 0, attackerIronWill = 0, unbound = false }
		end
		local buffDmg = buffDamage(attacker)
		if p:GetAttribute("Passive") == "BeastBlood" and (hit.kind == "Light" or hit.kind == "Heavy") then
			buffDmg += Styles.FruitRules.BeastDamageBonus
		end
		return {
			attackerLevel = d.level,
			strength = d.stats.Strength,
			fruitPower = d.stats.Fruit,
			mastery = if hit.mastery then Reg.ProfileService.masteryLevel(p, hit.mastery) else 0,
			attackerIronWill = if attacker:GetAttribute("IronWill") then d.willpower.IronWill.level else 0,
			unbound = d.fruit == "",
			attackerBuff = buffDmg,
		}
	end
	local npc = Reg.NPCService.get(attacker)
	local level = npc and npc.level or 1
	local def = npc and npc.def or {}
	local buffDmg = buffDamage(attacker)
	return {
		attackerLevel = level,
		strength = 0,
		fruitPower = 0,
		mastery = 0,
		attackerIronWill = if def.ironWill then math.floor(level / 6) else 0,
		unbound = false,
		attackerBuff = buffDmg,
		npcMult = (def.damageMult or 1) * NPCs.GlobalDamageMult,
	}
end

local function defendStats(victim: Model): (number, number, number, boolean)
	local p = playerOf(victim)
	local _, buffDef = Reg.StatusService.buffs(victim)
	if p then
		local d = Reg.ProfileService.get(p)
		if not d then
			return 0, 0, buffDef, false
		end
		local fruit = Styles.Fruits[d.fruit]
		local iron = if victim:GetAttribute("IronWill") then d.willpower.IronWill.level else 0
		return d.stats.Defense, iron, buffDef, fruit ~= nil and fruit.elemental == true
	end
	local npc = Reg.NPCService.get(victim)
	local level = npc and npc.level or 1
	local iron = if npc and npc.def.ironWill then math.floor(level / 6) else 0
	return level * NPCs.DefensePerLevel, iron, buffDef, false
end

local function guardBreak(victim: Model)
	local st = Reg.StatusService.get(victim)
	st.posture = 0
	Reg.StatusService.setBlocking(victim, false)
	Reg.StatusService.stun(victim, C.GuardBreakStun)
	Reg.Remote.fx("GuardBreak", { victim = victim })
end

-- Applies one hit. Returns true if it connected (not dodged / parried / phased).
function CombatService.applyHit(attacker: Model, victim: Model, hit: Hit): boolean
	if not Util.alive(victim) or not CombatService.canDamage(attacker, victim) then
		return false
	end
	local S = Reg.StatusService
	local vRoot = Util.root(victim) :: BasePart
	local aRoot = Util.root(attacker)
	local originPos = hit.origin or (aRoot and aRoot.Position) or vRoot.Position
	local vp, ap = playerOf(victim), playerOf(attacker)

	-- Dodge frames
	if S.hasIFrames(victim) and not hit.noDodge then
		Reg.Remote.fx("Dodge", { victim = victim })
		return false
	end

	-- Sixth Sight auto-dodge
	if vp and victim:GetAttribute("SixthSight") and not hit.noDodge then
		local ps = CombatService.pstate(vp)
		if ps.dodges >= 1 then
			ps.dodges -= 1
			vp:SetAttribute("Dodges", math.floor(ps.dodges))
			S.iframes(victim, 0.35)
			Reg.WillpowerService.addXP(vp, "SixthSight", Willpower.SixthSight.xpPerDodge)
			Reg.Remote.fx("AutoDodge", { victim = victim })
			return false
		end
	end

	local defense, victimIron, buffDef, elemental = defendStats(victim)
	local aStats = attackStats(attacker, hit)

	-- Elemental bodies can phase through physical hits without Iron Will.
	if DamageCalc.shouldPhase(elemental, hit.scaling, aStats.attackerIronWill, Styles.FruitRules.ElementalPhaseChance, rng:NextNumber()) then
		Reg.Remote.fx("Phase", { victim = victim, color = vp and Styles.Fruits[vp:GetAttribute("Fruit")] and Styles.Fruits[vp:GetAttribute("Fruit")].color or nil })
		return false
	end

	-- Block and parry
	local vs = S.get(victim)
	local blocked = false
	if vs.blocking and not hit.unblockable then
		local frontal = DamageCalc.isFrontal(vRoot.Position, vRoot.CFrame.LookVector, originPos, C.BlockFrontDot)
		if frontal then
			if os.clock() - vs.blockStart <= C.ParryWindow and hit.kind ~= "Cannon" then
				-- Perfect parry: no damage, the attacker is stunned.
				if aRoot then
					S.stun(attacker, C.ParryStun)
				end
				Reg.Remote.fx("Parry", { victim = victim, attacker = attacker })
				return false
			end
			if hit.breaksBlock then
				guardBreak(victim)
			else
				blocked = true
			end
		end
	end

	local crit = ap ~= nil and rng:NextNumber() < C.CritChance and not blocked
	local input = {
		base = hit.base,
		scaling = hit.scaling,
		attackerLevel = aStats.attackerLevel,
		strength = aStats.strength,
		fruitPower = aStats.fruitPower,
		mastery = aStats.mastery,
		attackerIronWill = aStats.attackerIronWill,
		unbound = aStats.unbound,
		attackerBuff = aStats.attackerBuff,
		npcMult = aStats.npcMult,
		defense = defense,
		defenderIronWill = victimIron,
		defenderBuff = buffDef,
		blocking = blocked,
		pvp = ap ~= nil and vp ~= nil,
		crit = crit,
	}
	local result = DamageCalc.compute(input :: any, Balance, Willpower)
	local damage = result.damage

	if blocked then
		vs.posture += damage * C.PosturePerDamage
		if vs.posture >= C.PostureMax then
			guardBreak(victim)
		end
	end

	S.recordHit(victim, attacker)
	local hum = Util.humanoid(victim) :: Humanoid
	hum:TakeDamage(damage)

	-- Reactions (only when the hit wasn't blocked)
	if not blocked then
		local dir = Util.flat(vRoot.Position - originPos)
		local vel = Vector3.zero
		local airborneVictim = CombatService.isAirborne(victim)
		if not airborneVictim then
			vs.airHits = 0
		end
		if hit.air and airborneVictim and vs.airHits < C.AirComboMaxHits then
			vs.airHits += 1
			vel = Vector3.new(0, C.AirHangVelocity, 0) + dir * 4
		end
		if hit.knockback and hit.knockback > 0 then
			vel += dir * hit.knockback + Vector3.new(0, math.min(18, hit.knockback * 0.3), 0)
		end
		if hit.launch and hit.launch > 0 then
			vel += Vector3.new(0, hit.launch, 0)
		end
		local status = hit.status
		if status and status.kind == "Pull" then
			vel = -dir * (status.strength or 40) + Vector3.new(0, 10, 0)
		end
		if vel.Magnitude > 0.5 then
			CombatService.applyVelocity(victim, vel, 0.18)
		end
		S.stun(victim, hit.stun or (if hit.kind == "Light" then C.HitStun else 0.2))
		if status then
			local scale = damage / math.max(1, hit.base)
			if status.kind == "Burn" then
				local fruitKey = vp and vp:GetAttribute("Fruit")
				if fruitKey ~= "Cinder" then
					S.burn(victim, status.dps * scale, status.dur, attacker)
				end
			elseif status.kind == "Slow" then
				S.slow(victim, status.amount, status.dur)
			elseif status.kind == "Freeze" then
				S.stun(victim, status.dur)
				victim:SetAttribute("Frozen", true)
				task.delay(status.dur, function()
					victim:SetAttribute("Frozen", nil)
				end)
			elseif status.kind == "Blind" then
				S.blind(victim, status.dur)
			end
		end
		-- Frostbound passive: all your hits chill.
		if ap and ap:GetAttribute("Passive") == "Frostbound" then
			S.slow(victim, 0.15, 1.5)
		end
	end

	-- Progression for the attacker
	if ap then
		if hit.mastery then
			local xp = if hit.kind == "Skill" then Balance.Mastery.XPPerSkillHit else Balance.Mastery.XPPerHit
			Reg.ProfileService.addMastery(ap, hit.mastery, xp)
		end
		if attacker:GetAttribute("IronWill") then
			Reg.WillpowerService.addXP(ap, "IronWill", Willpower.IronWill.xpPerHit)
		end
	end
	if not vp then
		Reg.NPCService.onDamaged(victim, attacker)
	end

	Reg.Remote.fx("Hit", {
		victim = victim,
		attacker = attacker,
		damage = damage,
		kind = hit.kind,
		moveId = hit.moveId,
		color = hit.color,
		blocked = blocked,
		crit = crit,
	})
	return true
end

------------------------------------------------------------------ Basic attacks (players and NPCs)
local function styleOf(model: Model): string
	local p = playerOf(model)
	if p then
		local mode = p:GetAttribute("Mode") or "Swordsman"
		return if mode == "Fruit" then "Brawler" else mode
	end
	local npc = Reg.NPCService.get(model)
	local w = npc and npc.def.weapon or "Fists"
	if w == "Sword" then
		return "Swordsman"
	elseif w == "Pistol" or w == "Rifle" then
		return "Gunner"
	end
	return "Brawler"
end

-- Light attack for any actor. `combo` is the step 1..4. Returns immediately; the hit resolves after the windup.
function CombatService.doLight(model: Model, aim: Vector3, combo: number, baseOverride: number?)
	local style = styleOf(model)
	local info = Styles.Info[style]
	local p = playerOf(model)
	local air = CombatService.isAirborne(model)
	Reg.Remote.fxExcept(p, "Light", { actor = model, i = combo, style = style, aim = aim })
	task.delay(C.LightWindup, function()
		if Reg.StatusService.isImpaired(model) then
			return
		end
		local root = Util.root(model)
		if not root then
			return
		end
		local range = C.LightRange + info.lightRangeBonus
		local cf = CFrame.lookAt(root.Position, root.Position + aim) * CFrame.new(0, 0, -range / 2)
		local base = (baseOverride or C.LightDamage[combo] or C.LightDamage[1]) * info.lightDamageMult
		local mode = p and p:GetAttribute("Mode") or style
		local landed = false
		for _, v in CombatService.targetsInBox(cf, Vector3.new(6, 7, range), model) do
			local ok = CombatService.applyHit(model, v, {
				base = base,
				scaling = "Physical",
				kind = "Light",
				mastery = if p and mode ~= "Fruit" then style else nil,
				knockback = if combo == C.ComboLength then C.FinisherKnockback else 0,
				stun = C.HitStun,
				air = air,
				color = info.color,
			})
			landed = landed or ok
		end
		if landed and air and p then
			-- keep the attacker airborne during air combos
			Reg.Remote.knock(p, aim * 6 + Vector3.new(0, C.AirHangVelocity, 0), 0.12, "hang")
		end
	end)
end

function CombatService.doHeavy(model: Model, aim: Vector3, baseOverride: number?)
	local style = styleOf(model)
	local info = Styles.Info[style]
	local p = playerOf(model)
	Reg.StatusService.setBusy(model, C.HeavyWindup + 0.15)
	Reg.Remote.fxExcept(p, "Heavy", { actor = model, style = style, aim = aim, windup = C.HeavyWindup })
	-- NPCs can see the telegraph and react (block/dodge)
	Reg.NPCService.onThreat(model, C.HeavyWindup)
	task.delay(C.HeavyWindup, function()
		if Reg.StatusService.isImpaired(model) then
			return
		end
		local root = Util.root(model)
		if not root then
			return
		end
		local air = CombatService.isAirborne(model)
		local range = C.HeavyRange + info.lightRangeBonus * 0.5
		local cf = CFrame.lookAt(root.Position, root.Position + aim) * CFrame.new(0, 0, -range / 2)
		local mode = p and p:GetAttribute("Mode") or style
		for _, v in CombatService.targetsInBox(cf, Vector3.new(7, 8, range), model) do
			CombatService.applyHit(model, v, {
				base = baseOverride or C.HeavyDamage,
				scaling = "Physical",
				kind = "Heavy",
				mastery = if p and mode ~= "Fruit" then style else nil,
				launch = if air then 0 else C.HeavyLaunch,
				knockback = if air then 70 else 8,
				stun = 0.6,
				breaksBlock = C.HeavyBreaksBlock,
				color = info.color,
			})
		end
	end)
end

------------------------------------------------------------------ Player input
local function ready(player: Player): (Model?, BasePart?)
	local char = player.Character
	if not char or not Reg.ProfileService.get(player) then
		return nil, nil
	end
	if Reg.StatusService.isImpaired(char) or Reg.StatusService.isBusy(char) then
		return nil, nil
	end
	return char, Util.root(char)
end

local function onLight(player: Player, args: { [string]: any })
	local char, root = ready(player)
	if not char or not root then
		return
	end
	local st = CombatService.pstate(player)
	local now = os.clock()
	local mode = player:GetAttribute("Mode") or "Swordsman"
	local info = Styles.Info[if mode == "Fruit" then "Brawler" else mode]
	local interval = C.LightInterval * (info.lightIntervalMult or 1)
	if now - st.lastLight < interval then
		return
	end
	if now - st.lastLight > C.ComboReset then
		st.combo = 0
	end
	st.combo = st.combo % C.ComboLength + 1
	st.lastLight = now
	Reg.StatusService.setBlocking(char, false)
	Reg.StatusService.setBusy(char, interval * 0.7)
	CombatService.doLight(char, CombatService.aim(args.aim, root), st.combo)
end

local function onHeavy(player: Player, args: { [string]: any })
	local char, root = ready(player)
	if not char or not root then
		return
	end
	local st = CombatService.pstate(player)
	local now = os.clock()
	if now < st.heavyReady then
		return
	end
	st.heavyReady = now + C.HeavyCooldown
	Reg.StatusService.setBlocking(char, false)
	CombatService.doHeavy(char, CombatService.aim(args.aim, root))
end

local function onBlock(player: Player, args: { [string]: any })
	local char = player.Character
	if not char or type(args.on) ~= "boolean" then
		return
	end
	if args.on and (Reg.StatusService.isImpaired(char) or Reg.StatusService.isBusy(char)) then
		return
	end
	Reg.StatusService.setBlocking(char, args.on)
	Reg.Remote.fxExcept(player, "Block", { actor = char, on = args.on })
end

local function onDash(player: Player, args: { [string]: any })
	local char, root = ready(player)
	if not char or not root then
		return
	end
	local st = CombatService.pstate(player)
	local now = os.clock()
	if now < st.dashReady then
		return
	end
	local data = Reg.ProfileService.get(player)
	local cd = C.DashCooldown * (if data.fruit == "" then Balance.Damage.UnboundDashCooldownMult else 1)
	local iframes = C.DashIFrames
	if player:GetAttribute("Passive") == "NightVeil" then
		iframes += Styles.FruitRules.NightVeilIFrameBonus
	end
	st.dashReady = now + cd
	Reg.StatusService.setBlocking(char, false)
	Reg.StatusService.iframes(char, iframes)
	Reg.Remote.fxExcept(player, "Dash", { actor = char, dir = CombatService.aim(args.dir, root) })
end

local function onSkill(player: Player, args: { [string]: any })
	local slot = args.slot
	if slot ~= "Z" and slot ~= "X" and slot ~= "C" and slot ~= "V" then
		return
	end
	local char, root = ready(player)
	if not char or not root then
		return
	end
	local data = Reg.ProfileService.get(player)
	local mode = player:GetAttribute("Mode") or "Swordsman"
	local owner = if mode == "Fruit" then data.fruit else mode
	if owner == "" then
		return
	end
	local id = owner .. "_" .. slot
	local move = Moves[id]
	if not move then
		return
	end
	local mastery = Reg.ProfileService.masteryLevel(player, owner)
	if mastery < (Balance.Mastery.SkillUnlock[slot] or math.huge) then
		Reg.Remote.notify(player, ("[%s] unlocks at %s mastery %d"):format(slot, owner, Balance.Mastery.SkillUnlock[slot]), "warn")
		return
	end
	local st = CombatService.pstate(player)
	local now = os.clock()
	if now < (st.skillReady[id] or 0) then
		return
	end
	if not CombatService.spendEnergy(player, move.energy) then
		Reg.Remote.notify(player, "Not enough energy", "warn")
		return
	end
	st.skillReady[id] = now + move.cooldown
	Reg.Remote.fxTo(player, "Cooldown", { id = id, duration = move.cooldown })
	Reg.StatusService.setBlocking(char, false)
	Reg.MoveService.execute(char, move, CombatService.aim(args.aim, root, true), { player = player, mastery = owner })
end

------------------------------------------------------------------ Death
function CombatService.onPlayerDied(player: Player, char: Model)
	local data = Reg.ProfileService.get(player)
	if data then
		data.lifetime.deaths += 1
		Reg.ProfileService.changed(player)
	end
	local killerModel, killerPlayer = Reg.StatusService.killer(char)
	if killerPlayer and killerPlayer ~= player then
		Reg.BountyService.onPlayerKilled(killerPlayer, player)
	end
	Reg.CrewBattleService.onDeath(player, killerPlayer)
	if killerModel and not killerPlayer then
		Reg.HunterService.onPlayerDefeated(player, killerModel)
	end
end

function CombatService.Init(reg: any)
	Reg = reg
	reg.Remote.onAction("Light", onLight)
	reg.Remote.onAction("Heavy", onHeavy)
	reg.Remote.onAction("Block", onBlock)
	reg.Remote.onAction("Dash", onDash)
	reg.Remote.onAction("Skill", onSkill)
end

function CombatService.Start()
	Players.PlayerRemoving:Connect(function(p)
		pstates[p] = nil
	end)
	-- Energy regeneration and willpower drains, 4 Hz.
	task.spawn(function()
		local DT = 0.25
		while true do
			task.wait(DT)
			for player, st in pstates do
				local char = player.Character
				if char and Util.alive(char) then
					local maxE = player:GetAttribute("MaxEnergy") or 100
					local regen = (player:GetAttribute("EnergyRegen") or 9) * DT
					local drain = 0
					if char:GetAttribute("IronWill") then
						drain += Willpower.IronWill.energyDrainPerSecond * DT
					end
					if char:GetAttribute("SixthSight") then
						drain += Willpower.SixthSight.energyDrainPerSecond * DT
					end
					st.energy = math.clamp(st.energy + regen - drain, 0, maxE)
					if st.energy <= 0 then
						char:SetAttribute("IronWill", false)
						char:SetAttribute("SixthSight", false)
					end
					player:SetAttribute("Energy", math.floor(st.energy))
					Reg.WillpowerService.tickDodges(player, st, DT)
				end
			end
		end
	end)
end

return CombatService
