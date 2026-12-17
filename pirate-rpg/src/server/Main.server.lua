--!nonstrict
-- Server entry point. Loads every service, runs Init (wiring) in order, then Start (behaviour).
-- Services reach each other through the shared registry table, e.g. Reg.CombatService.

local Services = script.Parent:WaitForChild("Services")

local ORDER = {
	"Remote",
	"DataService",
	"ProfileService",
	"WorldService",
	"StatusService",
	"CombatService",
	"MoveService",
	"WillpowerService",
	"NPCService",
	"CharacterService",
	"QuestService",
	"ChestService",
	"BountyService",
	"HunterService",
	"ShipService",
	"CrewService",
	"CrewBattleService",
	"FruitService",
	"ShopService",
	"RollService",
	"WaterService",
}

local Reg: { [string]: any } = {}
for _, name in ORDER do
	Reg[name] = (require :: any)(Services:WaitForChild(name))
end

for _, name in ORDER do
	local ok, err = pcall(Reg[name].Init, Reg)
	if not ok then
		warn(("[Main] %s.Init failed: %s"):format(name, tostring(err)))
	end
end

-- DataService starts last so every service is listening before the first profile loads.
for _, name in ORDER do
	if name ~= "DataService" then
		local ok, err = pcall(Reg[name].Start)
		if not ok then
			warn(("[Main] %s.Start failed: %s"):format(name, tostring(err)))
		end
	end
end
Reg.DataService.Start()
print("[Tides of Infamy] server ready")
