--!nonstrict
-- Builds the world from Config/World at server start: the sea (terrain water), five themed islands,
-- the Navy fortress, harbors, docks, NPC stations and safe zones. Also answers world questions
-- (safe zones, spawn points, docks) and runs the day/night cycle.

local Players = game:GetService("Players")
local Lighting = game:GetService("Lighting")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Workspace = game:GetService("Workspace")

local Shared = ReplicatedStorage:WaitForChild("Shared")
local World = require(Shared.Config.World)
local Quests = require(Shared.Config.Quests)
local SpawnRules = require(Shared.Logic.SpawnRules)
local Util = require(Shared.Util)

local WorldService = {}

local Reg: any
local rng = Random.new(20261217) -- fixed seed: the same map every server
local mapFolder: Folder
local safeZones: { { center: Vector3, radius: number, island: string } } = {}
local spawnPoints: { [string]: CFrame } = {}
local G = World.GroundHeight

local function rgb(r: number, g: number, b: number): Color3
	return Color3.fromRGB(r, g, b)
end

local THEMES = {
	Grass = { top = rgb(96, 160, 70), mid = rgb(140, 170, 80), beach = rgb(230, 215, 160), topMat = Enum.Material.Grass, rock = rgb(120, 120, 115) },
	Beach = { top = rgb(240, 225, 170), mid = rgb(235, 218, 165), beach = rgb(245, 232, 185), topMat = Enum.Material.Sand, rock = rgb(200, 120, 110) },
	Volcanic = { top = rgb(60, 50, 48), mid = rgb(80, 65, 60), beach = rgb(40, 35, 35), topMat = Enum.Material.Basalt, rock = rgb(35, 30, 30) },
	Snow = { top = rgb(240, 245, 250), mid = rgb(210, 225, 235), beach = rgb(200, 205, 210), topMat = Enum.Material.Snow, rock = rgb(150, 160, 175) },
	Storm = { top = rgb(85, 95, 105), mid = rgb(100, 105, 115), beach = rgb(120, 120, 125), topMat = Enum.Material.Slate, rock = rgb(70, 75, 90) },
	Fortress = { top = rgb(120, 125, 125), mid = rgb(140, 140, 135), beach = rgb(200, 190, 160), topMat = Enum.Material.Cobblestone, rock = rgb(100, 100, 105) },
}

local function part(props: { [string]: any }): Part
	if props.Parent == nil then
		props.Parent = mapFolder
	end
	return Util.part(props)
end

-- A vertical cylinder whose top surface is at `topY`.
local function disc(center: Vector3, radius: number, topY: number, bottomY: number, color: Color3, mat: Enum.Material, parent: Instance?): Part
	local h = topY - bottomY
	return part({
		Shape = Enum.PartType.Cylinder,
		Size = Vector3.new(h, radius * 2, radius * 2),
		CFrame = CFrame.new(center.X, bottomY + h / 2, center.Z) * CFrame.Angles(0, 0, math.rad(90)),
		Color = color,
		Material = mat,
		Parent = parent,
	})
end

------------------------------------------------------------------ Props
local function tree(at: Vector3, kind: string, parent: Instance)
	local m = Instance.new("Model")
	m.Name = "Tree"
	m.Parent = parent
	if kind == "Palm" then
		local h = rng:NextNumber(14, 20)
		local lean = rng:NextNumber(-0.2, 0.2)
		part({ Size = Vector3.new(1.4, h, 1.4), CFrame = CFrame.new(at + Vector3.new(0, h / 2, 0)) * CFrame.Angles(lean, 0, lean), Color = rgb(140, 105, 70), Material = Enum.Material.Wood, Parent = m })
		local top = at + Vector3.new(lean * -h * 0.5, h, lean * h * 0.5)
		for i = 0, 5 do
			local a = i / 6 * math.pi * 2
			part({ Size = Vector3.new(1.6, 0.3, 9), CFrame = CFrame.new(top) * CFrame.Angles(0, a, 0) * CFrame.new(0, 0, -4) * CFrame.Angles(-0.35, 0, 0), Color = rgb(70, 150, 60), Material = Enum.Material.Grass, CanCollide = false, Parent = m })
		end
	elseif kind == "Pine" then
		local h = rng:NextNumber(14, 22)
		part({ Size = Vector3.new(1.6, h * 0.4, 1.6), CFrame = CFrame.new(at + Vector3.new(0, h * 0.2, 0)), Color = rgb(100, 70, 45), Material = Enum.Material.Wood, Parent = m })
		for i = 0, 2 do
			local r = (3 - i) * 3
			part({ Shape = Enum.PartType.Ball, Size = Vector3.new(r * 2, r * 1.4, r * 2), CFrame = CFrame.new(at + Vector3.new(0, h * 0.35 + i * 4, 0)), Color = rgb(235, 242, 248), Material = Enum.Material.Snow, Parent = m })
		end
	elseif kind == "Dead" then
		local h = rng:NextNumber(10, 15)
		part({ Size = Vector3.new(1.2, h, 1.2), CFrame = CFrame.new(at + Vector3.new(0, h / 2, 0)), Color = rgb(40, 35, 32), Material = Enum.Material.Wood, Parent = m })
		part({ Size = Vector3.new(0.6, 5, 0.6), CFrame = CFrame.new(at + Vector3.new(1.5, h * 0.7, 0)) * CFrame.Angles(0, 0, -0.8), Color = rgb(40, 35, 32), Material = Enum.Material.Wood, Parent = m })
	else
		local h = rng:NextNumber(10, 16)
		part({ Size = Vector3.new(2, h, 2), CFrame = CFrame.new(at + Vector3.new(0, h / 2, 0)), Color = rgb(110, 80, 50), Material = Enum.Material.Wood, Parent = m })
		part({ Shape = Enum.PartType.Ball, Size = Vector3.new(12, 10, 12), CFrame = CFrame.new(at + Vector3.new(0, h + 2, 0)), Color = rgb(60, 130, 55), Material = Enum.Material.Grass, Parent = m })
	end
end

local function rock(at: Vector3, color: Color3, size: number, parent: Instance)
	part({ Size = Vector3.new(size, size * 0.7, size * 0.9), CFrame = CFrame.new(at + Vector3.new(0, size * 0.25, 0)) * CFrame.Angles(rng:NextNumber() * 0.5, rng:NextNumber() * 6, rng:NextNumber() * 0.5), Color = color, Material = Enum.Material.Rock, Parent = parent })
end

local function house(at: Vector3, facing: number, parent: Instance, wall: Color3, roof: Color3)
	local m = Instance.new("Model")
	m.Name = "House"
	m.Parent = parent
	local w, d, h = rng:NextNumber(14, 20), rng:NextNumber(12, 16), rng:NextNumber(10, 13)
	local base = CFrame.new(at) * CFrame.Angles(0, facing, 0)
	part({ Size = Vector3.new(w, h, d), CFrame = base * CFrame.new(0, h / 2, 0), Color = wall, Material = Enum.Material.WoodPlanks, Parent = m })
	part({ Size = Vector3.new(4, 7, 0.4), CFrame = base * CFrame.new(0, 3.5, -d / 2 - 0.1), Color = rgb(70, 45, 25), Material = Enum.Material.Wood, Parent = m })
	part({ Size = Vector3.new(3, 3, 0.4), CFrame = base * CFrame.new(w / 4, h * 0.6, -d / 2 - 0.1), Color = rgb(255, 230, 150), Material = Enum.Material.Neon, Transparency = 0.3, Parent = m })
	local wedge = Instance.new("WedgePart")
	wedge.Anchored = true
	wedge.Size = Vector3.new(w + 1, 5, d / 2 + 0.5)
	wedge.CFrame = base * CFrame.new(0, h + 2.5, -d / 4) * CFrame.Angles(0, math.pi, 0)
	wedge.Color = roof
	wedge.Material = Enum.Material.Slate
	wedge.Parent = m
	local wedge2 = wedge:Clone()
	wedge2.CFrame = base * CFrame.new(0, h + 2.5, d / 4)
	wedge2.Parent = m
end

local function lamp(at: Vector3, parent: Instance)
	part({ Size = Vector3.new(0.6, 9, 0.6), CFrame = CFrame.new(at + Vector3.new(0, 4.5, 0)), Color = rgb(40, 40, 40), Material = Enum.Material.Metal, Parent = parent })
	local bulb = part({ Size = Vector3.new(1.4, 1.4, 1.4), CFrame = CFrame.new(at + Vector3.new(0, 9.4, 0)), Color = rgb(255, 210, 120), Material = Enum.Material.Neon, Parent = parent })
	local light = Instance.new("PointLight")
	light.Range = 22
	light.Brightness = 1.2
	light.Color = rgb(255, 200, 120)
	light.Parent = bulb
end

local function crateStack(at: Vector3, parent: Instance)
	for i = 0, rng:NextInteger(1, 3) do
		part({ Size = Vector3.new(3, 3, 3), CFrame = CFrame.new(at + Vector3.new(rng:NextNumber(-1, 1), 1.5 + i * 3, rng:NextNumber(-1, 1))) * CFrame.Angles(0, rng:NextNumber() * 1.5, 0), Color = rgb(150, 110, 70), Material = Enum.Material.WoodPlanks, Parent = parent })
	end
end

------------------------------------------------------------------ Friendly NPC stations
-- A non-attackable NPC with a prompt. `menu` tells the client which menu tab to open.
function WorldService.station(at: Vector3, facing: Vector3, name: string, title: string, shirt: { number }, menu: string?, parent: Instance): Model
	local rig = Reg.NPCService.buildRig(shirt, { 60, 50, 45 }, 1)
	rig.Name = name
	rig:SetAttribute("Untargetable", true)
	rig:SetAttribute("Station", menu or "Talk")
	for _, d in rig:GetDescendants() do
		if d:IsA("BasePart") then
			d.Anchored = true
		end
	end
	local hum = Util.humanoid(rig)
	-- stand on whatever ground is under the spot
	local groundHit = Workspace:Raycast(at + Vector3.new(0, 60, 0), Vector3.new(0, -120, 0))
	local y = if groundHit then groundHit.Position.Y else at.Y
	local feet = Vector3.new(at.X, y, at.Z)
	local look = Vector3.new(facing.X, 0, facing.Z)
	if look.Magnitude < 0.1 then
		look = Vector3.new(0, 0, -1)
	end
	local hip = if hum then hum.HipHeight else 2
	local rootHalf = (Util.root(rig) :: BasePart).Size.Y / 2
	rig:PivotTo(CFrame.lookAt(feet + Vector3.new(0, hip + rootHalf, 0), feet + Vector3.new(0, hip + rootHalf, 0) + look.Unit))
	if hum then
		hum.DisplayDistanceType = Enum.HumanoidDisplayDistanceType.None
	end
	local headPart = rig:FindFirstChild("Head") :: BasePart?
	if headPart then
		local bb = Instance.new("BillboardGui")
		bb.Size = UDim2.fromOffset(220, 44)
		bb.StudsOffset = Vector3.new(0, 2.8, 0)
		bb.MaxDistance = 90
		local t = Instance.new("TextLabel")
		t.BackgroundTransparency = 1
		t.Size = UDim2.fromScale(1, 1)
		t.Font = Enum.Font.GothamBold
		t.TextScaled = true
		t.RichText = true
		t.TextColor3 = rgb(255, 235, 170)
		t.TextStrokeTransparency = 0.3
		t.Text = ("%s\n<font size=\"14\" color=\"#ffffff\">%s</font>"):format(name, title)
		t.Parent = bb
		bb.Parent = headPart
	end
	local root = Util.root(rig)
	if root then
		local prompt = Instance.new("ProximityPrompt")
		prompt.ActionText = title
		prompt.ObjectText = name
		prompt.MaxActivationDistance = 12
		prompt.RequiresLineOfSight = false
		prompt.KeyboardKeyCode = Enum.KeyCode.E
		prompt:SetAttribute("Menu", menu or "")
		prompt.Parent = root
	end
	rig.Parent = parent
	return rig
end

------------------------------------------------------------------ Islands
local function decorate(key: string, isl: { [string]: any }, folder: Folder, center: Vector3)
	local theme = THEMES[isl.theme]
	local R = isl.radius - 30
	local function freeSpot(): Vector3?
		for _ = 1, 8 do
			local a = rng:NextNumber() * math.pi * 2
			local r = math.sqrt(rng:NextNumber()) * R
			local p = center + Vector3.new(math.cos(a) * r, G, math.sin(a) * r)
			local blocked = false
			if isl.safeZone then
				local sz = Util.at({ center.X, center.Z }, isl.safeZone.offset, G)
				if (p - sz).Magnitude < isl.safeZone.radius * 0.7 then
					blocked = true
				end
			end
			for _, c in isl.camps do
				if (p - Util.at({ center.X, center.Z }, c.offset, G)).Magnitude < 22 then
					blocked = true
				end
			end
			if not blocked then
				return p
			end
		end
		return nil
	end
	local treeKind = ({ Grass = "Oak", Beach = "Palm", Volcanic = "Dead", Snow = "Pine", Storm = "Dead", Fortress = "Oak" })[isl.theme]
	local treeCount = if isl.theme == "Fortress" then 6 else 34
	for _ = 1, treeCount do
		local p = freeSpot()
		if p then
			tree(p, if isl.theme == "Grass" and rng:NextNumber() < 0.35 then "Palm" else treeKind, folder)
		end
	end
	for _ = 1, 22 do
		local p = freeSpot()
		if p then
			rock(p, theme.rock, rng:NextNumber(3, 8), folder)
		end
	end
	-- beach palms on the shore ring
	if isl.theme == "Grass" or isl.theme == "Beach" then
		for i = 1, 14 do
			local a = i / 14 * math.pi * 2 + rng:NextNumber() * 0.2
			tree(center + Vector3.new(math.cos(a) * (isl.radius - 12), 1.5, math.sin(a) * (isl.radius - 12)), "Palm", folder)
		end
	end

	if isl.theme == "Beach" then
		for _ = 1, 30 do
			local a = rng:NextNumber() * math.pi * 2
			local r = isl.radius + rng:NextNumber(5, 40)
			local colors = { rgb(255, 120, 130), rgb(255, 180, 90), rgb(120, 220, 210), rgb(200, 120, 255) }
			part({ Size = Vector3.new(2, rng:NextNumber(4, 9), 2), CFrame = CFrame.new(center + Vector3.new(math.cos(a) * r, -3, math.sin(a) * r)) * CFrame.Angles(rng:NextNumber(-0.4, 0.4), 0, rng:NextNumber(-0.4, 0.4)), Color = colors[rng:NextInteger(1, #colors)], Material = Enum.Material.Pebble, Parent = folder })
		end
	elseif isl.theme == "Volcanic" then
		-- volcano cone with a lava crater (decorative; sits away from the camps)
		local vc = center + Vector3.new(60, 0, -60)
		for i = 0, 7 do
			disc(vc, 70 - i * 8, G + 8 + i * 8, G, rgb(55 - i * 2, 45, 42), Enum.Material.Basalt, folder)
		end
		local crater = disc(vc, 12, G + 66, G + 60, rgb(255, 100, 20), Enum.Material.Neon, folder)
		local fire = Instance.new("Fire")
		fire.Size = 25
		fire.Heat = 20
		fire.Parent = crater
		local smoke = Instance.new("Smoke")
		smoke.Size = 30
		smoke.RiseVelocity = 12
		smoke.Opacity = 0.15
		smoke.Parent = crater
		for i = 1, 5 do
			local a = i * 1.2
			part({ Size = Vector3.new(4, 0.4, 50), CFrame = CFrame.new(vc + Vector3.new(math.cos(a) * 60, G + 0.2, math.sin(a) * 60)) * CFrame.Angles(0, a, 0), Color = rgb(255, 90, 20), Material = Enum.Material.Neon, CanCollide = false, Parent = folder })
		end
	elseif isl.theme == "Snow" then
		for _ = 1, 16 do
			local p = freeSpot()
			if p then
				part({ Size = Vector3.new(3, rng:NextNumber(8, 16), 3), CFrame = CFrame.new(p + Vector3.new(0, 5, 0)) * CFrame.Angles(rng:NextNumber(-0.3, 0.3), 0, rng:NextNumber(-0.3, 0.3)), Color = rgb(170, 220, 255), Material = Enum.Material.Ice, Transparency = 0.2, Parent = folder })
			end
		end
		disc(center + Vector3.new(-40, 0, 80), 26, G + 0.2, G - 1, rgb(180, 225, 255), Enum.Material.Ice, folder)
	elseif isl.theme == "Storm" then
		for _ = 1, 14 do
			local p = freeSpot()
			if p then
				local h = rng:NextNumber(8, 22)
				part({ Size = Vector3.new(4, h, 4), CFrame = CFrame.new(p + Vector3.new(0, h / 2, 0)), Color = rgb(150, 150, 160), Material = Enum.Material.Marble, Parent = folder })
			end
		end
		for _ = 1, 10 do
			local p = freeSpot()
			if p then
				local spire = part({ Size = Vector3.new(2.5, rng:NextNumber(10, 18), 2.5), CFrame = CFrame.new(p + Vector3.new(0, 7, 0)) * CFrame.Angles(0.2, rng:NextNumber() * 3, 0.15), Color = rgb(255, 240, 120), Material = Enum.Material.Neon, Transparency = 0.25, Parent = folder })
				local l = Instance.new("PointLight")
				l.Color = rgb(255, 240, 150)
				l.Range = 18
				l.Parent = spire
			end
		end
	elseif isl.theme == "Fortress" then
		-- outer wall ring with towers and a gate facing the harbor
		local wallR = isl.radius - 40
		local segments = 24
		local gateAngle = math.atan2(isl.safeZone.offset[2], isl.safeZone.offset[1])
		for i = 0, segments - 1 do
			local a = i / segments * math.pi * 2
			local diff = math.abs(((a - gateAngle + math.pi) % (2 * math.pi)) - math.pi)
			if diff > 0.2 then
				local len = 2 * math.pi * wallR / segments + 1
				part({ Size = Vector3.new(len, 22, 5), CFrame = CFrame.new(center + Vector3.new(math.cos(a) * wallR, G + 11, math.sin(a) * wallR)) * CFrame.Angles(0, -a + math.pi / 2, 0), Color = rgb(170, 170, 165), Material = Enum.Material.Brick, Parent = folder })
			end
			if i % 4 == 0 then
				local tp = center + Vector3.new(math.cos(a) * wallR, G, math.sin(a) * wallR)
				disc(tp, 9, G + 32, G, rgb(190, 190, 185), Enum.Material.Brick, folder)
				disc(tp, 10, G + 34, G + 32, rgb(30, 50, 120), Enum.Material.Slate, folder)
				local pole = part({ Size = Vector3.new(0.5, 12, 0.5), CFrame = CFrame.new(tp + Vector3.new(0, G + 40, 0)), Color = rgb(60, 60, 60), Material = Enum.Material.Metal, Parent = folder })
				part({ Size = Vector3.new(0.2, 4, 6), CFrame = pole.CFrame * CFrame.new(0, 4, 3), Color = rgb(245, 245, 250), Material = Enum.Material.Fabric, Parent = folder })
			end
		end
		-- central keep
		part({ Size = Vector3.new(60, 30, 60), CFrame = CFrame.new(center + Vector3.new(0, G + 15, -95)), Color = rgb(200, 200, 195), Material = Enum.Material.Brick, Parent = folder })
		part({ Size = Vector3.new(64, 3, 64), CFrame = CFrame.new(center + Vector3.new(0, G + 31.5, -95)), Color = rgb(30, 50, 120), Material = Enum.Material.Slate, Parent = folder })
	end

	-- Town houses around the harbor safe zone
	if isl.safeZone and (isl.houses or 0) > 0 then
		local sz = Util.at({ center.X, center.Z }, isl.safeZone.offset, G)
		local ring = if key == "Driftwood" then 75 else 32
		for i = 1, isl.houses do
			local a = i / isl.houses * math.pi * 2 + 0.3
			local p = sz + Vector3.new(math.cos(a) * ring, 0, math.sin(a) * ring)
			house(p, -a - math.pi / 2, folder, rgb(200 - i * 5, 170, 130), rgb(140, 50 + i * 8, 40))
			lamp(p + Vector3.new(math.cos(a) * -14, 0, math.sin(a) * -14), folder)
			crateStack(p + Vector3.new(math.cos(a + 0.4) * 12, 0, math.sin(a + 0.4) * 12), folder)
		end
	end
end

local function buildDock(isl: { [string]: any }, center: Vector3, folder: Folder)
	local dockStart = Util.at({ center.X, center.Z }, isl.dock, G)
	local shipAt = Util.at({ center.X, center.Z }, isl.shipSpawn, 0)
	local dir = Util.flat(shipAt - dockStart)
	local len = (Vector3.new(shipAt.X, 0, shipAt.Z) - Vector3.new(dockStart.X, 0, dockStart.Z)).Magnitude - 22
	local mid = dockStart + dir * (len / 2)
	part({ Name = "Dock", Size = Vector3.new(12, 1, len), CFrame = CFrame.lookAt(Vector3.new(mid.X, 2.5, mid.Z), Vector3.new(mid.X, 2.5, mid.Z) + dir), Color = rgb(130, 95, 60), Material = Enum.Material.WoodPlanks, Parent = folder })
	for i = 0, math.floor(len / 10) do
		for _, side in { -1, 1 } do
			local p = dockStart + dir * (i * 10) + dir:Cross(Vector3.yAxis) * side * 6
			part({ Size = Vector3.new(1.2, 14, 1.2), CFrame = CFrame.new(p.X, -4, p.Z), Color = rgb(90, 65, 40), Material = Enum.Material.Wood, Parent = folder })
		end
	end
	isl._dockEnd = dockStart + dir * len
	isl._shipCFrame = CFrame.lookAt(shipAt, shipAt + dir:Cross(Vector3.yAxis))
end

local function buildIsland(key: string)
	local isl = World.Islands[key]
	local theme = THEMES[isl.theme]
	local folder = Instance.new("Folder")
	folder.Name = key
	folder.Parent = mapFolder
	local center = Vector3.new(isl.center[1], 0, isl.center[2])
	local R = isl.radius
	disc(center, R, 1.5, -World.SeaDepth - 2, theme.beach, Enum.Material.Sand, folder)
	disc(center, R - 8, 3, -World.SeaDepth - 2, theme.beach, Enum.Material.Sand, folder)
	disc(center, R - 16, 4.5, -World.SeaDepth - 2, theme.mid, theme.topMat, folder)
	disc(center, R - 26, G, -World.SeaDepth - 2, theme.top, theme.topMat, folder)

	-- Safe zone (harbor) and spawn
	if isl.safeZone then
		local sc = Util.at(isl.center, isl.safeZone.offset, G)
		table.insert(safeZones, { center = sc, radius = isl.safeZone.radius, island = key })
		local ring = disc(sc, isl.safeZone.radius, G + 0.15, G + 0.05, rgb(120, 200, 255), Enum.Material.Neon, folder)
		ring.Transparency = 0.85
		ring.CanCollide = false
		ring.CanQuery = false
		ring.Name = "SafeZone"
		local plaza = disc(sc, math.min(30, isl.safeZone.radius * 0.6), G + 0.2, G, rgb(190, 180, 160), Enum.Material.Cobblestone, folder)
		plaza.Name = "Plaza"
	end
	local spawnPos = Util.at(isl.center, isl.spawn, G)
	spawnPoints[key] = CFrame.new(spawnPos + Vector3.new(0, 4, 0))
	local sp = Instance.new("SpawnLocation")
	sp.Name = key .. "Spawn"
	sp.Anchored = true
	sp.Size = Vector3.new(8, 1, 8)
	sp.CFrame = CFrame.new(spawnPos + Vector3.new(0, 0.6, 0))
	sp.Color = rgb(80, 140, 200)
	sp.Material = Enum.Material.SmoothPlastic
	sp.Duration = 0
	sp.Neutral = true
	sp.Enabled = key == World.StartIsland
	sp.Parent = folder

	buildDock(isl, center, folder)
	decorate(key, isl, folder, center)

	-- Stations
	local face = Util.at(isl.center, isl.spawn, G)
	local giver = Quests.Givers[key]
	if giver then
		WorldService.station(Util.at(isl.center, isl.questGiver, G), face - Util.at(isl.center, isl.questGiver, G), giver.name, "Quests", giver.shirt, "Quest", folder)
	end
	local dockStart = Util.at(isl.center, isl.dock, G)
	local dockDir = Util.flat(Util.at(isl.center, isl.shipSpawn, 0) - dockStart)
	local shipwrightAt = if isl.shipwright then Util.at(isl.center, isl.shipwright, G) else dockStart - dockDir * 10 + dockDir:Cross(Vector3.yAxis) * 9
	WorldService.station(shipwrightAt, face - shipwrightAt, "Shipwright", "Ships", { 90, 60, 40 }, "Ships", folder)
	if isl.fruitDealer then
		WorldService.station(Util.at(isl.center, isl.fruitDealer, G), face - Util.at(isl.center, isl.fruitDealer, G), "Fruit Dealer Mirelle", "Cursed Fruits", { 120, 40, 120 }, "Fruits", folder)
	end
	if isl.trainer then
		WorldService.station(Util.at(isl.center, isl.trainer, G), face - Util.at(isl.center, isl.trainer, G), "Willmaster Oduya", "Willpower", { 200, 200, 200 }, "Willpower", folder)
	end
	if isl.cosmeticShop then
		WorldService.station(Util.at(isl.center, isl.cosmeticShop, G), face - Util.at(isl.center, isl.cosmeticShop, G), "Tailor Benedetta", "Outfitter", { 200, 80, 120 }, "Shop", folder)
	end
	if isl.wantedBoard then
		local at = Util.at(isl.center, isl.wantedBoard, G)
		local board = part({ Name = "WantedBoard", Size = Vector3.new(30, 14, 1), CFrame = CFrame.lookAt(at + Vector3.new(0, 9, 0), face + Vector3.new(0, 9, 0)), Color = rgb(100, 70, 45), Material = Enum.Material.WoodPlanks, Parent = folder })
		part({ Size = Vector3.new(1, 9, 1), CFrame = board.CFrame * CFrame.new(-13, -10, 0), Color = rgb(80, 55, 35), Material = Enum.Material.Wood, Parent = folder })
		part({ Size = Vector3.new(1, 9, 1), CFrame = board.CFrame * CFrame.new(13, -10, 0), Color = rgb(80, 55, 35), Material = Enum.Material.Wood, Parent = folder })
		part({ Size = Vector3.new(32, 1.2, 2.5), CFrame = board.CFrame * CFrame.new(0, 7.5, 0), Color = rgb(70, 45, 25), Material = Enum.Material.Wood, Parent = folder })
		WorldService.wantedBoard = board
	end

	-- Enemy camps and boss
	for _, c in isl.camps do
		local at = Util.at(isl.center, c.offset, G)
		-- a small camp: tents and a fire
		for i = 1, 3 do
			local a = i * 2.1
			local wedge = Instance.new("WedgePart")
			wedge.Anchored = true
			wedge.Size = Vector3.new(8, 6, 6)
			wedge.CFrame = CFrame.new(at + Vector3.new(math.cos(a) * 14, 3, math.sin(a) * 14)) * CFrame.Angles(0, a, 0)
			wedge.Color = if World.Islands[key].theme == "Fortress" then rgb(240, 240, 245) else rgb(150, 120, 90)
			wedge.Material = Enum.Material.Fabric
			wedge.Parent = folder
		end
		local fire = part({ Size = Vector3.new(3, 1, 3), CFrame = CFrame.new(at + Vector3.new(0, 0.5, 0)), Color = rgb(60, 40, 30), Material = Enum.Material.Wood, Parent = folder })
		local f = Instance.new("Fire")
		f.Size = 5
		f.Parent = fire
		Reg.NPCService.addCamp(c.npc, at, c.count, 26)
	end
	local bossAt = Util.at(isl.center, isl.boss.offset, G)
	disc(bossAt, 22, G + 0.3, G, rgb(90, 30, 30), Enum.Material.Cobblestone, folder)
	Reg.NPCService.addCamp(isl.boss.npc, bossAt, 1, 4)
end

------------------------------------------------------------------ Sea
local function fillSea()
	local terrain = Workspace.Terrain
	local b = World.SeaBounds
	local step = 512
	local depth = World.SeaDepth
	for x = b.minX, b.maxX - 1, step do
		for z = b.minZ, b.maxZ - 1, step do
			local sx = math.min(step, b.maxX - x)
			local sz = math.min(step, b.maxZ - z)
			local c = Vector3.new(x + sx / 2, World.SeaLevel - depth / 2, z + sz / 2)
			terrain:FillBlock(CFrame.new(c), Vector3.new(sx, depth, sz), Enum.Material.Water)
			terrain:FillBlock(CFrame.new(c - Vector3.new(0, depth / 2 + 4, 0)), Vector3.new(sx, 8, sz), Enum.Material.Sand)
			task.wait()
		end
	end
	terrain.WaterColor = rgb(20, 90, 120)
	terrain.WaterTransparency = 0.35
	terrain.WaterWaveSize = 0.25
	terrain.WaterWaveSpeed = 12
	terrain.WaterReflectance = 0.6
end

------------------------------------------------------------------ Queries
function WorldService.inSafeZone(pos: Vector3): boolean
	return SpawnRules.inSafeZone(pos, safeZones)
end

function WorldService.safeZoneList(): { any }
	return safeZones
end

function WorldService.spawnCFrame(islandKey: string): CFrame?
	return spawnPoints[islandKey] or spawnPoints[World.StartIsland]
end

-- Island key whose area contains `pos`, or nil when at sea.
function WorldService.islandAt(pos: Vector3): string?
	for key, isl in World.Islands do
		local c = Vector3.new(isl.center[1], pos.Y, isl.center[2])
		if (pos - c).Magnitude <= isl.radius + 10 then
			return key
		end
	end
	return nil
end

function WorldService.shipSpawnCFrame(islandKey: string): CFrame?
	local isl = World.Islands[islandKey]
	return isl and (isl :: any)._shipCFrame
end

-- Nearest island dock to `pos` and its distance to the dock's end.
function WorldService.nearestDock(pos: Vector3): (string?, number)
	local best, bestD = nil, math.huge
	for key, isl in World.Islands do
		local e = (isl :: any)._dockEnd
		if e then
			local d = (Vector3.new(pos.X, 0, pos.Z) - Vector3.new(e.X, 0, e.Z)).Magnitude
			if d < bestD then
				best, bestD = key, d
			end
		end
	end
	return best, bestD
end

function WorldService.Init(reg: any)
	Reg = reg
	mapFolder = Instance.new("Folder")
	mapFolder.Name = "Map"
	mapFolder.Parent = Workspace
	local fx = Instance.new("Folder")
	fx.Name = "FX"
	fx.Parent = Workspace
	local ships = Instance.new("Folder")
	ships.Name = "Ships"
	ships.Parent = Workspace

	local baseplate = Workspace:FindFirstChild("Baseplate")
	if baseplate then
		baseplate:Destroy()
	end
	-- Atmosphere and sky
	local atmo = Instance.new("Atmosphere")
	atmo.Density = 0.3
	atmo.Haze = 1.2
	atmo.Color = rgb(200, 220, 235)
	atmo.Decay = rgb(110, 140, 170)
	atmo.Parent = Lighting
	local clouds = Instance.new("Clouds")
	clouds.Cover = 0.55
	clouds.Density = 0.6
	clouds.Parent = Workspace.Terrain
	local bloom = Instance.new("BloomEffect")
	bloom.Intensity = 0.4
	bloom.Threshold = 1.6
	bloom.Parent = Lighting
	local cc = Instance.new("ColorCorrectionEffect")
	cc.Saturation = 0.15
	cc.Contrast = 0.05
	cc.Parent = Lighting
end

function WorldService.Start()
	for _, key in World.IslandOrder do
		buildIsland(key)
	end
	-- arena marker buoys
	local ac = Vector3.new(World.BattleArena.center[1], 0, World.BattleArena.center[2])
	for i = 0, 15 do
		local a = i / 16 * math.pi * 2
		local b = part({ Shape = Enum.PartType.Ball, Size = Vector3.new(5, 5, 5), CFrame = CFrame.new(ac + Vector3.new(math.cos(a) * World.BattleArena.radius, 0.5, math.sin(a) * World.BattleArena.radius)), Color = rgb(220, 40, 40), Material = Enum.Material.Neon })
		b.CanCollide = false
	end
	task.spawn(fillSea)

	-- Visiting a harbor makes it your respawn point.
	task.spawn(function()
		while true do
			task.wait(2)
			for _, p in Players:GetPlayers() do
				local r = p.Character and Util.root(p.Character)
				local d = Reg.ProfileService.get(p)
				if r and d then
					for _, z in safeZones do
						if (Vector3.new(r.Position.X, 0, r.Position.Z) - Vector3.new(z.center.X, 0, z.center.Z)).Magnitude <= z.radius and d.homeIsland ~= z.island then
							d.homeIsland = z.island
							d.visited[z.island] = true
							Reg.ProfileService.changed(p)
							Reg.Remote.notify(p, ("Harbor set: you will respawn at %s"):format(World.Islands[z.island].name), "info")
						end
					end
				end
			end
		end
	end)

	-- Day / night cycle
	task.spawn(function()
		while true do
			task.wait(1)
			Lighting.ClockTime = (Lighting.ClockTime + 24 / World.DayLength) % 24
		end
	end)
end

return WorldService
