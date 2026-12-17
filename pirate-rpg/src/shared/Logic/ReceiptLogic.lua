--!strict
-- Decides how to answer MarketplaceService.ProcessReceipt so a purchase is never
-- granted twice and never lost. Pure: saving and granting are passed in.
--
-- Rules:
--  * No loaded profile (player left or data not ready)          -> NotProcessedYet (Roblox retries later)
--  * Receipt already recorded and saved                        -> PurchaseGranted (no second grant)
--  * Receipt recorded in memory but save still pending         -> retry the save; Granted only if it succeeds
--  * New receipt: grant + record it in the SAME profile, save  -> Granted only if the save succeeds
-- If the save fails, the receipt stays in memory as pending. The player's normal leave/shutdown save
-- writes grant and receipt together; if that also fails, neither exists in storage and Roblox's retry
-- grants it again exactly once.

local ReceiptLogic = {}

export type Deps = {
	profile: { [string]: any }?,
	pending: { [string]: boolean }, -- receipts granted in memory but not yet saved
	hasReceipt: (profile: { [string]: any }, id: string) -> boolean,
	addReceipt: (profile: { [string]: any }, id: string) -> (),
	lookup: (productId: number) -> any?,
	grant: (profile: { [string]: any }, product: any) -> boolean,
	save: () -> boolean,
}

function ReceiptLogic.process(receipt: { PurchaseId: string, ProductId: number }, deps: Deps): string
	local profile = deps.profile
	if not profile then
		return "NotProcessedYet"
	end
	local id = tostring(receipt.PurchaseId)
	if deps.hasReceipt(profile, id) then
		if deps.pending[id] then
			if deps.save() then
				deps.pending[id] = nil
				return "PurchaseGranted"
			end
			return "NotProcessedYet"
		end
		return "PurchaseGranted"
	end
	local product = deps.lookup(receipt.ProductId)
	if product == nil then
		return "NotProcessedYet"
	end
	if not deps.grant(profile, product) then
		return "NotProcessedYet"
	end
	deps.addReceipt(profile, id)
	deps.pending[id] = true
	if deps.save() then
		deps.pending[id] = nil
		return "PurchaseGranted"
	end
	return "NotProcessedYet"
end

return ReceiptLogic
