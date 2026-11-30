import { describe, it, expect } from 'vitest';
import { invTotals } from '../logic/finance';

const lines = [{ item: 'Stage', n: 1, rate: 1000000, days: 1, events: 1 }];
describe('invoice administrative cost', () => {
  it('is 15% of the direct costs by default', () => { expect(invTotals({ lines })).toMatchObject({ direct: 1000000, admin: 150000, net: 1150000, vat: 207000, total: 1357000 }); });
  it('takes any percentage', () => { expect(invTotals({ lines, admin: 12.5 }).admin).toBe(125000); });
  it('takes a fixed amount, and VAT is charged on it', () => { expect(invTotals({ lines, adminMode: 'amt', adminAmt: 200000 })).toMatchObject({ admin: 200000, net: 1200000, vat: 216000, total: 1416000 }); });
});
