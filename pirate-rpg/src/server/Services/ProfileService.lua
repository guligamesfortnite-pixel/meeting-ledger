--!nonstrict
-- Gameplay view of a player's saved profile: XP, levels, money, bounty, mastery and stat points.
-- Every change goes through here so it is validated, saved and sent to the client.

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Shared = ReplicatedStorage:WaitForChild("Shared")
local Net = require(Shared.Net)
local Balance = require(Shared.Config.Balance)
local BountyCfg = require(Shared.Config.Bounty)
local Progression = require(Shared.Logic.Progression)
local BountyMath = require(Shared.Logic.BountyMath)
local DataSchema = require(Shared.Logic.DataSchema)
local Format = require(Shared.Logic.Format)

local ProfileService = {}

local Reg: any
local pendingSync: { [Player]: boolean } = {}

function ProfileService.get(player: Player): { [string]: any }?
	return Reg.DataService.get(player)
end

local function sync(player: Player)
	local data = ProfileService.get(player)
	if not data or not player.Parent then
		return
	end
	local view = DataSchema.clientView(data)
	view.memoryOnly = Reg.DataService.isMemoryOnly()
	Net.event("State"):FireClient(player, view)
end

-- Marks the profile changed: it will be saved and the client gets a fresh copy (throttled).
function ProfileService.changed(player: Player)
	local s = Reg.DataService.session(player)
	if s then
		s.dirty = true
	end
	if pendingSync[player] then
		return
	end
	pendingSync[player] = true
	task.delay(0.2, function()
		pendingSync[player] = nil
		sync(player)
	end)
	ProfileService.updatePublic(player)
end

-- Public attributes other clients may read (menus, posters). Bounty is never put above heads.
function ProfileService.updatePublic(player: Player)
	local data = ProfileService.get(player)
	if not data then
		return
	end
	player:SetAttribute("Level", data.level)
	player:SetAttribute("Bounty", data.bounty)
	player:SetAttribute("Fruit", data.fruit)
	player:SetAttribute("Style", data.style)
	player:SetAttribute("Sovereign", data.willpower.Sovereign == true)
	local ls = player:FindFirstChild("leaderstats")
	if ls then
		local lv = ls:FindFirstChild("Level") :: IntValue?
		local bt = ls:FindFirstChild("Bounty") :: StringValue?
		if lv then
			lv.Value = data.level
		end
		if bt then
			bt.Value = Format.short(data.bounty)
		end
	end
end

function ProfileService.level(player: Player): number
	local d = ProfileService.get(player)
	return d and d.level or 1
end

function ProfileService.addXP(player: Player, amount: number)
	local d = ProfileService.get(player)
	if not d then
		return
	end
	local gained = Progression.addXP(d, amount, Balance)
	if gained > 0 then
		Reg.Remote.notify(player, ("Level up! You are now level %d (+%d stat points)"):format(d.level, gained * Balance.StatPointsPerLevel), "level")
		local char = player.Character
		if char then
			Reg.Remote.fx("LevelUp", { actor = char })
		end
		Reg.CharacterService.applyStats(player, true)
	end
	ProfileService.changed(player)
end

function ProfileService.addMoney(player: Player, amount: number)
	local d = ProfileService.get(player)
	if not d or amount ~= amount or amount <= 0 then
		return
	end
	d.money = math.min(1e15, d.money + math.floor(amount))
	ProfileService.changed(player)
end

-- Spends money if the player has enough. Returns true on success.
function ProfileService.trySpend(player: Player, amount: number): boolean
	local d = ProfileService.get(player)
	if not d or amount ~= amount or amount < 0 then
		return false
	end
	amount = math.floor(amount)
	if d.money < amount then
		return false
	end
	d.money -= amount
	ProfileService.changed(player)
	return true
end

function ProfileService.addBounty(player: Player, amount: number, reason: string?)
	local d = ProfileService.get(player)
	if not d or amount ~= amount or amount == 0 then
		return
	end
	local before = d.bounty
	d.bounty = BountyMath.clamp(d.bounty + math.floor(amount), BountyCfg)
	local delta = d.bounty - before
	if delta > 0 then
		Reg.Remote.fxTo(player, "Bounty", { amount = delta, total = d.bounty, reason = reason or "" })
	elseif delta < 0 then
		Reg.Remote.notify(player, ("Your bounty dropped by %s"):format(Format.short(-delta)), "warn")
	end
	ProfileService.changed(player)
	if Reg.CrewService then
		Reg.CrewService.memberBountyChanged(player)
	end
end

function ProfileService.masteryEntry(player: Player, key: string): { level: number, xp: number }?
	local d = ProfileService.get(player)
	if not d then
		return nil
	end
	if d.mastery[key] then
		return d.mastery[key]
	end
	if key == d.fruit and key ~= "" then
		local e = d.fruitMastery[key]
		if not e then
			e = { level = 1, xp = 0 }
			d.fruitMastery[key] = e
		end
		return e
	end
	return nil
end

function ProfileService.masteryLevel(player: Player, key: string): number
	local e = ProfileService.masteryEntry(player, key)
	return e and e.level or 0
end

function ProfileService.addMastery(player: Player, key: string, amount: number)
	local e = ProfileService.masteryEntry(player, key)
	if not e then
		return
	end
	local before = e.level
	local gained = Progression.addMastery(e, amount, Balance.Mastery)
	if gained > 0 then
		for slot, req in Balance.Mastery.SkillUnlock do
			if before < req and e.level >= req then
				Reg.Remote.notify(player, ("%s mastery %d: skill [%s] unlocked!"):format(key, e.level, slot), "level")
			end
		end
	end
	ProfileService.changed(player)
end

function ProfileService.Init(reg: any)
	Reg = reg

	reg.Remote.onRequest("GetProfile", function(player)
		local d = ProfileService.get(player)
		if not d then
			return { ok = false, msg = "Loading" }
		end
		local view = DataSchema.clientView(d)
		view.memoryOnly = Reg.DataService.isMemoryOnly()
		return { ok = true, profile = view }
	end)

	reg.Remote.onRequest("AllocateStat", function(player, args)
		local d = ProfileService.get(player)
		if not d then
			return reg.Remote.fail("Loading")
		end
		local ok, err = Progression.allocate(d, args.stat, args.amount, Balance)
		if not ok then
			return reg.Remote.fail(err or "Can't do that")
		end
		ProfileService.changed(player)
		Reg.CharacterService.applyStats(player, false)
		return { ok = true }
	end)

	reg.Remote.onRequest("ResetStats", function(player)
		local d = ProfileService.get(player)
		if not d then
			return reg.Remote.fail("Loading")
		end
		local cost = 50_000 * d.level
		if not ProfileService.trySpend(player, cost) then
			return reg.Remote.fail(("Resetting costs %s Doubloons"):format(Format.commas(cost)))
		end
		for _, s in Balance.StatNames do
			d.stats[s] = 0
		end
		d.statPoints = Progression.totalPointsForLevel(d.level, Balance)
		ProfileService.changed(player)
		Reg.CharacterService.applyStats(player, false)
		return { ok = true }
	end)
end

function ProfileService.Start()
	Reg.DataService.ProfileLoaded:Connect(function(player: Player, _data)
		local ls = Instance.new("Folder")
		ls.Name = "leaderstats"
		local lv = Instance.new("IntValue")
		lv.Name = "Level"
		lv.Parent = ls
		local bt = Instance.new("StringValue")
		bt.Name = "Bounty"
		bt.Parent = ls
		ls.Parent = player
		ProfileService.updatePublic(player)
		sync(player)
	end)
	Players.PlayerRemoving:Connect(function(p)
		pendingSync[p] = nil
	end)
end

return ProfileService
