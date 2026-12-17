--!nonstrict
-- Sets up each spawned character: stats, weapon, cosmetics, name tag, respawn point,
-- spawn protection. Handles switching fighting style and playing emotes.

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Shared = ReplicatedStorage:WaitForChild("Shared")
local Balance = require(Shared.Config.Balance)
local Styles = require(Shared.Config.Styles)
local Cosmetics = require(Shared.Config.Cosmetics)
local Assets = require(Shared.Config.Assets)
local Progression = require(Shared.Logic.Progression)
local Builders = require(Shared.Builders)
local Util = require(Shared.Util)

local CharacterService = {}

local Reg: any
local emoteCooldown: { [Player]: number } = {}

local function findItem(category: string, id: string): { [string]: any }?
	for _, it in Cosmetics.Items[category] or {} do
		if it.id == id then
			return it
		end
	end
	return nil
end
CharacterService.findItem = findItem

-- The current fighting mode: a style name, or "Fruit" when using fruit skills.
function CharacterService.mode(player: Player): string
	local m = player:GetAttribute("Mode")
	return if type(m) == "string" then m else "Swordsman"
end

function CharacterService.weaponKind(player: Player): string
	local mode = CharacterService.mode(player)
	if mode == "Fruit" then
		return "Fists"
	end
	local info = Styles.Info[mode]
	return info and info.weapon or "Fists"
end

-- Applies level/stat-derived values to the character. `heal` refills health.
function CharacterService.applyStats(player: Player, heal: boolean)
	local data = Reg.ProfileService.get(player)
	local char = player.Character
	local hum = Util.humanoid(char)
	if not data or not hum then
		return
	end
	local fruit = data.fruit
	local passive = fruit ~= "" and Styles.Fruits[fruit] and Styles.Fruits[fruit].passiveKey or ""
	local hpBonus = if passive == "BeastBlood" then Styles.FruitRules.BeastHealthBonus else 0
	local maxHp = Progression.maxHealth(data.level, data.stats.Defense, Balance, hpBonus)
	local ratio = if hum.MaxHealth > 0 then hum.Health / hum.MaxHealth else 1
	hum.MaxHealth = maxHp
	hum.Health = if heal then maxHp else math.max(1, maxHp * ratio)

	local speed = Balance.Combat.BaseWalkSpeed
	if passive == "Static" then
		speed *= 1 + Styles.FruitRules.StaticSpeedBonus
	end
	player:SetAttribute("BaseSpeed", speed)
	if not Reg.StatusService.isImpaired(char :: Model) then
		hum.WalkSpeed = speed
	end
	hum.UseJumpPower = true
	hum.JumpPower = 55 * (if passive == "Coiled" then 1 + Styles.FruitRules.CoiledJumpBonus else 1)

	player:SetAttribute("MaxEnergy", Progression.maxEnergy(data.stats.Energy, Balance))
	player:SetAttribute("EnergyRegen", Progression.energyRegen(data.stats.Energy, Balance, fruit == ""))
	player:SetAttribute("Passive", passive)
end

local function clearCosmetics(char: Model)
	for _, n in { "CosmeticHair", "CosmeticCoat", "AuraEmitter" } do
		local c = char:FindFirstChild(n, true)
		while c do
			c:Destroy()
			c = char:FindFirstChild(n, true)
		end
	end
end

function CharacterService.applyCosmetics(player: Player)
	local data = Reg.ProfileService.get(player)
	local char = player.Character
	if not data or not char then
		return
	end
	clearCosmetics(char)
	local eq = data.cosmetics.equipped

	local outfit = findItem("Outfit", eq.Outfit)
	if outfit and outfit.id ~= "Own" then
		for _, c in char:GetChildren() do
			if c:IsA("Shirt") or c:IsA("Pants") or c:IsA("ShirtGraphic") then
				c:Destroy()
			end
		end
		local function paint(names: { string }, color: { number })
			for _, n in names do
				local p = char:FindFirstChild(n)
				if p and p:IsA("BasePart") then
					p.Color = Util.rgb(color)
				end
			end
		end
		paint({ "UpperTorso", "LowerTorso", "Torso" }, outfit.torso)
		paint({ "RightUpperArm", "RightLowerArm", "LeftUpperArm", "LeftLowerArm", "Right Arm", "Left Arm" }, outfit.arms)
		paint({ "RightUpperLeg", "RightLowerLeg", "RightFoot", "LeftUpperLeg", "LeftLowerLeg", "LeftFoot", "Right Leg", "Left Leg" }, outfit.legs)
		local clothing = Assets.Clothing[outfit.id]
		if clothing then
			if clothing.shirt ~= "" then
				local s = Instance.new("Shirt")
				s.ShirtTemplate = clothing.shirt
				s.Parent = char
			end
			if clothing.pants ~= "" then
				local p = Instance.new("Pants")
				p.PantsTemplate = clothing.pants
				p.Parent = char
			end
		end
	end

	local hair = findItem("Hair", eq.Hair)
	if hair and hair.id ~= "Own" then
		for _, acc in char:GetChildren() do
			if acc:IsA("Accessory") and acc.AccessoryType == Enum.AccessoryType.Hair then
				acc:Destroy()
			end
		end
		Builders.hair(char, hair.id, Util.rgb(hair.color))
	end

	local coat = findItem("Coat", eq.Coat)
	if coat and coat.id ~= "None" then
		Builders.coat(char, coat.id, Util.rgb(coat.color), Util.rgb(coat.trim, Color3.fromRGB(40, 40, 40)))
	end

	local aura = findItem("Aura", eq.Aura)
	local root = Util.root(char)
	if aura and aura.id ~= "None" and root then
		local pe = Instance.new("ParticleEmitter")
		pe.Name = "AuraEmitter"
		pe.Color = ColorSequence.new(Util.rgb(aura.color))
		pe.LightEmission = 0.8
		pe.Rate = 18
		pe.Lifetime = NumberRange.new(0.8, 1.4)
		pe.Speed = NumberRange.new(1, 3)
		pe.SpreadAngle = Vector2.new(180, 180)
		pe.Size = NumberSequence.new({ NumberSequenceKeypoint.new(0, 0.5), NumberSequenceKeypoint.new(1, 0) })
		pe.Transparency = NumberSequence.new(0.2, 1)
		pe.Acceleration = Vector3.new(0, 4, 0)
		if Assets.Images.ParticleSpark ~= "" then
			pe.Texture = Assets.Images.ParticleSpark
		end
		pe.Parent = root
	end
	CharacterService.equipWeapon(player)
end

function CharacterService.equipWeapon(player: Player)
	local data = Reg.ProfileService.get(player)
	local char = player.Character
	if not data or not char then
		return
	end
	local skin = findItem("WeaponSkin", data.cosmetics.equipped.WeaponSkin)
	Builders.equipWeapon(char, CharacterService.weaponKind(player), skin)
end

local function nameTag(player: Player, char: Model)
	local headPart = char:FindFirstChild("Head")
	local hum = Util.humanoid(char)
	if not headPart or not hum then
		return
	end
	hum.DisplayDistanceType = Enum.HumanoidDisplayDistanceType.None
	local bb = Instance.new("BillboardGui")
	bb.Name = "NameTag"
	bb.Size = UDim2.fromOffset(200, 46)
	bb.StudsOffset = Vector3.new(0, 2.6, 0)
	bb.MaxDistance = 120
	bb.AlwaysOnTop = false
	local name = Instance.new("TextLabel")
	name.Name = "PlayerName"
	name.BackgroundTransparency = 1
	name.Size = UDim2.new(1, 0, 0.55, 0)
	name.Font = Enum.Font.GothamBold
	name.TextScaled = true
	name.TextColor3 = Color3.new(1, 1, 1)
	name.TextStrokeTransparency = 0.4
	name.Text = player.DisplayName
	name.Parent = bb
	local sub = Instance.new("TextLabel")
	sub.Name = "Sub"
	sub.BackgroundTransparency = 1
	sub.Position = UDim2.new(0, 0, 0.55, 0)
	sub.Size = UDim2.new(1, 0, 0.45, 0)
	sub.Font = Enum.Font.Gotham
	sub.TextScaled = true
	sub.TextColor3 = Color3.fromRGB(255, 225, 150)
	sub.TextStrokeTransparency = 0.5
	sub.Parent = bb
	local function refresh()
		local crew = player:GetAttribute("CrewName")
		local lvl = player:GetAttribute("Level") or 1
		sub.Text = ("Lv. %d%s"):format(lvl, if crew and crew ~= "" then "  ·  " .. crew else "")
	end
	refresh()
	player:GetAttributeChangedSignal("Level"):Connect(refresh)
	player:GetAttributeChangedSignal("CrewName"):Connect(refresh)
	bb.Parent = headPart
end

local function onCharacter(player: Player, char: Model)
	local hum = char:WaitForChild("Humanoid", 10) :: Humanoid?
	if not hum or not Reg.ProfileService.get(player) then
		return
	end
	char:WaitForChild("HumanoidRootPart", 10)
	-- Wait briefly for the avatar's appearance so cosmetics apply over it.
	if not player:HasAppearanceLoaded() then
		local t = os.clock()
		repeat
			task.wait(0.1)
		until player:HasAppearanceLoaded() or os.clock() - t > 4 or not char.Parent
	end
	if not char.Parent then
		return
	end
	hum.BreakJointsOnDeath = false
	-- Respawn at the home island's harbor, or on your ship during a crew battle.
	local root = Util.root(char)
	local spot: CFrame? = Reg.CrewBattleService.respawnCFrame(player)
	if not spot then
		local data = Reg.ProfileService.get(player)
		spot = Reg.WorldService.spawnCFrame(data.homeIsland)
	end
	if root and spot then
		char:PivotTo(spot)
	end
	CharacterService.applyStats(player, true)
	CharacterService.applyCosmetics(player)
	nameTag(player, char)
	player:SetAttribute("ProtectedUntil", os.clock() + Balance.PvP.SpawnProtection)
	Reg.CombatService.resetState(player)
	hum.Died:Connect(function()
		Reg.CombatService.onPlayerDied(player, char)
	end)
end

function CharacterService.Init(reg: any)
	Reg = reg

	reg.Remote.onAction("Style", function(player, args)
		local data = Reg.ProfileService.get(player)
		local mode = args.mode
		if not data or type(mode) ~= "string" then
			return
		end
		if mode == "Fruit" then
			if data.fruit == "" then
				Reg.Remote.notify(player, "You haven't eaten a cursed fruit.", "warn")
				return
			end
		elseif not Styles.Info[mode] then
			return
		end
		if CharacterService.mode(player) == mode then
			return
		end
		player:SetAttribute("Mode", mode)
		if mode ~= "Fruit" then
			data.style = mode
			Reg.ProfileService.changed(player)
		end
		CharacterService.equipWeapon(player)
		Reg.Remote.fx("Equip", { actor = player.Character, mode = mode })
	end)

	reg.Remote.onAction("Emote", function(player, args)
		local data = Reg.ProfileService.get(player)
		local id = args.id
		if not data or type(id) ~= "string" or not player.Character then
			return
		end
		local item = findItem("Emote", id)
		if not item then
			return
		end
		if not (item.free or data.cosmetics.owned["Emote:" .. id]) then
			return
		end
		if (emoteCooldown[player] or 0) > os.clock() then
			return
		end
		emoteCooldown[player] = os.clock() + 2
		if Reg.StatusService.isImpaired(player.Character) then
			return
		end
		Reg.Remote.fx("Emote", { actor = player.Character, id = id })
	end)
end

function CharacterService.Start()
	Reg.DataService.ProfileLoaded:Connect(function(player: Player, data)
		player:SetAttribute("Mode", data.style)
		if player.Character then
			task.spawn(onCharacter, player, player.Character)
		end
	end)
	Players.PlayerAdded:Connect(function(p)
		p.CharacterAdded:Connect(function(char)
			if Reg.ProfileService.get(p) then
				task.spawn(onCharacter, p, char)
			end
		end)
	end)
	for _, p in Players:GetPlayers() do
		p.CharacterAdded:Connect(function(char)
			if Reg.ProfileService.get(p) then
				task.spawn(onCharacter, p, char)
			end
		end)
	end
	Players.PlayerRemoving:Connect(function(p)
		emoteCooldown[p] = nil
	end)
end

return CharacterService
