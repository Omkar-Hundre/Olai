const AutomationBase = require('../../core/AutomationBase');

class ZerodhaAutomation extends AutomationBase {
    constructor() {
        super('zerodha');
    }

    getSupportedActions() {
        return ['get_quote', 'check_portfolio', 'place_order'];
    }

    async _execute(action, payload, workerIndex) {
        switch (action) {
            case 'get_quote':       return await this._getQuote(payload, workerIndex);
            case 'check_portfolio':  return await this._checkPortfolio(payload, workerIndex);
            case 'place_order':     return await this._placeOrder(payload, workerIndex);
            default:
                return { success: false, error: `Unknown Zerodha action: ${action}` };
        }
    }

    async _getQuote({ symbol }, workerIndex) {
        const sel = this.selectors.selectors;
        const page = await this.getPage(workerIndex);
        
        // Navigate to Kite (ensurePage handles login check if we provide a selector that indicates 'logged in')
        // Usually, the dashboard has a ".nickname" or similar.
        await this.ensurePage(page, '.nickname'); 

        // 1. Click search and type symbol
        await page.click(sel.searchBox);
        await page.fill(sel.searchBox, symbol);
        await page.waitForTimeout(1000); 

        // 2. Extract price from the first result in the search dropdown
        const priceText = await page.innerText(sel.quotePrice);
        
        return { 
            success: true, 
            data: { 
                symbol, 
                price: priceText,
                text: `Current price for ${symbol} is ${priceText}` 
            } 
        };
    }

    async _checkPortfolio(payload, workerIndex) {
        const sel = this.selectors.selectors;
        const page = await this.getPage(workerIndex);
        await this.ensurePage(page, '.nickname');

        // Click on Holdings tab
        await page.click('text=Holdings');
        await page.waitForSelector(sel.holdings);

        // Extract holdings data (basic summary for now)
        const summaryText = await page.innerText('.holdings-summary .value');
        
        return { 
            success: true, 
            data: { 
                summary: summaryText,
                text: `Portfolio Summary: ${summaryText}`
            } 
        };
    }

    async _placeOrder({ symbol, quantity, order_type }, workerIndex) {
        const sel = this.selectors.selectors;
        const page = await this.getPage(workerIndex);
        await this.ensurePage(page, '.nickname');

        // 1. Search for symbol
        await page.click(sel.searchBox);
        await page.fill(sel.searchBox, symbol);
        await page.waitForTimeout(500);

        // 2. Click Buy or Sell button on the result (assuming based on order_type)
        const btnSelector = order_type === 'BUY' ? 'button.buy' : 'button.sell';
        await page.hover(sel.firstResult);
        await page.click(btnSelector);

        // 3. Fill order window
        await page.waitForSelector('.order-window');
        await page.fill('input[label="Qty."]', quantity.toString());
        
        // TODO: Complete the click on 'Place' if safe, or return for confirmation
        // For now, we return that it's ready.
        return { 
            success: true, 
            data: { 
                symbol, 
                quantity, 
                order_type,
                text: `Order window opened for ${order_type} ${quantity} ${symbol}.` 
            } 
        };
    }
}

module.exports = ZerodhaAutomation;
