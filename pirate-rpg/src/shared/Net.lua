--!strict
-- Remote objects shared by server and client. The server creates them; clients wait for them.
--   Action  (client -> server, RemoteEvent)     fast combat/movement inputs
--   Request (client -> server, RemoteFunction)  menu operations that return a result
--   State   (server -> client)  the player's own profile snapshot
--   FX      (server -> clients) effects to draw: moves, hits, blocks...
--   Notify  (server -> client)  toast messages
--   Knock   (server -> client)  velocity to apply to your own character (knockback, launches)

local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")

local Net = {}

local EVENTS = { "Action", "State", "FX", "Notify", "Knock" }
local FUNCTIONS = { "Request" }

local folder: Folder

if RunService:IsServer() then
	local existing = ReplicatedStorage:FindFirstChild("Remotes")
	if existing then
		folder = existing :: Folder
	else
		folder = Instance.new("Folder")
		folder.Name = "Remotes"
		for _, n in EVENTS do
			local e = Instance.new("RemoteEvent")
			e.Name = n
			e.Parent = folder
		end
		for _, n in FUNCTIONS do
			local f = Instance.new("RemoteFunction")
			f.Name = n
			f.Parent = folder
		end
		folder.Parent = ReplicatedStorage
	end
else
	folder = ReplicatedStorage:WaitForChild("Remotes") :: Folder
end

function Net.event(name: string): RemoteEvent
	return folder:WaitForChild(name) :: RemoteEvent
end

function Net.func(name: string): RemoteFunction
	return folder:WaitForChild(name) :: RemoteFunction
end

return Net
