--!strict
-- Number formatting for bounties and money. Pure.

local Format = {}

function Format.commas(n: number): string
	if n ~= n then
		return "0"
	end
	local neg = n < 0
	local s = string.format("%.0f", math.abs(math.floor(n)))
	local out = s:reverse():gsub("(%d%d%d)", "%1,"):reverse()
	if out:sub(1, 1) == "," then
		out = out:sub(2)
	end
	return (neg and "-" or "") .. out
end

local SUFFIXES: { { any } } = { { 1e12, "T" }, { 1e9, "B" }, { 1e6, "M" }, { 1e3, "K" } }

function Format.short(n: number): string
	if n ~= n then
		return "0"
	end
	local a = math.abs(n)
	for _, s in SUFFIXES do
		if a >= s[1] then
			local v = n / s[1]
			local str
			if math.abs(v) >= 100 then
				str = string.format("%.0f", math.floor(v))
			elseif math.abs(v) >= 10 then
				str = string.format("%.1f", math.floor(v * 10) / 10)
			else
				str = string.format("%.2f", math.floor(v * 100) / 100)
			end
			if str:find("%.") then
				str = str:gsub("0+$", ""):gsub("%.$", "")
			end
			return str .. s[2]
		end
	end
	return tostring(math.floor(n))
end

function Format.time(seconds: number): string
	seconds = math.max(0, math.floor(seconds))
	local m = seconds // 60
	local s = seconds % 60
	return string.format("%d:%02d", m, s)
end

function Format.percent(p: number, decimals: number?): string
	return string.format("%." .. tostring(decimals or 1) .. "f%%", p * 100)
end

return Format
