--!strict
-- Token-bucket rate limiter, one bucket per key. Pure: the clock is injected.

local RateLimiter = {}
RateLimiter.__index = RateLimiter

export type RateLimiter = typeof(setmetatable(
	{} :: { rate: number, burst: number, clock: () -> number, buckets: { [any]: { tokens: number, last: number } } },
	RateLimiter
))

-- `rate` tokens per second, up to `burst` stored.
function RateLimiter.new(rate: number, burst: number, clock: () -> number): RateLimiter
	return setmetatable({ rate = rate, burst = burst, clock = clock, buckets = {} }, RateLimiter)
end

function RateLimiter.allow(self: RateLimiter, key: any, cost: number?): boolean
	local c = cost or 1
	local now = self.clock()
	local b = self.buckets[key]
	if not b then
		b = { tokens = self.burst, last = now }
		self.buckets[key] = b
	end
	b.tokens = math.min(self.burst, b.tokens + (now - b.last) * self.rate)
	b.last = now
	if b.tokens >= c then
		b.tokens -= c
		return true
	end
	return false
end

function RateLimiter.remove(self: RateLimiter, key: any)
	self.buckets[key] = nil
end

return RateLimiter
