import test from 'node:test';
import assert from 'node:assert/strict';
import { roc, normalize, search } from '../dist/registry.js';
test('ROC leap years, missing and impossible dates', () => {
    assert.equal(roc('0760221'),'1987-02-21');
    assert.equal(roc('1130229'),'2024-02-29');
    for(const v of ['','1120229','0000101','1131301','1140431']) assert.equal(roc(v),null);
});
test('8-digit identifiers, status fallback, no capital invented', () => {
    const row=normalize({Business_Accounting_NO:'04541302',Company_Status_Desc:'核准設立',Register_Organization_Desc:'商業發展署'});
    assert.equal(row.businessAccountingNo,'04541302');
    assert.equal(row.statusCode,'01');assert.equal(row.paidInCapitalTwd,null);
    assert.match(row.registrationAuthority,/Commerce/);
    assert.equal(normalize({Company_Status_Desc:'解散'}).statusEnglish,'Dissolved');
    assert.equal(normalize({Company_Status:'05'}).statusEnglish,'Revoked');
    assert.equal(normalize({}).isActive,false);
});
test('empty and malformed IDs skip network',async () => {
    assert.deepEqual(await Array.fromAsync(search({taxIds:['1234','12ab3456'],companyNames:[]})),[]);
});
