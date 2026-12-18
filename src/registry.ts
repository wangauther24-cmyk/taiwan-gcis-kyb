import { log } from 'apify';
import { dateISO, list, limit, request, type Input } from './runtime.js';

const base = 'https://data.gcis.nat.gov.tw/od/data/api/';
const endpoints = {
    tax: '5F64D864-61CB-4D0D-8AD9-492047CC1EA6',
    name: '6BBA2268-1367-4B42-9CCA-BC17499EBE8C',
    items: '236EE382-4942-41A9-BD03-CA0709025E7C',
};
// Ministry of Economic Affairs data codebook, table 7 (company status).
const statuses: Record<string, [string,string]> = {
    '01': ['核准設立', 'Active / Approved'], '02': ['核准設立，但已命令解散', 'Dissolution ordered'],
    '03': ['重整', 'In reorganization'], '04': ['解散', 'Dissolved'], '05': ['撤銷', 'Revoked'],
    '06': ['破產', 'Bankrupt'], '07': ['合併解散', 'Dissolved by merger'], '08': ['撤回登記', 'Registration withdrawn'],
    '09': ['廢止', 'Revoked'], '10': ['廢止認許', 'Recognition revoked'],
    '11': ['解散已清算完結', 'Dissolved and liquidated'], '12': ['撤銷已清算完結', 'Revoked and liquidated'],
    '13': ['廢止已清算完結', 'Revoked and liquidated'], '14': ['撤回登記已清算完結', 'Registration withdrawn and liquidated'],
    '15': ['撤銷登記已清算完結', 'Registration revoked and liquidated'], '16': ['廢止登記已清算完結', 'Registration revoked and liquidated'],
    '17': ['撤銷登記', 'Registration revoked'], '18': ['分割解散', 'Dissolved by division'],
    '19': ['終止破產', 'Bankruptcy terminated'], '20': ['中止破產', 'Bankruptcy suspended'],
    '21': ['塗銷破產', 'Bankruptcy cancelled'], '22': ['破產程序終結(終止)', 'Bankruptcy proceedings ended'],
    '23': ['破產程序終結(終止)清算中', 'In liquidation after bankruptcy'], '24': ['破產已清算完結', 'Liquidated after bankruptcy'],
    '25': ['接管', 'In receivership'], '26': ['撤銷無需清算', 'Revoked without liquidation'],
    '27': ['撤銷許可', 'Permit revoked'], '28': ['廢止許可', 'Permit revoked'],
    '29': ['撤銷許可已清算完結', 'Permit revoked and liquidated'], '30': ['廢止許可已清算完結', 'Permit revoked and liquidated'],
    '31': ['清理', 'Winding up'], '32': ['撤銷公司設立', 'Incorporation revoked'], '33': ['清理完結', 'Winding up completed'],
};
const codes = Object.keys(statuses).sort();
const authorities: Record<string,string> = {
    '商業發展署': 'Administration of Commerce, Ministry of Economic Affairs',
    '經濟部商業發展署': 'Administration of Commerce, Ministry of Economic Affairs',
    '經濟部': 'Ministry of Economic Affairs', '經濟部中部辦公室': 'Central Region Office, Ministry of Economic Affairs',
    '臺北市政府': 'Taipei City Government', '新北市政府': 'New Taipei City Government',
    '桃園市政府': 'Taoyuan City Government', '臺中市政府': 'Taichung City Government',
    '臺南市政府': 'Tainan City Government', '高雄市政府': 'Kaohsiung City Government',
    '國家科學及技術委員會新竹科學園區管理局': 'Hsinchu Science Park Bureau, NSTC',
    '國家科學及技術委員會中部科學園區管理局': 'Central Taiwan Science Park Bureau, NSTC',
    '國家科學及技術委員會南部科學園區管理局': 'Southern Taiwan Science Park Bureau, NSTC',
    '經濟部產業園區管理局': 'Bureau of Industrial Parks, Ministry of Economic Affairs',
};
type Raw = Record<string, unknown>;
const text = (v: unknown) => String(v ?? '').trim();
export function roc(value: string) {
    const match = /^(\d{1,3})(\d{2})(\d{2})$/.exec(value);
    if (!match || !Number(match[1])) return null;
    return dateISO(`${1911 + Number(match[1])}-${match[2]}-${match[3]}`);
}
function amount(v: unknown) {
    const s = text(v).replaceAll(',', '');
    return /^\d+$/.test(s) && Number.isSafeInteger(Number(s)) ? Number(s) : null;
}
export function normalize(r: Raw) {
    const statusOriginal = text(r.Company_Status_Desc);
    const statusCode = text(r.Company_Status) || codes.find(k => statuses[k][0] === statusOriginal) || '';
    const registrationAuthorityOriginal = text(r.Register_Organization_Desc);
    const setupDateRoc = text(r.Company_Setup_Date), lastChangeDateRoc = text(r.Change_Of_Approval_Data);
    return {
        businessAccountingNo: text(r.Business_Accounting_NO), companyName: text(r.Company_Name),
        statusCode, statusOriginal, statusEnglish: statuses[statusCode]?.[1] ?? 'Unknown', isActive: statusCode === '01',
        capitalStockTwd: amount(r.Capital_Stock_Amount), paidInCapitalTwd: amount(r.Paid_In_Capital_Amount),
        responsiblePerson: text(r.Responsible_Name), location: text(r.Company_Location),
        registrationAuthority: authorities[registrationAuthorityOriginal] ?? registrationAuthorityOriginal,
        registrationAuthorityOriginal, setupDateRoc, setupDateIso: roc(setupDateRoc),
        lastChangeDateRoc, lastChangeDateIso: roc(lastChangeDateRoc), retrievedAt: new Date().toISOString(),
    };
}
async function fetchRows(kind: keyof typeof endpoints, filter: string, top?: number, skip = 0) {
    const paging = top ? '&$top=' + top + (skip ? '&$skip=' + skip : '') : '';
    const url = base + endpoints[kind] + '?$format=json&$filter=' + encodeURIComponent(filter) + paging;
    const data = await request(url, undefined, true);
    if (!Array.isArray(data)) throw Error('Invalid GCIS response.');
    return data as Raw[];
}
const byId = (id: string) => 'Business_Accounting_NO eq ' + id;
async function items(id: string) {
    try {
        const result = (await fetchRows('items', byId(id))).find(r => text(r.Business_Accounting_NO) === id);
        if (!Array.isArray(result?.Cmp_Business)) throw Error('Missing item list.');
        return result.Cmp_Business.map((r: Raw) => ({
            sequence: text(r.Business_Seq_NO), code: text(r.Business_Item), description: text(r.Business_Item_Desc),
        }));
    } catch {
        log.warning('Optional GCIS business items unavailable. Returning the company record alone.');
        return undefined;
    }
}

async function* candidates(input: Input, all: boolean, max: number) {
    for (const id of list(input.taxIds)) {
        if (!/^\d{8}$/.test(id)) continue;
        for (const r of await fetchRows('tax', byId(id))) if (text(r.Business_Accounting_NO) === id) yield r;
    }
    for (const name of list(input.companyNames)) {
        if (/\b(and|or)\s+\w+\s+(eq|like)\b/i.test(name)) throw Error('Use a plain company name.');
        // GCIS requires a status even for a name search across all companies.
        for (const code of all ? codes : ['01']) {
            const filter = `Company_Name like ${name} and Company_Status eq ${code}`;
            const top = Math.min(100, max);
            let previous = '';
            for (let skip = 0; ; skip += top) {
                const rows = await fetchRows('name', filter, top, skip);
                if (!rows.length) break;
                const first = text(rows[0].Business_Accounting_NO);
                if (previous && first === previous) break;
                previous = first;
                yield* rows;
                if (rows.length < top) break;
            }
        }
    }
}
export async function* search(input: Input) {
    const max = limit(input.maxItems, 50, 300);
    const status = input.statusFilter ?? '01';
    if (status !== '01' && status !== 'ALL') throw Error('Use 01 or ALL for statusFilter.');
    const seen = new Set<string>();
    for await (const raw of candidates(input, status === 'ALL', max)) {
        const row = normalize(raw), id = row.businessAccountingNo;
        if (!/^\d{8}$/.test(id) || !row.companyName || seen.has(id) || (status === '01' && !row.isActive)) continue;
        seen.add(id);
        const businessItems = input.includeBusinessItems === true ? await items(id) : undefined;
        yield { ...row, ...(businessItems ? { businessItems } : {}) };
        if (seen.size >= max) return;
    }
}
