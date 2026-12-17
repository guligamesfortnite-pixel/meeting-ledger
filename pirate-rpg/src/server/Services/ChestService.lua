--!nonstrict
-- Treasure chests on every island. Open one with its prompt for Doubloons and XP, with a
-- small chance of a cursed fruit. Each chest respawns after a while.

local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Workspace = game:GetService("Workspace")

local Shared = ReplicatedStorage:WaitForChild("Shared")
local World = require(Shared.Config.World)
local Format = require(Shared.Logic.Format)
local Util = require(Shared.Util)

local ChestService = {}

local Reg: any
local rng = Random.new()
local folder: Folder

local function buildChest(at: Vector3): Model
	local m = Instance.new("Model")
	m.Name = "TreasureChest"
	local base = Util.part({
		Name = "Base",
		Size = Vector3.new(4, 2.4, 2.8),
		CFrame = CFrame.new(at + Vector3.new(0, 1.2, 0)),
		Color = Color3.fromRGB(120, 75, 35),
		Material = Enum.Material.WoodPlanks,
		Parent = m,
	})
	Util.part({
		Name = "Lid",
		Size = Vector3.new(4.1, 1, 2.9),
		CFrame = CFrame.new(at + Vector3.new(0, 2.9, 0)),
		Color = Color3.fromRGB(105, 65, 30),
		Material = Enum.Material.WoodPlanks,
		Parent = m,
	})
	for _, x in { -1.6, 1.6 } do
		Util.part({
			Size = Vector3.new(0.3, 3.5, 3),
			CFrame = CFrame.new(at + Vector3.new(x, 1.75, 0)),
			Color = Color3.fromRGB(220, 180, 60),
			Material = Enum.Material.Metal,
			Parent = m,
		})
	end
	local glow = Instance.new("PointLight")
	glow.Color = Color3.fromRGB(255, 210, 120)
	glow.Range = 10
	glow.Brightness = 0.8
	glow.Parent = base
	local sparkle = Instance.new("Sparkles")
	sparkle.SparkleColor = Color3.fromRGB(255, 220, 120)
	sparkle.Parent = base
	m.PrimaryPart = base
	return m
end

local function placeChest(islandKey: string, offset: { number })
	local isl = World.Islands[islandKey]
	local guess = Util.at(isl.center, offset, World.GroundHeight)
	local hit = Workspace:Raycast(guess + Vector3.new(0, 80, 0), Vector3.new(0, -160, 0))
	local at = if hit then hit.Position else guess
	local level = isl.levels[1]
	local open = false

	local m = buildChest(at)
	m.Parent = folder
	local prompt = Instance.new("ProximityPrompt")
	prompt.ActionText = "Open"
	prompt.ObjectText = "Treasure Chest"
	prompt.HoldDuration = 1
	prompt.MaxActivationDistance = 10
	prompt.RequiresLineOfSight = false
	prompt.Parent = m.PrimaryPart

	prompt.Triggered:Connect(function(player: Player)
		if open then
			return
		end
		local d = Reg.ProfileService.get(player)
		local r = Util.root(player.Character)
		if not d or not r or not Util.alive(player.Character) or (r.Position - at).Magnitude > 14 then
			return
		end
		open = true
		prompt.Enabled = false
		for _, p in m:GetDescendants() do
			if p:IsA("BasePart") then
				p.Transparency = 1
				p.CanCollide = false
			elseif p:IsA("Sparkles") or p:IsA("PointLight") then
				p.Enabled = false
			end
		end
		local c = World.Chest
		local money = math.floor((c.MoneyBase + c.MoneyPerIslandLevel * level) * rng:NextNumber(0.8, 1.25))
		local xp = math.floor(c.XPBase * (1 + level * 0.6))
		Reg.ProfileService.addMoney(player, money)
		Reg.ProfileService.addXP(player, xp)
		d.lifetime.chests += 1
		Reg.Remote.fx("Chest", { pos = at })
		Reg.Remote.fxTo(player, "Reward", { xp = xp, money = money })
		Reg.Remote.notify(player, ("Treasure! +%s Doubloons"):format(Format.commas(money)), "money")
		if rng:NextNumber() < c.FruitChance then
			Reg.FruitService.giveRandomFruit(player, "a treasure chest")
		end
		Reg.QuestService.onChest(player)
		task.delay(c.RespawnSeconds, function()
			for _, p in m:GetDescendants() do
				if p:IsA("BasePart") then
					p.Transparency = 0
					p.CanCollide = true
				elseif p:IsA("Sparkles") or p:IsA("PointLight") then
					p.Enabled = true
				end
			end
			prompt.Enabled = true
			open = false
		end)
	end)
end

function ChestService.Init(reg: any)
	Reg = reg
	folder = Instance.new("Folder")
	folder.Name = "Chests"
	folder.Parent = Workspace
end

function ChestService.Start()
	-- WorldService builds the islands in its Start; chests wait a moment so they land on the ground.
	task.defer(function()
		for _, key in World.IslandOrder do
			for _, off in World.Islands[key].chests do
				placeChest(key, off)
			end
		end
	end)
end

return ChestService
