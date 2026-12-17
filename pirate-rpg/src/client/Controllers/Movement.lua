--!nonstrict
-- Moves your own character when the server says so (knockback, launches, skill dashes), the
-- dodge dash, and fruit-user physics: no swimming (you sink), slow falling for Haze users.

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")

local Shared = ReplicatedStorage:WaitForChild("Shared")
local Net = require(Shared.Net)
local Balance = require(Shared.Config.Balance)

local Movement = {}

local player = Players.LocalPlayer
local active: LinearVelocity? = nil

-- Applies a velocity to your character for `duration` seconds.
function Movement.push(vel: Vector3, duration: number)
	local c = player.Character
	local r = c and c:FindFirstChild("HumanoidRootPart") :: BasePart?
	local hum = c and c:FindFirstChildOfClass("Humanoid")
	if not r or not hum or hum.Health <= 0 then
		return
	end
	if active then
		active:Destroy()
	end
	local att = r:FindFirstChild("PushAttachment") :: Attachment?
	if not att then
		att = Instance.new("Attachment")
		att.Name = "PushAttachment"
		att.Parent = r
	end
	if vel.Y > 5 then
		hum:ChangeState(Enum.HumanoidStateType.Freefall)
	end
	local lv = Instance.new("LinearVelocity")
	lv.Attachment0 = att
	lv.MaxForce = 1e6
	lv.RelativeTo = Enum.ActuatorRelativeTo.World
	lv.VectorVelocity = vel
	lv.Parent = r
	active = lv
	task.delay(math.clamp(duration, 0, 2), function()
		if lv.Parent then
			lv:Destroy()
		end
		if active == lv then
			active = nil
		end
	end)
end

local function setupCharacter(c: Model)
	local hum = c:WaitForChild("Humanoid", 10) :: Humanoid?
	if not hum then
		return
	end
	local function applySwim()
		local fruit = player:GetAttribute("Fruit")
		hum:SetStateEnabled(Enum.HumanoidStateType.Swimming, not (type(fruit) == "string" and fruit ~= ""))
	end
	applySwim()
	player:GetAttributeChangedSignal("Fruit"):Connect(applySwim)
end

function Movement.Init(_c) end

function Movement.Start()
	Net.event("Knock").OnClientEvent:Connect(function(vel: Vector3, duration: number, _mode: string)
		if typeof(vel) ~= "Vector3" or type(duration) ~= "number" then
			return
		end
		Movement.push(vel, duration)
	end)
	if player.Character then
		task.spawn(setupCharacter, player.Character)
	end
	player.CharacterAdded:Connect(setupCharacter)

	RunService.Heartbeat:Connect(function()
		local c = player.Character
		local r = c and c:FindFirstChild("HumanoidRootPart") :: BasePart?
		local hum = c and c:FindFirstChildOfClass("Humanoid")
		if not r or not hum or hum.Health <= 0 or hum.SeatPart then
			return
		end
		local passive = player:GetAttribute("Passive")
		local fruit = player:GetAttribute("Fruit")
		local v = r.AssemblyLinearVelocity
		-- fruit users sink in the sea
		if type(fruit) == "string" and fruit ~= "" and r.Position.Y < Balance.Water.SeaLevel - 1 then
			local state = hum:GetState()
			if state ~= Enum.HumanoidStateType.Running and state ~= Enum.HumanoidStateType.RunningNoPhysics then
				r.AssemblyLinearVelocity = Vector3.new(v.X * 0.9, math.min(v.Y, -10), v.Z * 0.9)
			end
		elseif passive == "Drifting" and v.Y < -22 and not active then
			r.AssemblyLinearVelocity = Vector3.new(v.X, -22, v.Z)
		end
	end)
end

return Movement
