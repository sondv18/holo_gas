// SPDX-License-Identifier: GPL-3.0-or-later
// Kiểm thử nghiệp vụ riêng đại lý gas theo mã BR trong docs/02-dac-ta.md (BR-47 .. BR-52):
// danh mục bình theo loại/khối lượng, kiểm tra bàn giao an toàn, bình cách ly, sổ bình theo số sê-ri và hạn kiểm định,
// đối soát theo tài xế. Mọi mốc thời gian tính từ ctx.now() nên không phụ thuộc múi giờ máy.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { applyShellDrop, evaluateSafetyCheck, inspectionState, parseSerials, tripLineDiff, weightKgText, DEFAULT_SAFETY_CHECKLIST } from '@gas/shared';
import { Client, createProduct, idem, makeEnv, openShift, receive, type TestEnv } from './helpers.ts';
import { reconcileStock } from '../apps/server/src/application/inventory.ts';

const DAY = 86_400_000;

describe('Hàm thuần nghề gas', () => {
  it('BR-47 khối lượng gas hiển thị theo kg', () => {
    expect(weightKgText(12000)).toBe('12 kg');
    expect(weightKgText(12500)).toBe('12,5 kg');
    expect(weightKgText(null)).toBe('');
  });

  it('BR-48 kiểm tra bàn giao: đủ mục là đạt, thiếu mục phải có lý do', () => {
    const items = ['a', 'b', 'c'];
    expect(evaluateSafetyCheck(items, { checked: [0, 1, 2] })).toEqual({ status: 'passed', missing: [] });
    expect(evaluateSafetyCheck(items, { checked: [0], skipReason: 'Khách từ chối cho vào bếp' })).toEqual({ status: 'skipped', missing: [1, 2] });
    expect(() => evaluateSafetyCheck(items, { checked: [0, 1] })).toThrow('SAFETY_INCOMPLETE');
    expect(() => evaluateSafetyCheck(items, { checked: [0, 1], skipReason: '   ' })).toThrow('SAFETY_INCOMPLETE');
    expect(() => evaluateSafetyCheck(items, null)).toThrow('SAFETY_INCOMPLETE');
    expect(() => evaluateSafetyCheck(items, { checked: [5] })).toThrow('SAFETY_BAD_ITEM');
  });

  it('BR-49 vỏ cách ly thu về giảm số vỏ khách giữ như vỏ rỗng; lệch cách ly khi đối soát chuyến', () => {
    expect(applyShellDrop({ heldQty: 2, depositQty: 0, depositMinor: 0 }, { deliveredFull: 1, emptiesCollected: 1, brokenExchanged: 0, depositQty: 0, quarantineCollected: 1 })).toEqual({ heldQty: 1, depositQty: 0 });
    expect(() => applyShellDrop({ heldQty: 1, depositQty: 0, depositMinor: 0 }, { deliveredFull: 0, emptiesCollected: 1, brokenExchanged: 0, depositQty: 0, quarantineCollected: 1 })).toThrow('SHELL_OVER_COLLECT');
    const d = tripLineDiff({ variantId: 'v', loadedFull: 5, deliveredFull: 3, emptiesRecorded: 2, brokenRecorded: 0, quarantineRecorded: 1, returnedFull: 2, returnedEmpties: 2, returnedBroken: 0, returnedQuarantine: 0 });
    expect(d.quarantineDiff).toBe(-1);
  });

  it('BR-50 trạng thái hạn kiểm định và tách số sê-ri', () => {
    const now = 1_800_000_000_000;
    expect(inspectionState(null, now, 30)).toBe('none');
    expect(inspectionState(now, now, 30)).toBe('expired');
    expect(inspectionState(now + 10 * DAY, now, 30)).toBe('due_soon');
    expect(inspectionState(now + 40 * DAY, now, 30)).toBe('ok');
    expect(parseSerials(' ab-1\nAB-2, ab-1 ;\n\n c3 ')).toEqual({ serials: ['AB-1', 'AB-2', 'C3'], duplicates: ['AB-1'] });
  });
});

// ---------------------------------------------------------------------------------------------
let env: TestEnv;
let admin: Client;

beforeEach(async () => {
  env = await makeEnv();
  admin = await Client.login(env);
});
afterEach(async () => {
  await env.close();
});

const SAFE = { checked: DEFAULT_SAFETY_CHECKLIST.map((_, i) => i) };
const today = () => new Date(env.ctx.now()).toISOString().slice(0, 10);

/** Bình gas 12 kg (mẫu): cọc vỏ 300.000, giá vỏ 450.000, giá lẻ 420.000; nhập 50 bình đầy. */
async function cylinder12() {
  const sup = (await admin.ok<any>('POST', '/suppliers', { name: 'Trạm chiết nạp A (mẫu)', active: true })).id as string;
  const p = await createProduct(admin, 'Gas bình 12 kg (mẫu)', [{ unit: 'Bình', factor: 1, retail: 420000 }]);
  const prod = p.product;
  await admin.ok<any>('PUT', `/products/${prod.id}`, {
    name: prod.name,
    sku: prod.sku,
    trackInventory: true,
    active: true,
    returnable: true,
    shellDepositMinor: 300000,
    shellPriceMinor: 450000,
    cylKind: 'household',
    netWeightG: 12000,
    supplierId: sup,
    units: prod.units,
  });
  await receive(admin, p.unitIdByFactor(1), 50_000, 330000);
  return { ...p, sup, variantId: prod.variantId as string, unitId: p.unitIdByFactor(1) };
}
async function setupCustomer() {
  const cus = (await admin.ok<any>('POST', '/customers', { name: 'Quán cơm Hạnh (mẫu)', active: true, creditLimitMinor: 20_000_000, paymentTermDays: 30 })).id as string;
  const driver = (await admin.ok<any>('POST', '/drivers', { name: 'Tài xế B', active: true })).id as string;
  const site = (await admin.ok<any>('POST', '/sites', { customerId: cus, name: 'Bếp quán', address: '5 đường C', status: 'active' })).id as string;
  return { cus, driver, site };
}
async function deliveryOrder(c: { cus: string; site: string }, unitId: string, qtyMilli: number) {
  const d = await admin.ok<any>('POST', '/sales/drafts', {});
  await admin.ok('PATCH', `/sales/drafts/${d.id}`, { customerId: c.cus });
  await admin.ok('PATCH', `/sales/drafts/${d.id}`, { siteId: c.site, fulfillment: 'delivery' });
  await admin.ok('POST', `/sales/drafts/${d.id}/items`, { productUnitId: unitId, qtyMilli });
  const fresh = await admin.ok<any>('GET', `/sales/drafts/${d.id}`);
  const r = await admin.req('POST', `/sales/drafts/${d.id}/checkout`, { expectedVersion: fresh.version, payments: [], debtMinor: fresh.totals.totalMinor }, { 'idempotency-key': idem() });
  expect(r.statusCode, r.body).toBe(201);
  return r.json().saleId as string;
}
/** Lập phiếu giao lẻ (không thuộc chuyến) cho toàn bộ đơn. */
async function singleDelivery(saleId: string) {
  const sale = await admin.ok<any>('GET', `/sales/${saleId}`);
  const id = (await admin.ok<any>('POST', '/deliveries', { saleId, feeMode: 'free', items: [{ saleItemId: sale.items[0].id, qtyMilli: sale.items[0].qtyMilli }] })).id as string;
  return admin.ok<any>('GET', `/deliveries/${id}`);
}
const shellAction = (cus: string, body: Record<string, unknown>) => admin.req('POST', `/customers/${cus}/shells`, body, { 'idempotency-key': idem() });
const overview = async () => (await admin.ok<any[]>('GET', '/shells'))[0];

describe('Danh mục bình gas', () => {
  it('BR-47 bình theo loại, khối lượng, nhà cung cấp; có sổ sê-ri thì không xóa được', async () => {
    const p = await cylinder12();
    const prod = await admin.ok<any>('GET', `/products/${p.product.id}`);
    expect(prod).toMatchObject({ returnable: true, cylKind: 'household', netWeightG: 12000, supplierId: p.sup, supplierName: 'Trạm chiết nạp A (mẫu)' });
    const bad = await admin.req('PUT', `/products/${prod.id}`, { name: prod.name, sku: prod.sku, trackInventory: true, active: true, returnable: true, supplierId: 'khong-co', units: prod.units });
    expect(bad.statusCode).toBe(422);
    // Bình mới chưa giao dịch: xóa được; có sổ sê-ri: chỉ ngừng bán
    const fresh = await createProduct(admin, 'Gas bình mini (mẫu)', [{ unit: 'Bình', factor: 1, retail: 30000 }]);
    await admin.ok('PUT', `/products/${fresh.product.id}`, { name: fresh.product.name, sku: fresh.product.sku, trackInventory: true, active: true, returnable: true, units: fresh.product.units });
    await admin.ok('POST', '/cylinders', { variantId: fresh.product.variantId, serials: 'MINI-1' });
    expect((await admin.del(`/products/${fresh.product.id}`)).statusCode).toBe(409);
  });
});

describe('Kiểm tra bàn giao an toàn', () => {
  it('BR-48 giao bình gas phải kiểm tra đủ mục hoặc ghi lý do; báo cáo phiếu bỏ qua', async () => {
    const p = await cylinder12();
    const c = await setupCustomer();
    await openShift(admin);
    const del = await singleDelivery(await deliveryOrder(c, p.unitId, 1000));
    const base = { receiverName: 'Chị Hạnh', signed: true, items: [{ deliveryItemId: del.items[0].id, deliveredQtyMilli: 1000 }] };
    const missing = await admin.post(`/deliveries/${del.id}/confirm`, base);
    expect(missing.statusCode).toBe(422);
    expect(missing.json().message).toContain('an toàn');
    expect((await admin.post(`/deliveries/${del.id}/confirm`, { ...base, safety: { checked: [0, 1] } })).statusCode).toBe(422);
    const done = await admin.ok<any>('POST', `/deliveries/${del.id}/confirm`, { ...base, safety: { checked: [0, 1], skipReason: 'Khách đang bận, tự lắp' } });
    expect(done.safetyStatus).toBe('skipped');
    expect(done.safety.skipReason).toBe('Khách đang bận, tự lắp');
    const rep = await admin.ok<any[]>('GET', '/gas/reports/safety');
    expect(rep).toHaveLength(1);
    expect(rep[0]).toMatchObject({ docNo: del.docNo, skipReason: 'Khách đang bận, tự lắp' });
    expect(rep[0].missing).toEqual(DEFAULT_SAFETY_CHECKLIST.slice(2));
    expect((await admin.ok<any>('GET', '/gas/dashboard')).safetySkipped7d).toBe(1);
    // Phiếu kiểm tra đủ: đạt, không vào báo cáo bỏ qua
    const del2 = await singleDelivery(await deliveryOrder(c, p.unitId, 1000));
    const ok = await admin.ok<any>('POST', `/deliveries/${del2.id}/confirm`, { ...base, items: [{ deliveryItemId: del2.items[0].id, deliveredQtyMilli: 1000 }], safety: SAFE });
    expect(ok.safetyStatus).toBe('passed');
    expect(ok.safety.items).toEqual(DEFAULT_SAFETY_CHECKLIST);
    expect(await admin.ok<any[]>('GET', '/gas/reports/safety')).toHaveLength(1);
  });

  it('BR-48 cửa hàng tắt bắt buộc thì giao không cần phiếu kiểm tra; danh sách mục do cửa hàng khai', async () => {
    const p = await cylinder12();
    const c = await setupCustomer();
    await openShift(admin);
    const cur = await admin.ok<any>('GET', '/settings');
    await admin.ok('PUT', '/settings', { ...cur, timezone: undefined, safetyRequired: false, safetyChecklist: ['Thử rò rỉ', 'Khóa van'] });
    const del = await singleDelivery(await deliveryOrder(c, p.unitId, 1000));
    const r = await admin.ok<any>('POST', `/deliveries/${del.id}/confirm`, { receiverName: 'A', signed: true, items: [{ deliveryItemId: del.items[0].id, deliveredQtyMilli: 1000 }] });
    expect(r.safetyStatus).toBeNull();
    // Gửi kèm phiếu kiểm tra vẫn được ghi theo danh sách mới
    const del2 = await singleDelivery(await deliveryOrder(c, p.unitId, 1000));
    const r2 = await admin.ok<any>('POST', `/deliveries/${del2.id}/confirm`, { receiverName: 'A', signed: true, items: [{ deliveryItemId: del2.items[0].id, deliveredQtyMilli: 1000 }], safety: { checked: [0, 1] } });
    expect(r2.safety.items).toEqual(['Thử rò rỉ', 'Khóa van']);
    expect(r2.safetyStatus).toBe('passed');
  });
});

describe('Bình cách ly', () => {
  it('BR-49 thu vỏ nghi rò rỉ vào khu cách ly; cách ly bình đầy trừ tồn; giải phóng về vỏ rỗng cần quyền hoặc duyệt', async () => {
    const p = await cylinder12();
    const c = await setupCustomer();
    await openShift(admin);
    await shellAction(c.cus, { variantId: p.variantId, kind: 'adjust', qty: 2, note: 'Vỏ đầu kỳ' });
    const del = await singleDelivery(await deliveryOrder(c, p.unitId, 2000));
    await admin.ok('POST', `/deliveries/${del.id}/confirm`, {
      safety: SAFE,
      receiverName: 'A',
      signed: true,
      items: [{ deliveryItemId: del.items[0].id, deliveredQtyMilli: 2000 }],
      shells: [{ variantId: p.variantId, emptiesCollected: 1, quarantineCollected: 1 }],
    });
    let ov = await overview();
    expect(ov).toMatchObject({ emptyQty: 1, quarantineQty: 1, heldQty: 2, fullQty: 48 });
    expect(ov.totalShells).toBe(48 + 1 + 1 + 2);
    // Cách ly bình đầy trong kho: bắt buộc lý do, trừ tồn bình đầy
    expect((await admin.post('/shells/stock', { variantId: p.variantId, kind: 'quarantine', from: 'full', qty: 1 })).statusCode).toBe(422);
    expect((await admin.post('/shells/stock', { variantId: p.variantId, kind: 'quarantine', from: 'full', qty: 99, note: 'Van rò' })).statusCode).toBe(422);
    await admin.ok('POST', '/shells/stock', { variantId: p.variantId, kind: 'quarantine', from: 'full', qty: 1, note: 'Van rò khi kiểm tra kho' });
    ov = await overview();
    expect(ov).toMatchObject({ fullQty: 47, quarantineQty: 2 });
    expect(reconcileStock(env.ctx)).toEqual([]);
    // Thu ngân giải phóng về vỏ rỗng cần quản lý duyệt PIN; vào vỏ hỏng thì không
    await admin.ok('POST', '/admin/users', { username: 'thungan', fullName: 'Thu ngân', role: 'cashier', password: 'matkhau-thu-ngan', pin: '5555', active: true });
    await admin.ok('POST', '/admin/users', { username: 'quanly', fullName: 'Quản lý', role: 'manager', password: 'matkhau-quan-ly', pin: '9999', active: true });
    const cashier = await Client.login(env, 'thungan', 'matkhau-thu-ngan');
    const body = { variantId: p.variantId, kind: 'release', to: 'empty', qty: 1, note: 'Đã thay van, thử kín' };
    expect((await cashier.post('/shells/stock', body)).statusCode).toBe(428);
    const ap = await cashier.ok<any>('POST', '/auth/approve', { username: 'quanly', pin: '9999', permission: 'quarantine.release' });
    await cashier.ok('POST', '/shells/stock', body, { 'x-approval-token': ap.token });
    await cashier.ok('POST', '/shells/stock', { variantId: p.variantId, kind: 'release', to: 'supplier', qty: 1, note: 'Trả trạm chiết nạp xử lý' });
    expect((await cashier.post('/shells/stock', { variantId: p.variantId, kind: 'release', to: 'broken', qty: 1, note: 'x' })).statusCode).toBe(422); // hết bình cách ly
    ov = await overview();
    expect(ov).toMatchObject({ quarantineQty: 0, emptyQty: 2 });
    const rep = await admin.ok<any[]>('GET', '/gas/reports/shells');
    expect(rep[0]).toMatchObject({ quarantined: 2, quarantineToSupplier: 1 });
    const ledger = await admin.ok<any[]>('GET', `/shells/ledger?variantId=${p.variantId}&warehouse=1`);
    expect(ledger[0]).toMatchObject({ kind: 'release', quarantineDelta: -1 });
  });

  it('BR-49 BR-43 vỏ cách ly trên chuyến vào kho theo số đếm khi đối soát, lệch phải có lý do', async () => {
    const p = await cylinder12();
    const c = await setupCustomer();
    await openShift(admin);
    await shellAction(c.cus, { variantId: p.variantId, kind: 'adjust', qty: 3, note: 'Vỏ đầu kỳ' });
    const s1 = await deliveryOrder(c, p.unitId, 3000);
    const trip = (await admin.ok<any>('POST', '/trips', { date: today(), driverId: c.driver, saleIds: [s1] })).id as string;
    const t = await admin.ok<any>('GET', `/trips/${trip}`);
    const del = await admin.ok<any>('GET', `/deliveries/${t.deliveries[0].id}`);
    await admin.ok('POST', `/deliveries/${del.id}/confirm`, {
      safety: SAFE,
      receiverName: 'A',
      signed: true,
      items: [{ deliveryItemId: del.items[0].id, deliveredQtyMilli: 3000 }],
      shells: [{ variantId: p.variantId, emptiesCollected: 2, quarantineCollected: 1 }],
    });
    // Trên chuyến: chưa vào kho tới khi đối soát
    expect((await overview()).quarantineQty).toBe(0);
    const line = (await admin.ok<any>('GET', `/trips/${trip}`)).lines[0];
    expect(line).toMatchObject({ quarantineRecorded: 1, emptiesRecorded: 2 });
    const counts = [{ variantId: p.variantId, returnedFull: 0, returnedEmpties: 3, returnedBroken: 0, returnedQuarantine: 0 }];
    expect((await admin.post(`/trips/${trip}/settle`, { cashSubmittedMinor: 0, counts })).statusCode).toBe(422);
    await admin.ok('POST', `/trips/${trip}/settle`, { cashSubmittedMinor: 0, counts, note: 'Tài xế để nhầm bình nghi rò vào vỏ rỗng' });
    const ov = await overview();
    expect(ov).toMatchObject({ emptyQty: 3, quarantineQty: 0 });
    expect((await admin.ok<any[]>('GET', '/gas/reports/shells'))[0].tripQuarantineDiff).toBe(-1);
  });
});

describe('Sổ bình theo số sê-ri, hạn kiểm định', () => {
  it('BR-50 nhập sổ, chặn giao vỏ quá hạn kiểm định, theo dõi vỏ đang ở nhà khách, thu về cách ly', async () => {
    const p = await cylinder12();
    const c = await setupCustomer();
    await openShift(admin);
    const now = env.ctx.now();
    await admin.ok('POST', '/cylinders', { variantId: p.variantId, serials: 'g12-001\nG12-002', inspectionDueAt: now + 400 * DAY });
    await admin.ok('POST', '/cylinders', { variantId: p.variantId, serials: 'G12-003', inspectionDueAt: now - DAY });
    expect((await admin.post('/cylinders', { variantId: p.variantId, serials: 'G12-002' })).statusCode).toBe(409);
    expect((await admin.post('/cylinders', { variantId: p.variantId, serials: 'X1\nx1' })).statusCode).toBe(422);
    const expired = await admin.ok<any[]>('GET', '/cylinders?inspection=expired');
    expect(expired.map((x) => x.serial)).toEqual(['G12-003']);
    expect(expired[0].inspection).toBe('expired');
    expect((await admin.ok<any>('GET', '/gas/dashboard')).inspectionExpired).toBe(1);

    const del = await singleDelivery(await deliveryOrder(c, p.unitId, 1000));
    const base = { safety: SAFE, receiverName: 'A', signed: true, items: [{ deliveryItemId: del.items[0].id, deliveredQtyMilli: 1000 }] };
    const blocked = await admin.post(`/deliveries/${del.id}/confirm`, { ...base, serialsOut: ['G12-003'] });
    expect(blocked.statusCode).toBe(409);
    expect(blocked.json().code).toBe('INSPECTION_EXPIRED');
    expect((await admin.post(`/deliveries/${del.id}/confirm`, { ...base, serialsOut: ['G12-001', 'G12-002'] })).statusCode).toBe(422); // nhiều hơn số bình giao
    expect((await admin.post(`/deliveries/${del.id}/confirm`, { ...base, serialsOut: ['KHONG-CO'] })).statusCode).toBe(422);
    const ok = await admin.ok<any>('POST', `/deliveries/${del.id}/confirm`, { ...base, serialsOut: ['g12-001'] });
    expect(ok.serials).toEqual([{ direction: 'out', serial: 'G12-001', productName: 'Gas bình 12 kg (mẫu)', quarantine: false }]);
    const atCus = await admin.ok<any[]>(`GET`, `/cylinders?customerId=${c.cus}`);
    expect(atCus.map((x) => [x.serial, x.status])).toEqual([['G12-001', 'at_customer']]);
    // Lần giao sau: thu lại vỏ G12-001 nghi rò rỉ, đưa vào cách ly
    const del2 = await singleDelivery(await deliveryOrder(c, p.unitId, 1000));
    const r2 = await admin.ok<any>('POST', `/deliveries/${del2.id}/confirm`, {
      ...base,
      items: [{ deliveryItemId: del2.items[0].id, deliveredQtyMilli: 1000 }],
      shells: [{ variantId: p.variantId, emptiesCollected: 0, quarantineCollected: 1 }],
      serialsOut: ['G12-002'],
      serialsIn: [{ serial: 'G12-001', quarantine: true }],
    });
    expect(r2.serials.map((s: any) => `${s.direction}:${s.serial}:${s.quarantine}`).sort()).toEqual(['in:G12-001:true', 'out:G12-002:false']);
    const g1 = (await admin.ok<any[]>('GET', '/cylinders?q=G12-001'))[0];
    expect(g1.status).toBe('quarantine');
    // Giải phóng cách ly ghi kết quả, gia hạn kiểm định phải là ngày sau hiện tại
    expect((await admin.post(`/cylinders/${g1.id}`, { action: 'release' })).statusCode).toBe(422);
    await admin.ok('POST', `/cylinders/${g1.id}`, { action: 'release', note: 'Thay van, thử kín đạt' });
    const g3 = expired[0];
    expect((await admin.post(`/cylinders/${g3.id}`, { action: 'inspect', inspectionDueAt: now - 1 })).statusCode).toBe(422);
    const insp = await admin.ok<any>('POST', `/cylinders/${g3.id}`, { action: 'inspect', inspectionDueAt: now + 5 * 365 * DAY, note: 'Kiểm định lại đạt' });
    expect(insp.inspection).toBe('ok');
    expect(insp.events.map((e: any) => e.kind)).toEqual(['inspect', 'register']);
    // Vỏ đang ở nhà khách không loại bỏ được
    const g2 = (await admin.ok<any[]>('GET', '/cylinders?q=G12-002'))[0];
    expect((await admin.post(`/cylinders/${g2.id}`, { action: 'retire', note: 'x' })).statusCode).toBe(422);
    const rep = await admin.ok<any[]>('GET', '/gas/reports/inspection');
    expect(rep).toHaveLength(0);
  });

  it('BR-50 cửa hàng tắt chặn thì vẫn giao được vỏ quá hạn (ghi nhận), báo cáo hạn kiểm định liệt kê vỏ', async () => {
    const p = await cylinder12();
    const c = await setupCustomer();
    await openShift(admin);
    const cur = await admin.ok<any>('GET', '/settings');
    await admin.ok('PUT', '/settings', { ...cur, timezone: undefined, blockExpiredInspection: false, inspectionWarnDays: 60 });
    const now = env.ctx.now();
    await admin.ok('POST', '/cylinders', { variantId: p.variantId, serials: 'A1', inspectionDueAt: now - DAY });
    await admin.ok('POST', '/cylinders', { variantId: p.variantId, serials: 'A2', inspectionDueAt: now + 45 * DAY });
    const del = await singleDelivery(await deliveryOrder(c, p.unitId, 1000));
    await admin.ok('POST', `/deliveries/${del.id}/confirm`, { safety: SAFE, receiverName: 'A', signed: true, items: [{ deliveryItemId: del.items[0].id, deliveredQtyMilli: 1000 }], serialsOut: ['A1'] });
    const rep = await admin.ok<any[]>('GET', '/gas/reports/inspection');
    expect(rep.map((r) => [r.serial, r.inspectionText, r.customerName])).toEqual([
      ['A1', 'Quá hạn', 'Quán cơm Hạnh (mẫu)'],
      ['A2', 'Sắp đến hạn', null],
    ]);
    const sum = await admin.ok<any>('GET', '/cylinders/summary');
    expect(sum.rows[0]).toMatchObject({ inStock: 1, atCustomer: 1, expired: 1, dueSoon: 1, expiredAtCustomer: 1 });
  });
});

describe('Đối soát tài xế', () => {
  it('BR-51 gộp các chuyến theo tài xế: bình xuất, đã giao, lệch vỏ, tiền phải nộp, lệch tiền, chuyến chưa đối soát', async () => {
    const p = await cylinder12();
    const c = await setupCustomer();
    await openShift(admin);
    await shellAction(c.cus, { variantId: p.variantId, kind: 'adjust', qty: 2, note: 'Vỏ đầu kỳ' });
    const s1 = await deliveryOrder(c, p.unitId, 2000);
    const trip = (await admin.ok<any>('POST', '/trips', { date: today(), driverId: c.driver, saleIds: [s1] })).id as string;
    const t = await admin.ok<any>('GET', `/trips/${trip}`);
    const del = await admin.ok<any>('GET', `/deliveries/${t.deliveries[0].id}`);
    await admin.ok('POST', `/deliveries/${del.id}/confirm`, {
      safety: { checked: [0], skipReason: 'Khách không cho vào' },
      receiverName: 'A',
      signed: true,
      items: [{ deliveryItemId: del.items[0].id, deliveredQtyMilli: 2000 }],
      collect: { amountMinor: 840000, method: 'cash' },
      shells: [{ variantId: p.variantId, emptiesCollected: 2 }],
    });
    await admin.ok('POST', `/trips/${trip}/settle`, {
      cashSubmittedMinor: 800000,
      note: 'Thiếu 40.000, thiếu 1 vỏ',
      counts: [{ variantId: p.variantId, returnedFull: 0, returnedEmpties: 1, returnedBroken: 0 }],
    });
    // Một chuyến khác còn mở
    const s2 = await deliveryOrder(c, p.unitId, 1000);
    await admin.ok('POST', '/trips', { date: today(), driverId: c.driver, saleIds: [s2] });
    const rep = await admin.ok<any[]>('GET', '/gas/reports/drivers');
    expect(rep).toHaveLength(1);
    expect(rep[0]).toMatchObject({
      driverName: 'Tài xế B',
      trips: 2,
      settled: 1,
      openTrips: 1,
      deliveries: 1,
      safetySkipped: 1,
      loadedQty: 2,
      deliveredQty: 2,
      fullDiff: 0,
      shellsBack: 1,
      shellDiff: -1,
      expectedCashMinor: 840000,
      cashSubmittedMinor: 800000,
      cashDiffMinor: -40000,
    });
    const x = await admin.get('/gas/reports/drivers?format=xlsx');
    expect(x.statusCode).toBe(200);
  });

  it('BR-22 thủ kho quản lý sổ bình nhưng không giải phóng cách ly khi chưa được duyệt; kế toán chỉ xem', async () => {
    const p = await cylinder12();
    await admin.ok('POST', '/admin/users', { username: 'thukho', fullName: 'Thủ kho', role: 'storekeeper', password: 'matkhau-thu-kho', pin: '1111', active: true });
    await admin.ok('POST', '/admin/users', { username: 'ketoan', fullName: 'Kế toán', role: 'accountant', password: 'matkhau-ke-toan', pin: '2222', active: true });
    const sk = await Client.login(env, 'thukho', 'matkhau-thu-kho');
    const acc = await Client.login(env, 'ketoan', 'matkhau-ke-toan');
    await sk.ok('POST', '/cylinders', { variantId: p.variantId, serials: 'K-1' });
    const k1 = (await sk.ok<any[]>('GET', '/cylinders'))[0];
    await sk.ok('POST', `/cylinders/${k1.id}`, { action: 'quarantine', note: 'Móp chân đế' });
    expect((await sk.post(`/cylinders/${k1.id}`, { action: 'release', note: 'Đã kiểm tra' })).statusCode).toBe(428);
    expect((await acc.post('/cylinders', { variantId: p.variantId, serials: 'K-2' })).statusCode).toBe(403);
    expect((await acc.get('/cylinders')).statusCode).toBe(200);
  });
});

describe('Đơn chờ giao và lãi gộp khi còn hàng chưa giao', () => {
  it('đơn đã nằm hết trên phiếu giao (vd. trong chuyến) không còn ở danh sách cần lập phiếu; lãi gộp không tính doanh thu hàng chưa giao', async () => {
    const p = await cylinder12();
    const c = await setupCustomer();
    await openShift(admin);
    const s1 = await deliveryOrder(c, p.unitId, 1000);
    const d1 = await singleDelivery(s1);
    await admin.ok('POST', `/deliveries/${d1.id}/confirm`, { safety: SAFE, receiverName: 'A', signed: true, items: [{ deliveryItemId: d1.items[0].id, deliveredQtyMilli: 1000 }] });
    const s2 = await deliveryOrder(c, p.unitId, 1000);
    await admin.ok('POST', '/trips', { date: today(), driverId: c.driver, saleIds: [s2] });
    const s3 = await deliveryOrder(c, p.unitId, 1000);
    const all = '&from=2000-01-01&to=2100-01-01&limit=50';
    const ids = async (mode: string) => ((await admin.ok<any>('GET', `/sales?delivery=${mode}${all}`)).items as any[]).map((x) => x.id).sort();
    expect(await ids('open')).toEqual([s2, s3].sort());
    expect(await ids('unplanned')).toEqual([s3]);
    // 3 bình x 420.000; mới giao 1 bình (giá vốn 330.000) => lãi gộp chỉ tính bình đã giao
    const sum = await admin.ok<any>('GET', `/reports/summary?from=${today()}&to=${today()}`);
    expect(sum).toMatchObject({ netMinor: 1_260_000, cogsMinor: 330_000, pendingDeliveryMinor: 840_000, grossProfitMinor: 90_000 });
    const dash = await admin.ok<any>('GET', '/reports/dashboard');
    expect(dash.today.grossProfitMinor).toBe(90_000);
    const byDay = await admin.ok<any[]>('GET', `/reports/revenue?from=${today()}&to=${today()}&groupBy=day`);
    expect(byDay[0].profitMinor).toBe(90_000);
  });
});
