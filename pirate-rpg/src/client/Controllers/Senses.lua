--!nonstrict
-- Sixth Sight: while it's on, enemies within your sense radius glow through walls.
-- Also: NPC health bars, harbor (safe zone) detection, and opening menus from NPC prompts.

local Players = game:GetService("Players")
local ProximityPromptService = game:GetService("ProximityPromptService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Workspace = game:GetService("Workspace")

local Shared = ReplicatedStorage:WaitForChild("Shared")
local World = require(Shared.Config.World)
local Util = require(Shared.Util)

local Senses = {}

local C: any
local player = Players.LocalPlayer
local marks: { [Model]: Highlight } = {}

local function enemies(): { Model }
	local list = {}
	local npcs = Workspace:FindFirstChild("NPCs")
	if npcs then
		for _, m in npcs:GetChildren() do
			if m:IsA("Model") then
				table.insert(list, m)
			end
		end
	end
	local myCrew = player:GetAttribute("CrewId")
	for _, p in Players:GetPlayers() do
		if p ~= player and p.Character and not (myCrew and myCrew ~= "" and p:GetAttribute("CrewId") == myCrew) then
			table.insert(list, p.Character)
		end
	end
	return list
end

local function updateSight()
	local c = player.Character
	local r = c and c:FindFirstChild("HumanoidRootPart") :: BasePart?
	local on = c and c:GetAttribute("SixthSight") == true and r ~= nil
	local radius = player:GetAttribute("SenseRadius") or 70
	local keep: { [Model]: boolean } = {}
	if on and r then
		for _, m in enemies() do
			local mr = m:FindFirstChild("HumanoidRootPart") :: BasePart?
			local hum = m:FindFirstChildOfClass("Humanoid")
			if mr and hum and hum.Health > 0 and (mr.Position - r.Position).Magnitude <= radius then
				keep[m] = true
				if not marks[m] then
					local h = Instance.new("Highlight")
					h.FillColor = Color3.fromRGB(255, 80, 160)
					h.FillTransparency = 0.6
					h.OutlineColor = Color3.fromRGB(255, 160, 220)
					h.DepthMode = Enum.HighlightDepthMode.AlwaysOnTop
					h.Parent = m
					marks[m] = h
				end
			end
		end
	end
	for m, h in marks do
		if not keep[m] then
			h:Destroy()
			marks[m] = nil
		end
	end
end

------------------------------------------------------------------ NPC health bars
local function npcBar(m: Model)
	local head = m:WaitForChild("Head", 5)
	local hum = m:FindFirstChildOfClass("Humanoid")
	if not head or not hum or head:FindFirstChild("NPCBar") then
		return
	end
	local boss = m:GetAttribute("Boss") == true
	local bb = Instance.new("BillboardGui")
	bb.Name = "NPCBar"
	bb.Size = UDim2.fromOffset(if boss then 220 else 150, 40)
	bb.StudsOffset = Vector3.new(0, 2.6, 0)
	bb.MaxDistance = if boss then 200 else 90
	C.UI.label({
		Size = UDim2.new(1, 0, 0, 18),
		TextXAlignment = Enum.TextXAlignment.Center,
		Font = C.UI.Bold,
		TextStrokeTransparency = 0.3,
		TextColor3 = if boss then Color3.fromRGB(255, 120, 90) elseif m:GetAttribute("Faction") == "Navy" then Color3.fromRGB(170, 200, 255) else Color3.fromRGB(255, 220, 170),
		Text = ("%s  Lv.%d"):format(tostring(m:GetAttribute("DisplayName") or m.Name), tonumber(m:GetAttribute("Level")) or 1),
		Parent = bb,
	})
	local _, set = C.UI.bar({ Size = UDim2.new(1, 0, 0, 10), Position = UDim2.fromOffset(0, 22), Parent = bb }, if boss then Color3.fromRGB(220, 60, 60) else Color3.fromRGB(200, 80, 80))
	local function update()
		set(hum.Health / math.max(1, hum.MaxHealth), nil)
	end
	hum.HealthChanged:Connect(update)
	update()
	bb.Parent = head
end

------------------------------------------------------------------ Harbors
local zones = {}
for key, isl in World.Islands do
	if isl.safeZone then
		table.insert(zones, { key = key, name = isl.name, center = Util.at(isl.center, isl.safeZone.offset, 0), radius = isl.safeZone.radius })
	end
end

function Senses.harbor(): string?
	local c = player.Character
	local r = c and c:FindFirstChild("HumanoidRootPart") :: BasePart?
	if not r then
		return nil
	end
	for _, z in zones do
		if (Vector3.new(r.Position.X, 0, r.Position.Z) - z.center).Magnitude <= z.radius then
			return z.name
		end
	end
	return nil
end

-- Which island's area you're in (for quest lists).
function Senses.island(): string?
	local c = player.Character
	local r = c and c:FindFirstChild("HumanoidRootPart") :: BasePart?
	if not r then
		return nil
	end
	for key, isl in World.Islands do
		if (Vector3.new(r.Position.X, 0, r.Position.Z) - Vector3.new(isl.center[1], 0, isl.center[2])).Magnitude <= isl.radius + 10 then
			return key
		end
	end
	return nil
end

function Senses.Init(c)
	C = c
end

function Senses.Start()
	task.spawn(function()
		while true do
			task.wait(0.25)
			updateSight()
		end
	end)

	task.spawn(function()
		local npcs = Workspace:WaitForChild("NPCs", 30)
		if not npcs then
			return
		end
		npcs.ChildAdded:Connect(function(m)
			if m:IsA("Model") then
				task.spawn(npcBar, m)
			end
		end)
		for _, m in npcs:GetChildren() do
			if m:IsA("Model") then
				task.spawn(npcBar, m)
			end
		end
	end)

	-- Station NPC prompts open the matching menu tab.
	ProximityPromptService.PromptTriggered:Connect(function(prompt)
		local menu = prompt:GetAttribute("Menu")
		if type(menu) == "string" and menu ~= "" then
			C.Menu.open(menu, { island = Senses.island() })
		end
	end)
end

return Senses
