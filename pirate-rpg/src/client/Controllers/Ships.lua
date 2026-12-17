--!nonstrict
-- Sailing controls: while sitting at a ship's Helm, your movement input (WASD, thumbstick or the
-- touch joystick) steers the ship. Fire cannons with B (gamepad: D-pad down, touch: Fire button):
-- the broadside facing your camera fires. Also draws health bars over ships.

local Players = game:GetService("Players")
local UserInputService = game:GetService("UserInputService")
local Workspace = game:GetService("Workspace")

local Ships = {}

local C: any
local player = Players.LocalPlayer
local controls: any = nil
local lastSent = { throttle = 0, steer = 0, at = 0 }

local function seat(): Seat?
	local c = player.Character
	local hum = c and c:FindFirstChildOfClass("Humanoid")
	local s = hum and hum.SeatPart
	if s and s:IsA("Seat") and s.Name == "Helm" then
		return s
	end
	return nil
end

function Ships.aboardHelm(): boolean
	return seat() ~= nil
end

-- The ship model you are standing on, if any.
function Ships.aboard(): Model?
	local c = player.Character
	local r = c and c:FindFirstChild("HumanoidRootPart") :: BasePart?
	local folder = Workspace:FindFirstChild("Ships")
	if not r or not folder then
		return nil
	end
	for _, m in folder:GetChildren() do
		local hull = m:IsA("Model") and m.PrimaryPart
		if hull then
			local lp = hull.CFrame:PointToObjectSpace(r.Position)
			local size = hull.Size
			if math.abs(lp.X) < size.X / 2 + 3 and math.abs(lp.Z) < size.Z * 0.75 + 4 and lp.Y > -4 and lp.Y < 30 then
				return m
			end
		end
	end
	return nil
end

function Ships.fire()
	if not Ships.aboard() then
		return
	end
	C.State.action("ShipFire", { aim = Workspace.CurrentCamera.CFrame.LookVector })
end

local function moveVector(): Vector3
	if not controls then
		local ok, mod = pcall(function()
			return (require :: any)(player:WaitForChild("PlayerScripts"):WaitForChild("PlayerModule")):GetControls()
		end)
		if ok then
			controls = mod
		end
	end
	if controls then
		local ok, v = pcall(function()
			return controls:GetMoveVector()
		end)
		if ok and typeof(v) == "Vector3" then
			return v
		end
	end
	return Vector3.zero
end

local function hpBar(ship: Model)
	local hull = ship.PrimaryPart
	if not hull or hull:FindFirstChild("ShipBar") then
		return
	end
	local bb = Instance.new("BillboardGui")
	bb.Name = "ShipBar"
	bb.Size = UDim2.fromOffset(200, 44)
	bb.StudsOffset = Vector3.new(0, 26, 0)
	bb.MaxDistance = 400
	bb.AlwaysOnTop = true
	local name = C.UI.label({ Size = UDim2.new(1, 0, 0, 20), TextXAlignment = Enum.TextXAlignment.Center, Font = C.UI.Bold, TextStrokeTransparency = 0.3, Text = ship:GetAttribute("OwnerName") or ship.Name, Parent = bb })
	local _, set = C.UI.bar({ Size = UDim2.new(1, 0, 0, 14), Position = UDim2.fromOffset(0, 24), Parent = bb }, Color3.fromRGB(230, 120, 70))
	local function update()
		local hp, max = ship:GetAttribute("HP") or 0, ship:GetAttribute("MaxHP") or 1
		set(hp / math.max(1, max), ("%d / %d"):format(math.floor(hp), math.floor(max)))
		name.TextColor3 = if ship:GetAttribute("NPCShip") then Color3.fromRGB(255, 120, 120) else Color3.fromRGB(240, 236, 225)
	end
	ship:GetAttributeChangedSignal("HP"):Connect(update)
	update()
	bb.Parent = hull
end

function Ships.Init(c)
	C = c
end

function Ships.Start()
	UserInputService.InputBegan:Connect(function(input, processed)
		if processed or UserInputService:GetFocusedTextBox() then
			return
		end
		if input.KeyCode == Enum.KeyCode.B then
			Ships.fire()
		end
	end)

	-- steering: send throttle/steer when they change (max 10 per second)
	task.spawn(function()
		while true do
			task.wait(0.1)
			local s = seat()
			if s then
				local v = moveVector()
				local throttle = math.clamp(-v.Z, -1, 1)
				local steer = math.clamp(v.X, -1, 1)
				throttle = math.floor(throttle * 10 + 0.5) / 10
				steer = math.floor(steer * 10 + 0.5) / 10
				if throttle ~= lastSent.throttle or steer ~= lastSent.steer or os.clock() - lastSent.at > 1 then
					lastSent = { throttle = throttle, steer = steer, at = os.clock() }
					C.State.action("ShipInput", { throttle = throttle, steer = steer })
				end
			end
		end
	end)

	local folder = Workspace:WaitForChild("Ships", 30)
	if folder then
		folder.ChildAdded:Connect(function(m)
			task.wait(0.5)
			if m:IsA("Model") then
				hpBar(m)
			end
		end)
		for _, m in folder:GetChildren() do
			if m:IsA("Model") then
				hpBar(m)
			end
		end
	end
end

return Ships
