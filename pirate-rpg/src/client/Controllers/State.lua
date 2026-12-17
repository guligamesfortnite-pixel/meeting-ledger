--!nonstrict
-- The client's copy of its own profile (sent by the server), plus helpers to call the server.

local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Players = game:GetService("Players")

local Shared = ReplicatedStorage:WaitForChild("Shared")
local Net = require(Shared.Net)

local State = {}

State.profile = nil :: { [string]: any }?
local changed = Instance.new("BindableEvent")
State.Changed = changed.Event
local busy: { [string]: boolean } = {}

function State.Init(_c) end

function State.Start()
	Net.event("State").OnClientEvent:Connect(function(view)
		State.profile = view
		changed:Fire(view)
	end)
	task.spawn(function()
		while not State.profile do
			local ok, res = pcall(function()
				return Net.func("Request"):InvokeServer("GetProfile", {})
			end)
			if ok and type(res) == "table" and res.ok then
				State.profile = res.profile
				changed:Fire(res.profile)
				break
			end
			task.wait(1)
		end
	end)
end

-- Calls a server request. Returns the result table ({ ok = false, msg = ... } on failure).
function State.request(name: string, payload: { [string]: any }?): { [string]: any }
	local ok, res = pcall(function()
		return Net.func("Request"):InvokeServer(name, payload or {})
	end)
	if not ok or type(res) ~= "table" then
		return { ok = false, msg = "No answer from the server" }
	end
	return res
end

-- Same, but ignores repeated clicks while a request with this name is running.
function State.requestOnce(name: string, payload: { [string]: any }?): { [string]: any }
	if busy[name] then
		return { ok = false, msg = "" }
	end
	busy[name] = true
	local res = State.request(name, payload)
	busy[name] = nil
	return res
end

function State.action(name: string, payload: { [string]: any }?)
	Net.event("Action"):FireServer(name, payload or {})
end

function State.get(): { [string]: any }?
	return State.profile
end

function State.player(): Player
	return Players.LocalPlayer
end

return State
