--!nonstrict
-- Every client -> server message comes through here: argument sanitizing, rate limits, dispatch.

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Shared = ReplicatedStorage:WaitForChild("Shared")
local Net = require(Shared.Net)
local RateLimiter = require(Shared.Logic.RateLimiter)

local Remote = {}

local actionHandlers: { [string]: (Player, { [string]: any }) -> () } = {}
local requestHandlers: { [string]: (Player, { [string]: any }) -> any } = {}

local clock = function()
	return os.clock()
end
local actionLimiter = RateLimiter.new(25, 40, clock)
local requestLimiter = RateLimiter.new(6, 14, clock)

local MAX_STRING = 120
local MAX_KEYS = 16

-- Accepts only plain data: finite numbers, short strings, booleans, finite Vector3s,
-- and small tables of those (max depth 2). Everything else is rejected.
local function sanitize(v: any, depth: number): (boolean, any)
	local t = typeof(v)
	if t == "number" then
		if v ~= v or v == math.huge or v == -math.huge then
			return false, nil
		end
		return true, v
	elseif t == "string" then
		if #v > MAX_STRING or not utf8.len(v) then
			return false, nil
		end
		return true, v
	elseif t == "boolean" or t == "nil" then
		return true, v
	elseif t == "Vector3" then
		if v.X ~= v.X or v.Y ~= v.Y or v.Z ~= v.Z or v.Magnitude > 1e6 then
			return false, nil
		end
		return true, v
	elseif t == "Instance" then
		-- Instances are allowed only as references the server re-validates (e.g. a target player).
		return true, v
	elseif t == "table" then
		if depth >= 2 then
			return false, nil
		end
		local out = {}
		local n = 0
		for k, val in v do
			n += 1
			if n > MAX_KEYS then
				return false, nil
			end
			if type(k) ~= "string" and type(k) ~= "number" then
				return false, nil
			end
			if type(k) == "string" and #k > 40 then
				return false, nil
			end
			local ok, clean = sanitize(val, depth + 1)
			if not ok then
				return false, nil
			end
			out[k] = clean
		end
		return true, out
	end
	return false, nil
end
Remote.sanitize = sanitize

function Remote.onAction(name: string, fn: (Player, { [string]: any }) -> ())
	assert(actionHandlers[name] == nil, "duplicate action " .. name)
	actionHandlers[name] = fn
end

function Remote.onRequest(name: string, fn: (Player, { [string]: any }) -> any)
	assert(requestHandlers[name] == nil, "duplicate request " .. name)
	requestHandlers[name] = fn
end

local function fail(msg: string)
	return { ok = false, msg = msg }
end
Remote.fail = fail

function Remote.Init(_reg: any)
	local action = Net.event("Action")
	local request = Net.func("Request")

	action.OnServerEvent:Connect(function(player: Player, name: any, payload: any)
		if type(name) ~= "string" or not actionLimiter:allow(player) then
			return
		end
		local handler = actionHandlers[name]
		if not handler then
			return
		end
		local ok, clean = sanitize(payload, 0)
		if not ok then
			return
		end
		if type(clean) ~= "table" then
			clean = {}
		end
		local success, err = pcall(handler, player, clean)
		if not success then
			warn(("[Remote] action %s from %s failed: %s"):format(name, player.Name, tostring(err)))
		end
	end)

	request.OnServerInvoke = function(player: Player, name: any, payload: any)
		if type(name) ~= "string" then
			return fail("Bad request")
		end
		if not requestLimiter:allow(player) then
			return fail("Slow down a little")
		end
		local handler = requestHandlers[name]
		if not handler then
			return fail("Unknown request")
		end
		local ok, clean = sanitize(payload, 0)
		if not ok then
			return fail("Bad request")
		end
		if type(clean) ~= "table" then
			clean = {}
		end
		local success, result = pcall(handler, player, clean)
		if not success then
			warn(("[Remote] request %s from %s failed: %s"):format(name, player.Name, tostring(result)))
			return fail("Something went wrong")
		end
		return result
	end

	Players.PlayerRemoving:Connect(function(p)
		actionLimiter:remove(p)
		requestLimiter:remove(p)
	end)
end

-- Server -> client helpers
function Remote.notify(player: Player, text: string, kind: string?)
	Net.event("Notify"):FireClient(player, text, kind or "info")
end

function Remote.notifyAll(text: string, kind: string?)
	Net.event("Notify"):FireAllClients(text, kind or "info")
end

function Remote.fx(kind: string, data: { [string]: any })
	Net.event("FX"):FireAllClients(kind, data)
end

-- Send FX to everyone except one player (who already predicted it locally).
function Remote.fxExcept(except: Player?, kind: string, data: { [string]: any })
	local ev = Net.event("FX")
	for _, p in Players:GetPlayers() do
		if p ~= except then
			ev:FireClient(p, kind, data)
		end
	end
end

function Remote.fxTo(player: Player, kind: string, data: { [string]: any })
	Net.event("FX"):FireClient(player, kind, data)
end

function Remote.knock(player: Player, velocity: Vector3, duration: number, mode: string?)
	Net.event("Knock"):FireClient(player, velocity, duration, mode or "knock")
end

return Remote
