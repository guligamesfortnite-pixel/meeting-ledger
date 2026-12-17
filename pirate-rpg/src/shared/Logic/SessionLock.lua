--!strict
-- Session locking for saved profiles, so two servers never write the same player at once. Pure.

local SessionLock = {}

export type Lock = { jobId: string, time: number }?

-- "free"   nobody holds it
-- "ours"   this server holds it
-- "stale"  another server held it but stopped refreshing (crash) - safe to take
-- "locked" another server is actively using it
function SessionLock.evaluate(lock: any, now: number, jobId: string, staleAfter: number): string
	if type(lock) ~= "table" or type(lock.jobId) ~= "string" or type(lock.time) ~= "number" then
		return "free"
	end
	if lock.jobId == jobId then
		return "ours"
	end
	if now - lock.time > staleAfter then
		return "stale"
	end
	return "locked"
end

function SessionLock.canTake(state: string): boolean
	return state == "free" or state == "ours" or state == "stale"
end

function SessionLock.make(jobId: string, now: number): { jobId: string, time: number }
	return { jobId = jobId, time = now }
end

return SessionLock
