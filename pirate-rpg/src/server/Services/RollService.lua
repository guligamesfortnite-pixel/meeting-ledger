--!nonstrict
-- Sovereign Will rolls. Every player gets free rolls; more can be bought with Robux where the
-- player's PolicyService rules allow paid random items. The exact odds and the pity counter are
-- sent to the client and shown before every roll. Roll counts and the result are saved at once.

local Players = game:GetService("Players")
local PolicyService = game:GetService("PolicyService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Shared = ReplicatedStorage:WaitForChild("Shared")
local Willpower = require(Shared.Config.Willpower)
local RollLogic = require(Shared.Logic.RollLogic)

local RollService = {}

local Reg: any
local rng = Random.new()
local policy: { [Player]: boolean } = {} -- true = paid random items allowed

local function loadPolicy(player: Player)
	local allowed = false
	for attempt = 1, 3 do
		local ok, info = pcall(function()
			return PolicyService:GetPolicyInfoForPlayerAsync(player)
		end)
		if ok and type(info) == "table" then
			allowed = info.ArePaidRandomItemsRestricted == false
			break
		end
		task.wait(attempt)
	end
	if player.Parent then
		policy[player] = allowed -- if the check never succeeds we stay safe and hide paid rolls
		player:SetAttribute("PaidRollsAllowed", allowed)
	end
end

function RollService.paidRollsAllowed(player: Player): boolean
	return policy[player] == true
end

local function infoFor(player: Player, d: { [string]: any })
	local odds = RollLogic.odds(d.rolls, Willpower.Roll)
	return {
		ok = true,
		chance = odds.chance,
		chancePercent = odds.chance * 100,
		pityAt = odds.pityAt,
		rollsUntilGuaranteed = odds.rollsUntilGuaranteed,
		nextGuaranteed = odds.nextGuaranteed,
		free = d.rolls.free,
		paid = d.rolls.paid,
		total = d.rolls.total,
		unlocked = d.willpower.Sovereign == true,
		paidAllowed = RollService.paidRollsAllowed(player),
	}
end

function RollService.Init(reg: any)
	Reg = reg
	local R = reg.Remote

	R.onRequest("RollInfo", function(player)
		local d = Reg.ProfileService.get(player)
		if not d then
			return R.fail("Loading")
		end
		return infoFor(player, d)
	end)

	-- The client must confirm it showed the odds it was given (`seenChance`) before rolling.
	R.onRequest("Roll", function(player, args)
		local d = Reg.ProfileService.get(player)
		if not d then
			return R.fail("Loading")
		end
		local odds = RollLogic.odds(d.rolls, Willpower.Roll)
		if args.seenChance ~= odds.chance or args.seenUntil ~= odds.rollsUntilGuaranteed then
			local out = infoFor(player, d)
			out.ok = false
			out.msg = "The odds changed - please review them again"
			return out
		end
		local ok, success, err = RollLogic.roll(d.rolls, d.willpower.Sovereign == true, rng:NextNumber(), Willpower.Roll)
		if not ok then
			return R.fail(err or "Can't roll")
		end
		if success then
			d.willpower.Sovereign = true
		end
		Reg.ProfileService.changed(player)
		Reg.DataService.save(player)
		if success then
			Reg.Remote.notifyAll(("%s awakened Sovereign Will!"):format(player.DisplayName), "boss")
			if player.Character then
				Reg.Remote.fx("Awaken", { actor = player.Character })
			end
		end
		local out = infoFor(player, d)
		out.success = success
		return out
	end)
end

function RollService.Start()
	Players.PlayerAdded:Connect(function(p)
		task.spawn(loadPolicy, p)
	end)
	for _, p in Players:GetPlayers() do
		task.spawn(loadPolicy, p)
	end
	Players.PlayerRemoving:Connect(function(p)
		policy[p] = nil
	end)
end

return RollService
