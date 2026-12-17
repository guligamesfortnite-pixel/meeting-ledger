--!nonstrict
-- Iron Will, Sixth Sight and Sovereign Will.

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Shared = ReplicatedStorage:WaitForChild("Shared")
local Willpower = require(Shared.Config.Willpower)
local Progression = require(Shared.Logic.Progression)
local Format = require(Shared.Logic.Format)
local Util = require(Shared.Util)

local WillpowerService = {}

local Reg: any

local function maxDodges(level: number): number
	local s = Willpower.SixthSight
	return s.dodgesBase + math.floor(level / 10) * s.dodgesPerTenLevels
end

function WillpowerService.addXP(player: Player, kind: string, amount: number)
	local d = Reg.ProfileService.get(player)
	if not d then
		return
	end
	local entry = d.willpower[kind]
	if type(entry) ~= "table" or not entry.unlocked then
		return
	end
	local gained = Progression.addWillXP(entry, amount, Willpower.Curve, Willpower.MaxLevel)
	if gained > 0 then
		Reg.Remote.notify(player, ("%s reached level %d!"):format(Willpower[kind].name, entry.level), "level")
		if kind == "SixthSight" then
			player:SetAttribute("SenseRadius", Willpower.SixthSight.senseRadiusBase + Willpower.SixthSight.senseRadiusPerLevel * entry.level)
		end
	end
	Reg.ProfileService.changed(player)
end

function WillpowerService.tickDodges(player: Player, st: any, dt: number)
	local char = player.Character
	if not char or not char:GetAttribute("SixthSight") then
		return
	end
	local d = Reg.ProfileService.get(player)
	if not d then
		return
	end
	local cap = maxDodges(d.willpower.SixthSight.level)
	if st.dodges < cap then
		st.dodges = math.min(cap, st.dodges + dt / Willpower.SixthSight.rechargeSeconds)
	end
	local shown = math.floor(st.dodges)
	if player:GetAttribute("Dodges") ~= shown then
		player:SetAttribute("Dodges", shown)
	end
end

-- The Sovereign Will shockwave. Used by players and by the Grand Admiral.
function WillpowerService.sovereignWave(actor: Model, actorLevel: number)
	local root = Util.root(actor)
	if not root then
		return
	end
	local cfg = Willpower.SovereignWill
	local CS = Reg.CombatService
	Reg.Remote.fx("Sovereign", { actor = actor, radius = cfg.radius })
	task.delay(0.6, function()
		if not actor.Parent then
			return
		end
		for _, v in CS.targetsInSphere(root.Position, cfg.radius, actor) do
			if CS.canDamage(actor, v) then
				local vp = Players:GetPlayerFromCharacter(v)
				if vp then
					local hum = Util.humanoid(v) :: Humanoid
					CS.applyHit(actor, v, {
						base = hum.MaxHealth * cfg.playerDamagePercent,
						scaling = "True",
						kind = "Sovereign",
						stun = cfg.playerStagger,
						knockback = 40,
						unblockable = true,
						noDodge = true,
					})
				else
					local npc = Reg.NPCService.get(v)
					if npc and not npc.def.boss and npc.level < actorLevel * cfg.weakLevelRatio then
						Reg.StatusService.recordHit(v, actor)
						local hum = Util.humanoid(v) :: Humanoid
						hum:TakeDamage(hum.MaxHealth * 2)
						Reg.Remote.fx("KnockedOut", { victim = v })
					else
						Reg.StatusService.stun(v, cfg.staggerTime)
						CS.applyVelocity(v, Util.flat(v:GetPivot().Position - root.Position) * 35 + Vector3.new(0, 20, 0), 0.2)
						Reg.Remote.fx("Stagger", { victim = v })
					end
				end
			end
		end
	end)
end

function WillpowerService.Init(reg: any)
	Reg = reg

	reg.Remote.onRequest("UnlockWill", function(player, args)
		local kind = args.kind
		local d = Reg.ProfileService.get(player)
		if not d or (kind ~= "IronWill" and kind ~= "SixthSight") then
			return reg.Remote.fail("Unknown willpower")
		end
		local cfg = Willpower[kind]
		local entry = d.willpower[kind]
		if entry.unlocked then
			return reg.Remote.fail("Already unlocked")
		end
		if d.level < cfg.unlockLevel then
			return reg.Remote.fail(("Reach level %d first"):format(cfg.unlockLevel))
		end
		if not Reg.ProfileService.trySpend(player, cfg.unlockCost) then
			return reg.Remote.fail(("Costs %s Doubloons"):format(Format.commas(cfg.unlockCost)))
		end
		entry.unlocked = true
		Reg.ProfileService.changed(player)
		Reg.Remote.notify(player, cfg.name .. " awakened!", "level")
		return { ok = true }
	end)

	local function toggle(kind: string)
		return function(player: Player, args: { [string]: any })
			local d = Reg.ProfileService.get(player)
			local char = player.Character
			if not d or not char or not Util.alive(char) or type(args.on) ~= "boolean" then
				return
			end
			if args.on and not d.willpower[kind].unlocked then
				Reg.Remote.notify(player, Willpower[kind].name .. " is locked. Unlock it in the Willpower menu.", "warn")
				return
			end
			if args.on and Reg.CombatService.energy(player) < 5 then
				Reg.Remote.notify(player, "Not enough energy", "warn")
				return
			end
			char:SetAttribute(kind, args.on)
			if kind == "SixthSight" then
				player:SetAttribute("SenseRadius", Willpower.SixthSight.senseRadiusBase + Willpower.SixthSight.senseRadiusPerLevel * d.willpower.SixthSight.level)
			end
			Reg.Remote.fx("Will", { actor = char, kind = kind, on = args.on })
		end
	end
	reg.Remote.onAction("IronWill", toggle("IronWill"))
	reg.Remote.onAction("SixthSight", toggle("SixthSight"))

	reg.Remote.onAction("Sovereign", function(player, _args)
		local d = Reg.ProfileService.get(player)
		local char = player.Character
		if not d or not char or not d.willpower.Sovereign then
			return
		end
		if Reg.StatusService.isImpaired(char) or Reg.StatusService.isBusy(char) then
			return
		end
		local st = Reg.CombatService.pstate(player)
		local now = os.clock()
		if now < st.sovereignReady then
			Reg.Remote.notify(player, ("Sovereign Will ready in %ds"):format(math.ceil(st.sovereignReady - now)), "warn")
			return
		end
		st.sovereignReady = now + Willpower.SovereignWill.cooldown
		Reg.Remote.fxTo(player, "Cooldown", { id = "Sovereign", duration = Willpower.SovereignWill.cooldown })
		Reg.StatusService.setBusy(char, 1.0)
		WillpowerService.sovereignWave(char, d.level)
	end)
end

function WillpowerService.Start() end

return WillpowerService
