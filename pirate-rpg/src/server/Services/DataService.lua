--!nonstrict
-- Loads and saves player profiles with DataStoreService.
--  * Session locking (Logic/SessionLock): two servers never write the same profile.
--  * Retries with exponential backoff and request-budget checks on every call.
--  * Autosave, save on leave (and release the lock), save everything on shutdown (BindToClose).
--  * If DataStores are unavailable (e.g. Studio without API access) the game runs on
--    temporary in-memory profiles and tells the player progress will not be saved.

local DataStoreService = game:GetService("DataStoreService")
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")
local HttpService = game:GetService("HttpService")

local Shared = ReplicatedStorage:WaitForChild("Shared")
local DataSchema = require(Shared.Logic.DataSchema)
local SessionLock = require(Shared.Logic.SessionLock)
local Balance = require(Shared.Config.Balance)
local BountyCfg = require(Shared.Config.Bounty)
local Willpower = require(Shared.Config.Willpower)
local Styles = require(Shared.Config.Styles)

local DataService = {}

local STORE_NAME = "TidesPlayerData_v1"
local AUTOSAVE_INTERVAL = 150
local LOCK_STALE_AFTER = 1800 -- a lock not refreshed for this long is from a dead server
local LOCK_WAIT_ATTEMPTS = 6 -- tries while another server holds the lock (about 30s) before taking it over
local MAX_RETRIES = 5

local Reg: any
local store: DataStore? = nil
local storeAvailable = false
local jobId = game.JobId ~= "" and game.JobId or ("studio-" .. HttpService:GenerateGUID(false))

export type Session = {
	player: Player,
	data: { [string]: any },
	key: string,
	loadedAt: number,
	dirty: boolean,
	saving: boolean,
	released: boolean,
	lostLock: boolean,
	memoryOnly: boolean,
	pendingReceipts: { [string]: boolean },
}

local sessions: { [Player]: Session } = {}
local loadedEvent = Instance.new("BindableEvent")
local releasingEvent = Instance.new("BindableEvent")
DataService.ProfileLoaded = loadedEvent.Event -- (player, data)
DataService.ProfileReleasing = releasingEvent.Event -- (player, data) fires before the final save

local defaults = {
	startingMoney = Balance.StartingMoney,
	startingBounty = BountyCfg.Starting,
	freeRolls = Willpower.Roll.FreeRolls,
	styles = Styles.Order,
}
DataService.Defaults = defaults

local function keyFor(userId: number): string
	return "u_" .. tostring(userId)
end

local function waitForBudget(requestType: Enum.DataStoreRequestType)
	local waited = 0
	while DataStoreService:GetRequestBudgetForRequestType(requestType) < 1 and waited < 30 do
		task.wait(1)
		waited += 1
	end
end

-- Calls fn with retries and exponential backoff. Returns ok, result.
local function withRetries(label: string, requestType: Enum.DataStoreRequestType, fn: () -> any): (boolean, any)
	local delay = 1
	local lastErr: any = nil
	for attempt = 1, MAX_RETRIES do
		waitForBudget(requestType)
		local ok, result = pcall(fn)
		if ok then
			return true, result
		end
		lastErr = result
		warn(("[DataService] %s failed (attempt %d/%d): %s"):format(label, attempt, MAX_RETRIES, tostring(result)))
		if attempt < MAX_RETRIES then
			task.wait(delay)
			delay = math.min(delay * 2, 16)
		end
	end
	return false, lastErr
end

-- One UpdateAsync that takes the lock if allowed. Returns status ("ok" | "locked"), data.
local function tryAcquire(key: string): (boolean, string, any)
	local status = "ok"
	local loaded: any = nil
	local ok, err = withRetries("load " .. key, Enum.DataStoreRequestType.UpdateAsync, function()
		return (store :: DataStore):UpdateAsync(key, function(old: any)
			local now = os.time()
			if type(old) == "table" then
				local state = SessionLock.evaluate(old.lock, now, jobId, LOCK_STALE_AFTER)
				if not SessionLock.canTake(state) then
					status = "locked"
					loaded = nil
					return nil -- abort: do not write
				end
				status = "ok"
				old.lock = SessionLock.make(jobId, now)
				loaded = old
				return old
			end
			status = "ok"
			local fresh = DataSchema.default(defaults)
			fresh.lock = SessionLock.make(jobId, now)
			loaded = fresh
			return fresh
		end)
	end)
	if not ok then
		return false, tostring(err), nil
	end
	return true, status, loaded
end

-- Forcefully takes the lock from another server (after waiting for it to let go).
local function steal(key: string): (boolean, any)
	local loaded: any = nil
	local ok = withRetries("steal " .. key, Enum.DataStoreRequestType.UpdateAsync, function()
		return (store :: DataStore):UpdateAsync(key, function(old: any)
			local data = type(old) == "table" and old or DataSchema.default(defaults)
			data.lock = SessionLock.make(jobId, os.time())
			loaded = data
			return data
		end)
	end)
	return ok, loaded
end

local function load(player: Player): (any, boolean)
	if not storeAvailable then
		return DataSchema.default(defaults), true
	end
	local key = keyFor(player.UserId)
	for attempt = 1, LOCK_WAIT_ATTEMPTS do
		local ok, status, data = tryAcquire(key)
		if not ok then
			return nil, false
		end
		if status == "ok" then
			return data, false
		end
		if not player.Parent then
			return nil, false
		end
		if attempt == 1 then
			Reg.Remote.notify(player, "Waiting for your save from another server...", "info")
		end
		task.wait(5)
	end
	-- The other server never released it (it probably crashed). Take over.
	local ok, data = steal(key)
	if ok then
		return data, false
	end
	return nil, false
end

function DataService.get(player: Player): { [string]: any }?
	local s = sessions[player]
	return s and s.data or nil
end

function DataService.session(player: Player): Session?
	return sessions[player]
end

function DataService.isMemoryOnly(): boolean
	return not storeAvailable
end

-- Writes the session to the store. `release` gives up the lock (player leaving).
-- Returns true when the data is safely stored.
function DataService.save(player: Player, release: boolean?): boolean
	local s = sessions[player]
	if not s or s.lostLock then
		return false
	end
	if s.memoryOnly then
		return true
	end
	while s.saving do
		task.wait(0.1)
	end
	s.saving = true
	local snapshot = s.data
	local wasStolen = false
	local ok = withRetries("save " .. s.key, Enum.DataStoreRequestType.UpdateAsync, function()
		return (store :: DataStore):UpdateAsync(s.key, function(old: any)
			if type(old) == "table" then
				local state = SessionLock.evaluate(old.lock, os.time(), jobId, LOCK_STALE_AFTER)
				if state == "locked" then
					wasStolen = true
					return nil -- another server took this profile; never overwrite it
				end
			end
			local out = table.clone(snapshot)
			out.lock = if release then nil else SessionLock.make(jobId, os.time())
			out.savedAt = os.time()
			return out
		end)
	end)
	s.saving = false
	if wasStolen then
		s.lostLock = true
		warn("[DataService] profile for " .. player.Name .. " was taken by another server")
		if player.Parent then
			player:Kick("Your data was loaded in another server. Please rejoin.")
		end
		return false
	end
	if ok then
		s.dirty = false
		if Reg.BountyService then
			task.spawn(Reg.BountyService.recordLeaderboard, player, snapshot)
		end
	end
	return ok
end

local function onPlayerAdded(player: Player)
	local data, memoryOnly = load(player)
	if not player.Parent then
		-- Left while loading: release the lock we may have taken.
		if data and not memoryOnly and storeAvailable then
			pcall(function()
				(store :: DataStore):UpdateAsync(keyFor(player.UserId), function(old: any)
					if type(old) == "table" and type(old.lock) == "table" and old.lock.jobId == jobId then
						old.lock = nil
						return old
					end
					return nil
				end)
			end)
		end
		return
	end
	if not data then
		player:Kick("We couldn't load your save right now. Please rejoin in a minute - your progress is safe.")
		return
	end
	data.lock = nil
	data = DataSchema.reconcile(data, defaults, Balance)
	local now = os.time()
	if data.firstJoin == 0 then
		data.firstJoin = now
	end
	data.lastJoin = now
	sessions[player] = {
		player = player,
		data = data,
		key = keyFor(player.UserId),
		loadedAt = os.clock(),
		dirty = false,
		saving = false,
		released = false,
		lostLock = false,
		memoryOnly = memoryOnly,
		pendingReceipts = {},
	}
	player:SetAttribute("Loaded", true)
	loadedEvent:Fire(player, data)
	if memoryOnly then
		task.delay(3, function()
			Reg.Remote.notify(player, "Saving is off (DataStores unavailable). Progress in this session will not be kept.", "warn")
		end)
	end
end

local function release(player: Player)
	local s = sessions[player]
	if not s or s.released then
		return
	end
	s.released = true
	s.data.playSeconds += math.floor(os.clock() - s.loadedAt)
	pcall(function()
		releasingEvent:Fire(player, s.data)
	end)
	DataService.save(player, true)
	sessions[player] = nil
end

function DataService.Init(reg: any)
	Reg = reg
	local ok, result = pcall(function()
		return DataStoreService:GetDataStore(STORE_NAME)
	end)
	if ok and result then
		store = result
		-- A quick read confirms API access works (fails in Studio when API access is off).
		local readOk = pcall(function()
			return (store :: DataStore):GetAsync("__probe")
		end)
		storeAvailable = readOk
	end
	if not storeAvailable then
		warn("[DataService] DataStores unavailable - running with in-memory profiles. In Studio enable Game Settings > Security > Enable Studio Access to API Services.")
	end
end

function DataService.Start()
	Players.PlayerAdded:Connect(onPlayerAdded)
	for _, p in Players:GetPlayers() do
		task.spawn(onPlayerAdded, p)
	end
	Players.PlayerRemoving:Connect(release)

	game:BindToClose(function()
		if not storeAvailable then
			return
		end
		local remaining = 0
		for player in sessions do
			remaining += 1
			task.spawn(function()
				release(player)
				remaining -= 1
			end)
		end
		local start = os.clock()
		while remaining > 0 and os.clock() - start < 25 do
			task.wait(0.2)
		end
	end)

	-- Autosave loop, spread out so requests don't all fire at once.
	task.spawn(function()
		while true do
			task.wait(AUTOSAVE_INTERVAL)
			for player, s in sessions do
				if not s.released and player.Parent then
					s.data.playSeconds += math.floor(os.clock() - s.loadedAt)
					s.loadedAt = os.clock()
					task.spawn(DataService.save, player, false)
					task.wait(0.5)
				end
			end
		end
	end)

	if RunService:IsStudio() and not storeAvailable then
		print("[DataService] Studio test mode: profiles are temporary.")
	end
end

return DataService
