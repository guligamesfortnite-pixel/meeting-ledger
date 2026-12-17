--!strict
-- Builds weapons, hats, hair, coats and decorations out of simple parts, so nothing needs uploading.
-- Used by the server (attached to characters and ships; they replicate) and by the client for previews.

local Util = require(script.Parent.Util)

local Builders = {}

local function deco(props: { [string]: any }): Part
	props.Anchored = false
	props.CanCollide = false
	props.CanQuery = false
	props.CanTouch = false
	props.Massless = true
	props.CastShadow = props.CastShadow == true
	return Util.part(props)
end
Builders.deco = deco

-- Welds `part` to `to` at `to.CFrame * offset` (offset in `to` space).
local function attachTo(part: BasePart, to: BasePart, offset: CFrame)
	part.CFrame = to.CFrame * offset
	local w = Instance.new("Weld")
	w.Part0 = to
	w.Part1 = part
	w.C0 = offset
	w.Parent = part
end
Builders.attachTo = attachTo

local function material(name: string?): Enum.Material
	if name then
		local ok, m = pcall(function()
			return (Enum.Material :: any)[name]
		end)
		if ok and m then
			return m
		end
	end
	return Enum.Material.SmoothPlastic
end
Builders.material = material

------------------------------------------------------------------ Weapons
-- Returns a Model whose PrimaryPart "Handle" is the grip. Blade/barrel point along the Handle's +Y.
function Builders.weapon(kind: string, skin: { [string]: any }?): Model
	local m = Instance.new("Model")
	m.Name = "Weapon"
	local color = Util.rgb(skin and skin.color, Color3.fromRGB(200, 205, 215))
	local mat = material(skin and skin.material or "Metal")
	local handle = deco({ Name = "Handle", Size = Vector3.new(0.35, 1.1, 0.35), Color = Color3.fromRGB(70, 45, 25), Material = Enum.Material.Wood, Parent = m })
	m.PrimaryPart = handle

	local function piece(props: { [string]: any }, offset: CFrame): Part
		props.Parent = m
		local p = deco(props)
		attachTo(p, handle, offset)
		return p
	end

	if kind == "Sword" then
		piece({ Name = "Guard", Size = Vector3.new(1.2, 0.18, 0.3), Color = Color3.fromRGB(200, 160, 60), Material = Enum.Material.Metal }, CFrame.new(0, 0.6, 0))
		local blade = piece({ Name = "Blade", Size = Vector3.new(0.12, 3.6, 0.32), Color = color, Material = mat, Reflectance = 0.2 }, CFrame.new(0, 2.45, 0))
		piece({ Name = "Tip", Shape = Enum.PartType.Block, Size = Vector3.new(0.1, 0.4, 0.22), Color = color, Material = mat }, CFrame.new(0, 4.4, 0))
		local a0 = Instance.new("Attachment")
		a0.Name = "TrailBottom"
		a0.Position = Vector3.new(0, -1.5, 0)
		a0.Parent = blade
		local a1 = Instance.new("Attachment")
		a1.Name = "TrailTop"
		a1.Position = Vector3.new(0, 1.9, 0)
		a1.Parent = blade
		local trail = Instance.new("Trail")
		trail.Name = "SwingTrail"
		trail.Attachment0 = a0
		trail.Attachment1 = a1
		trail.Lifetime = 0.18
		trail.Color = ColorSequence.new(Util.rgb(skin and skin.trail, Color3.new(1, 1, 1)))
		trail.Transparency = NumberSequence.new(0.2, 1)
		trail.LightEmission = 0.8
		trail.Enabled = false
		trail.Parent = blade
	elseif kind == "Pistol" or kind == "Rifle" then
		local long = kind == "Rifle"
		piece({ Name = "Body", Size = Vector3.new(0.35, 0.5, long and 3.2 or 1.4), Color = Color3.fromRGB(60, 40, 25), Material = Enum.Material.Wood }, CFrame.new(0, 0.6, long and -1.2 or -0.4))
		local barrel = piece({ Name = "Barrel", Shape = Enum.PartType.Cylinder, Size = Vector3.new(long and 3.4 or 1.6, 0.22, 0.22), Color = color, Material = mat }, CFrame.new(0, 0.75, long and -2.2 or -1.0) * CFrame.Angles(0, math.rad(90), 0))
		local muzzle = Instance.new("Attachment")
		muzzle.Name = "Muzzle"
		muzzle.Position = Vector3.new(long and 1.7 or 0.8, 0, 0)
		muzzle.Parent = barrel
	elseif kind == "Fists" then
		handle.Transparency = 1
		piece({ Name = "Wrap", Size = Vector3.new(0.7, 0.5, 0.7), Color = color, Material = Enum.Material.Fabric }, CFrame.new(0, 0, 0))
	end
	return m
end

-- Attaches a weapon model to a character's right hand (R15) or right arm (R6).
function Builders.equipWeapon(character: Model, kind: string, skin: { [string]: any }?): Model?
	local old = character:FindFirstChild("Weapon")
	if old then
		old:Destroy()
	end
	local hand = (character:FindFirstChild("RightHand") or character:FindFirstChild("Right Arm")) :: BasePart?
	if not hand then
		return nil
	end
	local w = Builders.weapon(kind, skin)
	local handle = w.PrimaryPart :: BasePart
	local isR6 = hand.Name == "Right Arm"
	local grip = if isR6 then CFrame.new(0, -1, -0.1) * CFrame.Angles(-math.pi / 2, 0, 0) else CFrame.new(0, -0.25, -0.15) * CFrame.Angles(-math.pi / 2, 0, 0)
	if kind == "Fists" then
		grip = if isR6 then CFrame.new(0, -0.8, 0) else CFrame.new(0, -0.05, 0)
	end
	attachTo(handle, hand, grip)
	w.Parent = character
	return w
end

------------------------------------------------------------------ Head wear (NPC hats and cosmetic hair)
local function head(character: Model): BasePart?
	return character:FindFirstChild("Head") :: BasePart?
end

function Builders.hat(character: Model, kind: string?, tint: Color3?)
	local h = head(character)
	if not h or not kind then
		return
	end
	local folder = Instance.new("Folder")
	folder.Name = "Headwear"
	folder.Parent = character
	local function add(props: { [string]: any }, offset: CFrame)
		props.Parent = folder
		local p = deco(props)
		attachTo(p, h, offset)
	end
	local navy = Color3.fromRGB(245, 245, 250)
	local blue = Color3.fromRGB(30, 50, 120)
	if kind == "Bandana" then
		add({ Size = Vector3.new(1.25, 0.45, 1.25), Color = tint or Color3.fromRGB(170, 30, 30), Material = Enum.Material.Fabric }, CFrame.new(0, 0.38, 0))
		add({ Size = Vector3.new(0.3, 0.6, 0.15), Color = tint or Color3.fromRGB(170, 30, 30), Material = Enum.Material.Fabric }, CFrame.new(0.3, 0.1, 0.65) * CFrame.Angles(0.3, 0, 0.3))
	elseif kind == "Tricorn" then
		add({ Size = Vector3.new(1.9, 0.18, 1.9), Color = Color3.fromRGB(25, 20, 20) }, CFrame.new(0, 0.62, 0))
		add({ Size = Vector3.new(1.1, 0.6, 1.1), Color = Color3.fromRGB(25, 20, 20) }, CFrame.new(0, 0.95, 0))
		add({ Size = Vector3.new(0.15, 0.08, 0.6), Color = Color3.fromRGB(220, 180, 70), Material = Enum.Material.Metal }, CFrame.new(0, 0.7, -0.95))
	elseif kind == "NavyCap" then
		add({ Size = Vector3.new(1.15, 0.5, 1.15), Color = navy }, CFrame.new(0, 0.65, 0))
		add({ Size = Vector3.new(1.0, 0.08, 0.5), Color = blue }, CFrame.new(0, 0.45, -0.7))
		add({ Size = Vector3.new(1.18, 0.12, 1.18), Color = blue }, CFrame.new(0, 0.45, 0))
	elseif kind == "OfficerCap" then
		add({ Size = Vector3.new(1.35, 0.35, 1.35), Color = navy }, CFrame.new(0, 0.8, 0))
		add({ Size = Vector3.new(1.05, 0.3, 1.05), Color = blue }, CFrame.new(0, 0.55, 0))
		add({ Size = Vector3.new(1.0, 0.08, 0.5), Color = Color3.fromRGB(15, 15, 20) }, CFrame.new(0, 0.45, -0.7))
		add({ Size = Vector3.new(0.3, 0.3, 0.06), Color = Color3.fromRGB(230, 190, 60), Material = Enum.Material.Metal }, CFrame.new(0, 0.6, -0.55))
	elseif kind == "AdmiralHat" then
		add({ Size = Vector3.new(2.4, 0.9, 0.7), Color = Color3.fromRGB(20, 25, 50) }, CFrame.new(0, 0.95, 0))
		add({ Size = Vector3.new(2.45, 0.12, 0.75), Color = Color3.fromRGB(230, 190, 60), Material = Enum.Material.Metal }, CFrame.new(0, 0.55, 0))
		add({ Size = Vector3.new(0.45, 0.45, 0.1), Color = Color3.fromRGB(230, 190, 60), Material = Enum.Material.Neon }, CFrame.new(0, 1.0, -0.38))
	elseif kind == "Horned" then
		add({ Size = Vector3.new(1.25, 0.5, 1.25), Color = Color3.fromRGB(120, 120, 130), Material = Enum.Material.Metal }, CFrame.new(0, 0.55, 0))
		add({ Size = Vector3.new(0.25, 0.9, 0.25), Color = Color3.fromRGB(235, 225, 200) }, CFrame.new(0.75, 0.9, 0) * CFrame.Angles(0, 0, -0.6))
		add({ Size = Vector3.new(0.25, 0.9, 0.25), Color = Color3.fromRGB(235, 225, 200) }, CFrame.new(-0.75, 0.9, 0) * CFrame.Angles(0, 0, 0.6))
	elseif kind == "Hood" then
		add({ Size = Vector3.new(1.4, 1.45, 1.4), Color = tint or Color3.fromRGB(50, 40, 40), Material = Enum.Material.Fabric, Transparency = 0 }, CFrame.new(0, 0.15, 0.12))
	end
end

function Builders.hair(character: Model, style: string, color: Color3)
	local h = head(character)
	if not h then
		return
	end
	local folder = Instance.new("Folder")
	folder.Name = "CosmeticHair"
	folder.Parent = character
	local function add(size: Vector3, offset: CFrame, shape: Enum.PartType?)
		local p = deco({ Size = size, Color = color, Material = Enum.Material.SmoothPlastic, Shape = shape or Enum.PartType.Block, Parent = folder })
		attachTo(p, h, offset)
	end
	if style == "Buzz" then
		add(Vector3.new(1.22, 0.25, 1.22), CFrame.new(0, 0.5, 0.02))
	elseif style == "Tail" then
		add(Vector3.new(1.25, 0.4, 1.25), CFrame.new(0, 0.5, 0.05))
		add(Vector3.new(0.35, 1.3, 0.35), CFrame.new(0, -0.2, 0.75) * CFrame.Angles(0.25, 0, 0))
	elseif style == "Spikes" then
		add(Vector3.new(1.25, 0.35, 1.25), CFrame.new(0, 0.5, 0))
		for i = 0, 6 do
			local a = i / 7 * math.pi * 2
			add(Vector3.new(0.3, 0.9, 0.3), CFrame.new(math.cos(a) * 0.4, 0.85, math.sin(a) * 0.4) * CFrame.Angles(math.sin(a) * 0.6, 0, -math.cos(a) * 0.6))
		end
	elseif style == "Topknot" then
		add(Vector3.new(1.24, 0.3, 1.24), CFrame.new(0, 0.5, 0))
		add(Vector3.new(0.55, 0.55, 0.55), CFrame.new(0, 0.95, 0.15), Enum.PartType.Ball)
	elseif style == "Braids" then
		add(Vector3.new(1.26, 0.4, 1.26), CFrame.new(0, 0.48, 0.03))
		add(Vector3.new(0.28, 1.6, 0.28), CFrame.new(0.5, -0.5, 0.45))
		add(Vector3.new(0.28, 1.6, 0.28), CFrame.new(-0.5, -0.5, 0.45))
	end
end

function Builders.coat(character: Model, style: string, color: Color3, trim: Color3)
	local torso = (character:FindFirstChild("UpperTorso") or character:FindFirstChild("Torso")) :: BasePart?
	if not torso then
		return
	end
	local folder = Instance.new("Folder")
	folder.Name = "CosmeticCoat"
	folder.Parent = character
	local function add(size: Vector3, offset: CFrame, c: Color3, mat: Enum.Material?)
		local p = deco({ Size = size, Color = c, Material = mat or Enum.Material.Fabric, Parent = folder })
		attachTo(p, torso, offset)
	end
	if style == "Duster" or style == "Greatcoat" then
		add(Vector3.new(2.1, 3.2, 0.15), CFrame.new(0, -0.9, 0.58), color)
		add(Vector3.new(0.15, 3.0, 1.1), CFrame.new(1.05, -0.9, 0.05), color)
		add(Vector3.new(0.15, 3.0, 1.1), CFrame.new(-1.05, -0.9, 0.05), color)
		add(Vector3.new(2.2, 0.3, 1.25), CFrame.new(0, 0.75, 0.05), trim)
		if style == "Greatcoat" then
			add(Vector3.new(2.15, 0.15, 0.2), CFrame.new(0, -2.45, 0.6), trim, Enum.Material.Metal)
		end
	elseif style == "Cape" then
		add(Vector3.new(2.3, 3.6, 0.12), CFrame.new(0, -1.0, 0.62) * CFrame.Angles(0.12, 0, 0), color)
		add(Vector3.new(2.4, 0.35, 0.3), CFrame.new(0, 0.8, 0.5), trim, Enum.Material.Metal)
	elseif style == "Fur" then
		add(Vector3.new(2.6, 0.7, 1.6), CFrame.new(0, 0.85, 0.05), trim, Enum.Material.Sand)
		add(Vector3.new(2.1, 2.6, 0.2), CFrame.new(0, -0.6, 0.6), color)
	end
end

------------------------------------------------------------------ Ship decorations
function Builders.figurehead(parent: Instance, bow: CFrame, kind: string, color: Color3, glow: boolean?)
	if kind == "None" then
		return
	end
	local mat = if glow then Enum.Material.Neon else Enum.Material.SmoothPlastic
	local function add(size: Vector3, offset: CFrame, shape: Enum.PartType?)
		Util.part({ Size = size, CFrame = bow * offset, Color = color, Material = mat, Shape = shape or Enum.PartType.Block, Anchored = false, CanCollide = false, Massless = true, Parent = parent })
	end
	if kind == "Gull" then
		add(Vector3.new(1.4, 1.4, 2.2), CFrame.new(0, 1, -1), Enum.PartType.Ball)
		add(Vector3.new(5, 0.2, 1.4), CFrame.new(0, 1.3, -0.8) * CFrame.Angles(0, 0, 0.2))
		add(Vector3.new(0.4, 0.3, 0.9), CFrame.new(0, 1.1, -2.3))
	elseif kind == "Serpent" then
		for i = 0, 5 do
			add(Vector3.new(1.1, 1.1, 1.1), CFrame.new(0, 0.5 + i * 0.6, -0.6 - i * 0.5) * CFrame.Angles(0, i * 0.5, 0), Enum.PartType.Ball)
		end
		add(Vector3.new(1.4, 1, 2), CFrame.new(0, 4.2, -3.6))
	elseif kind == "Lion" then
		add(Vector3.new(3, 3, 1), CFrame.new(0, 1.5, -1), Enum.PartType.Cylinder)
		add(Vector3.new(1.8, 1.8, 2), CFrame.new(0, 1.5, -1.8))
		add(Vector3.new(0.9, 0.6, 0.8), CFrame.new(0, 1.2, -3))
	elseif kind == "Phoenix" then
		add(Vector3.new(1.4, 1.4, 1.4), CFrame.new(0, 2, -1.5), Enum.PartType.Ball)
		add(Vector3.new(4, 0.3, 2.5), CFrame.new(2.3, 2.4, -1) * CFrame.Angles(0, 0, 0.5))
		add(Vector3.new(4, 0.3, 2.5), CFrame.new(-2.3, 2.4, -1) * CFrame.Angles(0, 0, -0.5))
		add(Vector3.new(0.4, 0.4, 1.2), CFrame.new(0, 2, -2.6))
	elseif kind == "Kraken" then
		add(Vector3.new(2.4, 2.4, 2.4), CFrame.new(0, 2, -1.2), Enum.PartType.Ball)
		for i = -2, 2 do
			add(Vector3.new(0.5, 0.5, 3.5), CFrame.new(i * 0.6, 0.6, -2.4) * CFrame.Angles(0.5, i * 0.25, 0))
		end
	end
end

-- Draws an emblem on a flag face. `face` is the flag part's CFrame; the emblem sits on its front.
function Builders.emblem(parent: Instance, face: CFrame, kind: string, color: Color3, scale: number)
	local function add(size: Vector3, offset: CFrame, shape: Enum.PartType?)
		Util.part({ Size = size * scale, CFrame = face * CFrame.new(offset.Position * scale) * offset.Rotation, Color = color, Shape = shape or Enum.PartType.Block, Anchored = false, CanCollide = false, Massless = true, Parent = parent })
	end
	if kind == "Skull" then
		add(Vector3.new(0.12, 1.4, 1.4), CFrame.new(0.1, 0.3, 0), Enum.PartType.Block)
		add(Vector3.new(0.12, 0.5, 0.9), CFrame.new(0.1, -0.55, 0))
		add(Vector3.new(0.12, 0.25, 2.6), CFrame.new(0.1, -1.1, 0) * CFrame.Angles(0.6, 0, 0))
		add(Vector3.new(0.12, 0.25, 2.6), CFrame.new(0.1, -1.1, 0) * CFrame.Angles(-0.6, 0, 0))
	elseif kind == "Sabers" then
		add(Vector3.new(0.12, 2.8, 0.22), CFrame.new(0.1, 0, 0) * CFrame.Angles(0.7, 0, 0))
		add(Vector3.new(0.12, 2.8, 0.22), CFrame.new(0.1, 0, 0) * CFrame.Angles(-0.7, 0, 0))
	elseif kind == "Anchor" then
		add(Vector3.new(0.12, 2.4, 0.3), CFrame.new(0.1, 0, 0))
		add(Vector3.new(0.12, 0.3, 1.4), CFrame.new(0.1, 0.8, 0))
		add(Vector3.new(0.12, 0.3, 1.6), CFrame.new(0.1, -1.05, 0.55) * CFrame.Angles(0.6, 0, 0))
		add(Vector3.new(0.12, 0.3, 1.6), CFrame.new(0.1, -1.05, -0.55) * CFrame.Angles(-0.6, 0, 0))
	elseif kind == "Compass" then
		for i = 0, 3 do
			add(Vector3.new(0.12, 2.6, 0.35), CFrame.new(0.1, 0, 0) * CFrame.Angles(i * math.pi / 4, 0, 0))
		end
	elseif kind == "Eye" then
		add(Vector3.new(0.12, 1.2, 2.6), CFrame.new(0.1, 0, 0))
		add(Vector3.new(0.14, 0.9, 0.9), CFrame.new(0.12, 0, 0), Enum.PartType.Cylinder)
	end
end

return Builders
