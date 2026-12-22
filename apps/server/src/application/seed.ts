// SPDX-License-Identifier: GPL-3.0-or-later
// Dữ liệu mẫu để dùng thử (chọn trong wizard). Toàn bộ hàng mẫu có tiền tố mã "DEMO"; tên khách, NCC đều là tên giả.
import type { Row } from '../db/database.ts';
import type { AppContext } from '../core/context.ts';
import { loadActor } from './auth.ts';
import { businessDate, compactToDate } from '@gas/shared';
import { saveRoute, saveSite, saveDriver, saveVehicle } from './gas.ts';
import { saveSchedule } from './schedules.ts';
import { customerShellAction, shellStockAction } from './shells.ts';
import { registerCylinders } from './cylinders.ts';
import { saveCategory, saveProduct } from './catalog.ts';
import { confirmReceipt, saveReceipt } from './inventory.ts';
import { saveCustomer, saveSupplier } from './partners.ts';

interface U {
  u: string;
  /** hệ số so với đơn vị gốc (số thực, sẽ x1000) */
  f: number;
  retail: number;
  vp?: number;
  đl?: number;
}

export function seedSampleData(ctx: AppContext, adminId: string): void {
  const actor = loadActor(ctx, adminId, 'seed')!;
  const unit = (name: string) => ctx.db.get<Row>('SELECT id FROM units WHERE name = ?', name)!.id as string;
  const cat = {
    home: saveCategory(ctx, actor, null, { name: 'Gas dân dụng', active: true }),
    ind: saveCategory(ctx, actor, null, { name: 'Gas công nghiệp', active: true }),
    acc: saveCategory(ctx, actor, null, { name: 'Phụ kiện bếp gas', active: true }),
  };
  const P = (
    sku: string,
    name: string,
    categoryId: string,
    units: U[],
    shell?: { deposit: number; price: number; kind: 'household' | 'industrial' | 'mini'; grams: number },
  ) =>
    saveProduct(ctx, actor, null, {
      sku,
      name,
      categoryId,
      trackInventory: true,
      active: true,
      returnable: !!shell,
      shellDepositMinor: shell?.deposit ?? 0,
      shellPriceMinor: shell?.price ?? 0,
      cylKind: shell?.kind ?? null,
      netWeightG: shell?.grams ?? null,
      units: units.map((x) => ({
        unitId: unit(x.u),
        factorMilli: Math.round(x.f * 1000),
        isBase: x.f === 1,
        retailPriceMinor: x.retail,
        businessPriceMinor: x.vp ?? null,
        dealerPriceMinor: x.đl ?? null,
        barcodes: [],
        active: true,
      })),
    });
  // Tên sản phẩm mẫu không dùng thương hiệu thật; giá chỉ để minh họa.
  const ids: Record<string, string> = {};
  ids.g12 = P('DEMO01', 'Gas bình 12 kg (mẫu)', cat.home, [{ u: 'Bình', f: 1, retail: 420000, vp: 400000, đl: 370000 }], { deposit: 300000, price: 450000, kind: 'household', grams: 12000 });
  ids.g45 = P('DEMO02', 'Gas bình 45 kg (mẫu)', cat.ind, [{ u: 'Bình', f: 1, retail: 1550000, vp: 1500000, đl: 1420000 }], { deposit: 1000000, price: 1500000, kind: 'industrial', grams: 45000 });
  ids.g6 = P('DEMO03', 'Gas bình mini 6 kg (mẫu)', cat.home, [{ u: 'Bình', f: 1, retail: 230000, vp: 220000, đl: 200000 }], { deposit: 200000, price: 300000, kind: 'mini', grams: 6000 });
  ids.valve = P('DEMO04', 'Van điều áp ngắt gas tự động (mẫu)', cat.acc, [{ u: 'Cái', f: 1, retail: 180000, vp: 170000, đl: 150000 }]);
  ids.hose = P('DEMO05', 'Dây dẫn gas lõi thép (mẫu)', cat.acc, [{ u: 'Mét', f: 1, retail: 25000, vp: 23000, đl: 20000 }]);
  ids.can = P('DEMO06', 'Lon gas mini bếp du lịch (mẫu)', cat.acc, [
    { u: 'Cái', f: 1, retail: 30000, vp: 28000, đl: 25000 },
    { u: 'Hộp', f: 4, retail: 110000, vp: 105000, đl: 96000 },
  ]);

  const sup = saveSupplier(ctx, actor, null, { name: 'Trạm chiết nạp gas (mẫu)', phone: '0900000001', address: null, note: 'Dữ liệu mẫu', active: true });
  const group = (code: string) => ctx.db.get<Row>('SELECT id FROM customer_groups WHERE code = ?', code)!.id as string;
  const cty = saveCustomer(ctx, actor, null, {
    name: 'Nhà hàng Hương Quê (mẫu)',
    phone: '0911111111',
    groupId: group('VP'),
    creditLimitMinor: 20000000,
    paymentTermDays: 30,
    address: 'Số 10 đường mẫu, phường mẫu',
    taxCode: null,
    note: 'Công nợ tháng',
    active: true,
  });
  const hoa = saveCustomer(ctx, actor, null, {
    name: 'Chị Hoa (mẫu)',
    phone: '0922222222',
    groupId: group('LE'),
    creditLimitMinor: 1000000,
    paymentTermDays: 0,
    address: 'Hẻm mẫu, phường mẫu',
    taxCode: null,
    note: 'Thu tiền khi giao',
    active: true,
  });
  const quan = saveCustomer(ctx, actor, null, { name: 'Quán cơm Bình Minh (mẫu)', phone: '0933333333', groupId: group('VP'), creditLimitMinor: 5000000, paymentTermDays: 7, address: null, taxCode: null, note: null, active: true });
  saveCustomer(ctx, actor, null, { name: 'Đại lý cấp 2 Phú Lợi (mẫu)', phone: '0944444444', groupId: group('DL'), creditLimitMinor: 50000000, paymentTermDays: 15, address: 'Huyện mẫu', taxCode: null, note: null, active: true });

  const v1 = saveVehicle(ctx, actor, null, { plate: '59X-000.01', name: 'Xe ba gác máy', capacityNote: '15 bình 12 kg, chằng buộc đứng', active: true });
  const v2 = saveVehicle(ctx, actor, null, { plate: '51C-000.02', name: 'Xe tải nhỏ 1 tấn', capacityNote: '40 bình 12 kg hoặc 12 bình 45 kg', active: true });
  const d1 = saveDriver(ctx, actor, null, { name: 'Tài xế Hùng (mẫu)', phone: '0955555555', active: true });
  const d2 = saveDriver(ctx, actor, null, { name: 'Tài xế Phúc (mẫu)', phone: '0966666666', active: true });
  const t1 = saveRoute(ctx, actor, null, { name: 'Tuyến 1 - phường mẫu (mẫu)', driverId: d1, vehicleId: v1, note: 'Giao trong ngày theo điện thoại', active: true });
  const t2 = saveRoute(ctx, actor, null, { name: 'Tuyến 2 - khu công nghiệp (mẫu)', driverId: d2, vehicleId: v2, note: null, active: true });

  const s1 = saveSite(ctx, actor, null, {
    customerId: cty,
    name: 'Bếp nhà hàng (mẫu)',
    address: 'Số 10 đường mẫu, phường mẫu',
    contactName: 'Anh Bếp trưởng',
    contactPhone: '0911111111',
    distanceKmMilli: 2500,
    routeId: t1,
    routeSeq: 1,
    status: 'active',
    note: 'Giao trước 9 giờ, đặt bình ở khu để bình ngoài trời',
  });
  const s2 = saveSite(ctx, actor, null, {
    customerId: cty,
    name: 'Bếp ăn tập thể xưởng (mẫu)',
    address: 'Lô B3 khu công nghiệp mẫu',
    contactName: 'Chị Quản lý bếp',
    contactPhone: '0977777777',
    distanceKmMilli: 12000,
    routeId: t2,
    routeSeq: 1,
    status: 'active',
    note: null,
  });
  const s3 = saveSite(ctx, actor, null, {
    customerId: hoa,
    name: 'Nhà chị Hoa (mẫu)',
    address: 'Số 5 hẻm mẫu, phường mẫu',
    contactName: 'Chị Hoa',
    contactPhone: '0922222222',
    distanceKmMilli: 1500,
    routeId: t1,
    routeSeq: 2,
    status: 'active',
    note: null,
  });
  saveSite(ctx, actor, null, { customerId: quan, name: 'Quán cơm Bình Minh (mẫu)', address: 'Chợ mẫu, phường mẫu', contactName: null, contactPhone: null, distanceKmMilli: 3000, routeId: t1, routeSeq: 3, status: 'active', note: null });

  const unitOf = (productId: string, name = '') =>
    ctx.db.get<Row>(
      `SELECT pu.id FROM product_units pu JOIN product_variants v ON v.id = pu.variant_id JOIN units u ON u.id = pu.unit_id WHERE v.product_id = ? AND ${name ? 'u.name = ?' : 'pu.is_base = 1'}`,
      productId,
      ...(name ? [name] : []),
    )!.id as string;
  const variantOf = (productId: string) => ctx.db.get<Row>('SELECT id FROM product_variants WHERE product_id = ?', productId)!.id as string;
  const r1 = saveReceipt(ctx, actor, null, {
    supplierId: sup,
    note: 'Tồn đầu kỳ (dữ liệu mẫu)',
    items: [
      { productUnitId: unitOf(ids.g12), qtyMilli: 120000, unitCostMinor: 330000 },
      { productUnitId: unitOf(ids.g45), qtyMilli: 30000, unitCostMinor: 1250000 },
      { productUnitId: unitOf(ids.g6), qtyMilli: 40000, unitCostMinor: 175000 },
      { productUnitId: unitOf(ids.valve), qtyMilli: 30000, unitCostMinor: 110000 },
      { productUnitId: unitOf(ids.hose), qtyMilli: 100000, unitCostMinor: 14000 },
      { productUnitId: unitOf(ids.can), qtyMilli: 96000, unitCostMinor: 19000 },
  ],
  });
  confirmReceipt(ctx, actor, r1);
  // Vỏ rỗng đầu kỳ trong kho và vỏ khách đang giữ (đầu kỳ)
  shellStockAction(ctx, actor, { variantId: variantOf(ids.g12), kind: 'purchase', qty: 40, broken: false, note: 'Vỏ rỗng đầu kỳ (dữ liệu mẫu)' });
  shellStockAction(ctx, actor, { variantId: variantOf(ids.g45), kind: 'purchase', qty: 10, broken: false, note: 'Vỏ rỗng đầu kỳ (dữ liệu mẫu)' });
  shellStockAction(ctx, actor, { variantId: variantOf(ids.g12), kind: 'quarantine', from: 'empty', qty: 1, broken: false, note: 'Vỏ móp chân đế, chờ trả trạm (dữ liệu mẫu)' });
  customerShellAction(ctx, actor, cty, { variantId: variantOf(ids.g45), kind: 'adjust', qty: 4, note: 'Vỏ khách giữ đầu kỳ (dữ liệu mẫu)' }, 'seed-shell-cty-45', null);
  customerShellAction(ctx, actor, cty, { variantId: variantOf(ids.g12), kind: 'adjust', qty: 2, note: 'Vỏ khách giữ đầu kỳ (dữ liệu mẫu)' }, 'seed-shell-cty-12', null);
  customerShellAction(ctx, actor, hoa, { variantId: variantOf(ids.g12), kind: 'adjust', qty: 1, note: 'Vỏ khách giữ đầu kỳ (dữ liệu mẫu)' }, 'seed-shell-hoa-12', null);
  // Sổ bình theo số sê-ri (tùy chọn): vài vỏ mẫu, một vỏ quá hạn kiểm định, một vỏ sắp đến hạn
  const now = ctx.now();
  const year = 365 * 86_400_000;
  registerCylinders(ctx, actor, { variantId: variantOf(ids.g12), serials: 'MAU-12-0001\nMAU-12-0002\nMAU-12-0003\nMAU-12-0004', inspectionDueAt: now + 3 * year, note: 'Dữ liệu mẫu' });
  registerCylinders(ctx, actor, { variantId: variantOf(ids.g12), serials: 'MAU-12-0005', inspectionDueAt: now + 20 * 86_400_000, note: 'Dữ liệu mẫu' });
  registerCylinders(ctx, actor, { variantId: variantOf(ids.g12), serials: 'MAU-12-0006', inspectionDueAt: now - 10 * 86_400_000, note: 'Dữ liệu mẫu' });
  registerCylinders(ctx, actor, { variantId: variantOf(ids.g45), serials: 'MAU-45-0001\nMAU-45-0002', inspectionDueAt: now + 2 * year, note: 'Dữ liệu mẫu' });

  const today = compactToDate(businessDate(ctx.now(), ctx.tz()));
  saveSchedule(ctx, actor, null, { siteId: s1, productUnitId: unitOf(ids.g45), qtyMilli: 1000, mode: 'weekly', intervalDays: 7, weekdays: 0b0100010, startDate: today, active: true, note: 'Thứ 2 và thứ 5' });
  saveSchedule(ctx, actor, null, { siteId: s2, productUnitId: unitOf(ids.g45), qtyMilli: 2000, mode: 'interval', intervalDays: 3, weekdays: 0, startDate: today, active: true, note: null });
  saveSchedule(ctx, actor, null, { siteId: s3, productUnitId: unitOf(ids.g12), qtyMilli: 1000, mode: 'interval', intervalDays: 30, weekdays: 0, startDate: today, active: true, note: 'Khách hay gọi khi hết, lịch chỉ để nhắc' });
}
