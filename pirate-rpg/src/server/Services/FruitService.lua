--!nonstrict
-- Cursed fruits: rare world spawns, the fruit dealer (Doubloons), chests, and Robux purchases.
-- You carry fruits uneaten until you choose one to eat; you can only have one eaten fruit.
-- Also runs the passives that need the server: Heavy Presence (slow aura) and Frostbound ice.

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Workspace = game:GetService("Workspace")

local Shared = ReplicatedStorage:WaitForChild("Shared")
local Styles = require(Shared.Config.Styles)
local World = require(Shared.Config.World)
local Format = require(Shared.Logic.Format)
local Util = require(Shared.Util)

local FruitService = {}

local Reg: any
local FR = Styles.FruitRules
local rng = Random.new()
local folder: Folder
local worldFruits: { [Model]: { key: string, expires: number, spot: string } } = {}
local DEALER_RANGE = 30

------------------------------------------------------------------ Giving fruits
-- Adds a fruit to the player's satchel. `ignoreCap` is used for Robux purchases, which must never fail.
function FruitService.give(player: Player, key: string, source: string, ignoreCap: boolean?): boolean
	local d = Reg.ProfileService.get(player)
	if not d or not Styles.Fruits[key] then
		return false
	end
	if not ignoreCap and #d.storedFruits >= FR.MaxStored then
		Reg.Remote.notify(player, "Your fruit satchel is full. Eat or discard a fruit first.", "warn")
		return false
	end
	table.insert(d.storedFruits, key)
	Reg.ProfileService.changed(player)
	Reg.Remote.fxTo(player, "FruitGet", { key = key, source = source })
	Reg.Remote.notify(player, ("You got the %s from %s!"):format(Styles.Fruits[key].name, source), "fruit")
	return true
end

local function weightedPick(): string
	local total = 0
	for _, key in Styles.FruitOrder do
		total += Styles.Fruits[key].spawnWeight
	end
	local roll = rng:NextNumber() * total
	for _, key in Styles.FruitOrder do
		roll -= Styles.Fruits[key].spawnWeight
		if roll <= 0 then
			return key
		end
	end
	return Styles.FruitOrder[#Styles.FruitOrder]
end

function FruitService.giveRandomFruit(player: Player, source: string)
	local key = weightedPick()
	if FruitService.give(player, key, source) then
		Reg.Remote.notifyAll(("%s found the %s in %s!"):format(player.DisplayName, Styles.Fruits[key].name, source), "fruit")
	end
end

------------------------------------------------------------------ World spawns
local function buildFruit(key: string, at: Vector3): Model
	local f = Styles.Fruits[key]
	local m = Instance.new("Model")
	m.Name = f.name
	local body = Util.part({
		Name = "Body",
		Shape = Enum.PartType.Ball,
		Size = Vector3.new(2.2, 2.2, 2.2),
		CFrame = CFrame.new(at + Vector3.new(0, 1.6, 0)),
		Color = Util.rgb(f.color),
		Material = Enum.Material.SmoothPlastic,
		CanCollide = false,
		Parent = m,
	})
	-- swirl bands so every fruit looks a little strange
	for i = 0, 2 do
		Util.part({
			Shape = Enum.PartType.Cylinder,
			Size = Vector3.new(0.25, 2.3, 2.3),
			CFrame = body.CFrame * CFrame.Angles(0, i * math.pi / 3, math.rad(70)),
			Color = Util.rgb(f.color2),
			Material = Enum.Material.Neon,
			CanCollide = false,
			Parent = m,
		})
	end
	Util.part({ Size = Vector3.new(0.25, 0.7, 0.25), CFrame = body.CFrame * CFrame.new(0, 1.3, 0) * CFrame.Angles(0, 0, 0.3), Color = Color3.fromRGB(70, 50, 30), CanCollide = false, Parent = m })
	Util.part({ Size = Vector3.new(0.9, 0.1, 0.5), CFrame = body.CFrame * CFrame.new(0.4, 1.55, 0) * CFrame.Angles(0, 0, -0.4), Color = Color3.fromRGB(80, 160, 60), CanCollide = false, Parent = m })
	local light = Instance.new("PointLight")
	light.Color = Util.rgb(f.color)
	light.Range = 14
	light.Brightness = 2
	light.Parent = body
	local sparkle = Instance.new("ParticleEmitter")
	sparkle.Texture = "rbxasset://textures/particles/sparkles_main.dds"
	sparkle.Color = ColorSequence.new(Util.rgb(f.color))
	sparkle.Rate = 6
	sparkle.Lifetime = NumberRange.new(1, 1.6)
	sparkle.Speed = NumberRange.new(1, 2)
	sparkle.Size = NumberSequence.new(0.5)
	sparkle.Parent = body
	local prompt = Instance.new("ProximityPrompt")
	prompt.ActionText = "Pick up"
	prompt.ObjectText = f.name
	prompt.HoldDuration = 0.6
	prompt.MaxActivationDistance = 10
	prompt.RequiresLineOfSight = false
	prompt.Parent = body
	m.PrimaryPart = body
	return m
end

local function trySpawnWorldFruit()
	local count = 0
	for _ in worldFruits do
		count += 1
	end
	if count >= FR.MaxWorldFruits or rng:NextNumber() > FR.WorldSpawnChance then
		return
	end
	local spots = {}
	for _, key in World.IslandOrder do
		local isl = World.Islands[key]
		for i, off in isl.fruitSpots do
			local id = key .. i
			local used = false
			for _, info in worldFruits do
				if info.spot == id then
					used = true
				end
			end
			if not used then
				table.insert(spots, { id = id, at = Util.at(isl.center, off, World.GroundHeight) })
			end
		end
	end
	if #spots == 0 then
		return
	end
	local s = spots[rng:NextInteger(1, #spots)]
	local hit = Workspace:Raycast(s.at + Vector3.new(0, 80, 0), Vector3.new(0, -160, 0))
	local at = if hit then hit.Position else s.at
	local key = weightedPick()
	local m = buildFruit(key, at)
	m.Parent = folder
	worldFruits[m] = { key = key, expires = os.clock() + FR.WorldDespawnTime, spot = s.id }
	local prompt = (m.PrimaryPart :: BasePart):FindFirstChildOfClass("ProximityPrompt") :: ProximityPrompt
	prompt.Triggered:Connect(function(player: Player)
		local info = worldFruits[m]
		local r = Util.root(player.Character)
		if not info or not r or (r.Position - at).Magnitude > 14 or not Util.alive(player.Character) then
			return
		end
		if FruitService.give(player, info.key, "the wild") then
			worldFruits[m] = nil
			m:Destroy()
			Reg.Remote.notifyAll(("%s picked up the %s!"):format(player.DisplayName, Styles.Fruits[info.key].name), "fruit")
		end
	end)
	Reg.Remote.notifyAll("A strange fruit has appeared somewhere in the world...", "fruit")
end

------------------------------------------------------------------ Eating
function FruitService.applyFruit(player: Player)
	local d = Reg.ProfileService.get(player)
	if not d then
		return
	end
	player:SetAttribute("Fruit", d.fruit)
	Reg.CharacterService.applyStats(player, false)
	if d.fruit == "" and player:GetAttribute("Mode") == "Fruit" then
		player:SetAttribute("Mode", d.style)
		Reg.CharacterService.equipWeapon(player)
	end
end

local function nearDealer(player: Player): boolean
	local r = Util.root(player.Character)
	if not r then
		return false
	end
	for _, key in World.IslandOrder do
		local isl = World.Islands[key]
		if isl.fruitDealer then
			local at = Util.at(isl.center, isl.fruitDealer, r.Position.Y)
			if (r.Position - at).Magnitude <= DEALER_RANGE then
				return true
			end
		end
	end
	return false
end

function FruitService.Init(reg: any)
	Reg = reg
	folder = Instance.new("Folder")
	folder.Name = "WorldFruits"
	folder.Parent = Workspace
	local R = reg.Remote

	R.onRequest("EatFruit", function(player, args)
		local d = Reg.ProfileService.get(player)
		local index = args.index
		if not d or type(index) ~= "number" then
			return R.fail("Pick a fruit")
		end
		index = math.floor(index)
		local key = d.storedFruits[index]
		if not key or not Styles.Fruits[key] then
			return R.fail("That fruit isn't in your satchel")
		end
		if d.fruit ~= "" and not args.replace then
			return { ok = false, needsConfirm = true, msg = ("Eating this replaces your %s. Its power will be gone."):format(Styles.Fruits[d.fruit].name) }
		end
		if player:GetAttribute("InBattle") then
			return R.fail("Not during a crew battle")
		end
		table.remove(d.storedFruits, index)
		d.fruit = key
		if not d.fruitMastery[key] then
			d.fruitMastery[key] = { level = 1, xp = 0 }
		end
		Reg.ProfileService.changed(player)
		Reg.DataService.save(player)
		FruitService.applyFruit(player)
		Reg.Remote.fx("FruitEat", { actor = player.Character, key = key })
		Reg.Remote.notify(player, ("You ate the %s! Press the Fruit style button to use its powers. Careful: you can no longer swim."):format(Styles.Fruits[key].name), "fruit")
		return { ok = true }
	end)

	R.onRequest("DiscardFruit", function(player, args)
		local d = Reg.ProfileService.get(player)
		local index = args.index
		if not d or type(index) ~= "number" or not d.storedFruits[math.floor(index)] then
			return R.fail("That fruit isn't in your satchel")
		end
		table.remove(d.storedFruits, math.floor(index))
		Reg.ProfileService.changed(player)
		return { ok = true }
	end)

	-- Gives up your eaten fruit (so you can swim again or pick another later).
	R.onRequest("RemoveFruit", function(player)
		local d = Reg.ProfileService.get(player)
		if not d or d.fruit == "" then
			return R.fail("You haven't eaten a fruit")
		end
		if player:GetAttribute("InBattle") then
			return R.fail("Not during a crew battle")
		end
		d.fruit = ""
		Reg.ProfileService.changed(player)
		Reg.DataService.save(player)
		FruitService.applyFruit(player)
		return { ok = true }
	end)

	R.onRequest("BuyFruit", function(player, args)
		local d = Reg.ProfileService.get(player)
		local key = args.key
		local f = type(key) == "string" and Styles.Fruits[key] or nil
		if not d or not f then
			return R.fail("Unknown fruit")
		end
		if not nearDealer(player) then
			return R.fail("Visit the fruit dealer at Driftwood Harbor")
		end
		if #d.storedFruits >= FR.MaxStored then
			return R.fail("Your fruit satchel is full")
		end
		if not Reg.ProfileService.trySpend(player, f.price) then
			return R.fail(("Costs %s Doubloons"):format(Format.commas(f.price)))
		end
		FruitService.give(player, key, "the fruit dealer", true)
		Reg.DataService.save(player)
		return { ok = true }
	end)
end

------------------------------------------------------------------ Passives
local slowed: { [Model]: boolean } = {}

local function heavyPresence()
	local now: { [Model]: boolean } = {}
	for _, p in Players:GetPlayers() do
		local char = p.Character
		local r = Util.root(char)
		if char and r and p:GetAttribute("Passive") == "HeavyPresence" and Util.alive(char) then
			for _, m in Reg.CombatService.targetsInSphere(r.Position, FR.HeavyPresenceRadius, char) do
				if Reg.CombatService.canDamage(char, m) then
					now[m] = true
				end
			end
		end
	end
	for m in now do
		if not slowed[m] then
			m:SetAttribute("AuraSlow", FR.HeavyPresenceSlow)
			Reg.StatusService.refreshSpeed(m)
		end
	end
	for m in slowed do
		if not now[m] and m.Parent then
			m:SetAttribute("AuraSlow", nil)
			Reg.StatusService.refreshSpeed(m)
		end
	end
	slowed = now
end

-- Frostbound: the sea freezes under your feet.
local iceFolder: Folder
local function frostbound()
	for _, p in Players:GetPlayers() do
		local char = p.Character
		local r = Util.root(char)
		local hum = Util.humanoid(char)
		if r and hum and p:GetAttribute("Passive") == "Frostbound" and hum.Health > 0 and not hum.SeatPart then
			local pos = r.Position
			if pos.Y < World.SeaLevel + 6 and pos.Y > World.SeaLevel - 6 and not Reg.WorldService.islandAt(pos) then
				local below = Workspace:Raycast(pos, Vector3.new(0, -6, 0))
				if not below or below.Material == Enum.Material.Water then
					local ice = Util.part({
						Name = "IceFloe",
						Size = Vector3.new(9, 1, 9),
						CFrame = CFrame.new(pos.X, World.SeaLevel + 0.4, pos.Z) * CFrame.Angles(0, rng:NextNumber() * 6, 0),
						Color = Color3.fromRGB(200, 235, 255),
						Material = Enum.Material.Ice,
						Transparency = 0.15,
						Parent = iceFolder,
					})
					task.delay(FR.FrostboundIceLife, function()
						ice:Destroy()
					end)
				end
			end
		end
	end
end

function FruitService.Start()
	iceFolder = Instance.new("Folder")
	iceFolder.Name = "Ice"
	iceFolder.Parent = Workspace

	Reg.DataService.ProfileLoaded:Connect(function(player: Player, _data)
		task.defer(FruitService.applyFruit, player)
	end)

	task.spawn(function()
		while true do
			task.wait(rng:NextNumber(FR.WorldSpawnInterval[1], FR.WorldSpawnInterval[2]))
			trySpawnWorldFruit()
		end
	end)
	task.spawn(function()
		while true do
			task.wait(0.5)
			local now = os.clock()
			for m, info in worldFruits do
				if now > info.expires then
					worldFruits[m] = nil
					m:Destroy()
				end
			end
			heavyPresence()
		end
	end)
	task.spawn(function()
		while true do
			task.wait(0.25)
			frostbound()
		end
	end)
end

return FruitService
