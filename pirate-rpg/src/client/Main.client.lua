--!nonstrict
-- Client entry point: loads every controller, then starts them in order.

local Controllers = script.Parent:WaitForChild("Controllers")

local ORDER = { "UI", "State", "Animator", "FX", "Movement", "Combat", "Ships", "Senses", "HUD", "Menu" }

local C = {}
for _, name in ORDER do
	C[name] = (require :: any)(Controllers:WaitForChild(name))
end
for _, name in ORDER do
	local mod = C[name]
	if mod.Init then
		local ok, err = pcall(mod.Init, C)
		if not ok then
			warn(("[Client] %s.Init failed: %s"):format(name, tostring(err)))
		end
	end
end
for _, name in ORDER do
	local mod = C[name]
	if mod.Start then
		local ok, err = pcall(mod.Start)
		if not ok then
			warn(("[Client] %s.Start failed: %s"):format(name, tostring(err)))
		end
	end
end
print("[Tides of Infamy] client ready")
