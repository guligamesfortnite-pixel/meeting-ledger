--!nonstrict
-- Cursed-fruit users can't swim. Their client turns off swimming so they sink, and the server
-- (authoritative) drains their health while they are below the surface in open water.

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Workspace = game:GetService("Workspace")

local Shared = ReplicatedStorage:WaitForChild("Shared")
local Balance = require(Shared.Config.Balance)
local Util = require(Shared.Util)

local WaterService = {}

local Reg: any
local W = Balance.Water
local TICK = 0.5

local params = RaycastParams.new()
params.FilterType = Enum.RaycastFilterType.Exclude
params.IgnoreWater = false

local function submerged(char: Model, root: BasePart): boolean
	local pos = root.Position
	if pos.Y > W.SeaLevel - W.SinkDepth then
		return false
	end
	-- standing on something solid (a ship, a dock, the sea floor near an island)?
	params.FilterDescendantsInstances = { char }
	local hit = Workspace:Raycast(pos, Vector3.new(0, -4, 0), params)
	if hit and hit.Material ~= Enum.Material.Water and hit.Instance ~= Workspace.Terrain then
		return false
	end
	-- water above the head?
	local probe = Workspace.Terrain:ReadVoxels(Region3.new(pos + Vector3.new(-2, 0, -2), pos + Vector3.new(2, 4, 2)):ExpandToGrid(4), 4)
	local mat = probe[1] and probe[1][1] and probe[1][1][1]
	return mat == Enum.Material.Water
end

function WaterService.Init(reg: any)
	Reg = reg
end

function WaterService.Start()
	task.spawn(function()
		while true do
			task.wait(TICK)
			for _, p in Players:GetPlayers() do
				local d = Reg.ProfileService.get(p)
				local char = p.Character
				local hum = Util.humanoid(char)
				local root = Util.root(char)
				if d and char and hum and root and hum.Health > 0 then
					local drowning = d.fruit ~= "" and hum.SeatPart == nil and submerged(char, root)
					if drowning then
						hum:TakeDamage(hum.MaxHealth * W.DrownPercentPerSecond * TICK)
					end
					if (char:GetAttribute("Drowning") == true) ~= drowning then
						char:SetAttribute("Drowning", drowning or nil)
					end
				end
			end
		end
	end)
end

return WaterService
