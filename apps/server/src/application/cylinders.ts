// SPDX-License-Identifier: GPL-3.0-or-later
// Sổ bình theo số sê-ri và hạn kiểm định (BR-50, tùy chọn). Đây là sổ phụ: số bình đầy / vỏ rỗng / cách ly
// của cửa hàng vẫn tính từ tồn kho và sổ vỏ (shell_movements); sổ sê-ri cho biết vỏ nào đang ở đâu, hạn kiểm định khi nào.
import { inspectionState, parseSerials, type CylinderUpdateInput } from '@gas/shared';
import type { Row } from '../db/database.ts';
import { permOrApproval, requirePerm, type Actor, type AppContext } from '../core/context.ts';
import { badRequest, conflict, notFound } from '../core/errors.ts';
import { uuidv7 } from '../core/ids.ts';
import { returnableVariant } from './shells.ts';
import { inspectionConfig } from './settings.ts';

export type CylinderStatus = 'in_stock' | 'at_customer' | 'quarantine' | 'retired';
type EventKind = 'register' | 'deliver' | 'collect' | 'quarantine' | 'release' | 'inspect' | 'retire' | 'edit';

function addEvent(
  ctx: AppContext,
  actor: Actor,
  cylinderId: string,
  kind: EventKind,
  e: { from?: string | null; to?: string | null; customerId?: string | null; deliveryId?: string | null; inspectionDueAt?: number | null; note?: string | null } = {},
) {
  ctx.db.run(
    `INSERT INTO cylinder_events(id, cylinder_id, kind, from_status, to_status, customer_id, delivery_id, inspection_due_at, note, created_by, created_at)
     VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
    uuidv7(),
    cylinderId,
    kind,
    e.from ?? null,
    e.to ?? null,
    e.customerId ?? null,
    e.deliveryId ?? null,
    e.inspectionDueAt ?? null,
    e.note ?? null,
    actor.userId,
    ctx.now(),
  );
}

function dto(ctx: AppContext, r: Row, warnDays: number) {
  return {
    id: r.id as string,
    serial: r.serial as string,
    variantId: r.variant_id as string,
    productName: r.product_name as string,
    status: r.status as CylinderStatus,
    customerId: r.customer_id as string | null,
    customerName: r.customer_name as string | null,
    customerPhone: r.customer_phone as string | null,
    inspectionDueAt: r.inspection_due_at as number | null,
    inspection: inspectionState(r.inspection_due_at as number | null, ctx.now(), warnDays),
    note: r.note as string | null,
    updatedAt: r.updated_at as number,
  };
}

const SELECT = `SELECT cy.*, p.name AS product_name, c.name AS customer_name, c.phone AS customer_phone
  FROM cylinders cy JOIN product_variants v ON v.id = cy.variant_id JOIN products p ON p.id = v.product_id LEFT JOIN customers c ON c.id = cy.customer_id`;

/** Nhập vỏ vào sổ theo danh sách số sê-ri (mỗi dòng một số). Số đã có trong sổ bị báo lại, không ghi đè. */
export function registerCylinders(ctx: AppContext, actor: Actor, input: { variantId: string; serials: string; inspectionDueAt?: number | null; note?: string | null }) {
  requirePerm(actor, 'cylinders.manage');
  const { serials, duplicates } = parseSerials(input.serials);
  if (!serials.length) throw badRequest('Nhập ít nhất một số sê-ri');
  if (duplicates.length) throw badRequest(`Số sê-ri bị nhập trùng: ${duplicates.slice(0, 10).join(', ')}`);
  if (serials.length > 500) throw badRequest('Mỗi lần nhập tối đa 500 số sê-ri');
  if (serials.some((s) => s.length > 40)) throw badRequest('Số sê-ri dài tối đa 40 ký tự');
  return ctx.db.tx(() => {
    returnableVariant(ctx, input.variantId);
    const exists = serials.filter((s) => ctx.db.get('SELECT 1 FROM cylinders WHERE store_id = ? AND serial = ?', ctx.storeId(), s));
    if (exists.length) throw conflict('SERIAL_EXISTS', `Số sê-ri đã có trong sổ: ${exists.slice(0, 10).join(', ')}`);
    const now = ctx.now();
    for (const serial of serials) {
      const id = uuidv7();
      ctx.db.run(
        `INSERT INTO cylinders(id, store_id, variant_id, serial, inspection_due_at, status, note, created_at, updated_at) VALUES (?,?,?,?,?,'in_stock',?,?,?)`,
        id,
        ctx.storeId(),
        input.variantId,
        serial,
        input.inspectionDueAt ?? null,
        input.note ?? null,
        now,
        now,
      );
      addEvent(ctx, actor, id, 'register', { to: 'in_stock', inspectionDueAt: input.inspectionDueAt ?? null, note: input.note ?? null });
    }
    ctx.audit(actor, 'cylinder.register', 'variant', input.variantId, { count: serials.length, inspectionDueAt: input.inspectionDueAt ?? null });
    return { count: serials.length };
  });
}

export function listCylinders(
  ctx: AppContext,
  opts: { q?: string; status?: string; variantId?: string; customerId?: string; inspection?: 'expired' | 'due_soon' | 'attention' } = {},
) {
  const { warnDays } = inspectionConfig(ctx);
  const where = ['cy.store_id = ?'];
  const params: any[] = [ctx.storeId()];
  if (opts.status) {
    where.push('cy.status = ?');
    params.push(opts.status);
  } else where.push("cy.status <> 'retired'");
  if (opts.variantId) {
    where.push('cy.variant_id = ?');
    params.push(opts.variantId);
  }
  if (opts.customerId) {
    where.push('cy.customer_id = ?');
    params.push(opts.customerId);
  }
  const now = ctx.now();
  const soon = now + warnDays * 86_400_000;
  if (opts.inspection === 'expired') {
    where.push('cy.inspection_due_at IS NOT NULL AND cy.inspection_due_at <= ?');
    params.push(now);
  } else if (opts.inspection === 'due_soon') {
    where.push('cy.inspection_due_at > ? AND cy.inspection_due_at < ?');
    params.push(now, soon);
  } else if (opts.inspection === 'attention') {
    where.push('cy.inspection_due_at IS NOT NULL AND cy.inspection_due_at < ?');
    params.push(soon);
  }
  if (opts.q?.trim()) {
    const like = `%${opts.q.trim()}%`;
    where.push('(cy.serial LIKE ? OR c.name LIKE ? OR c.phone LIKE ?)');
    params.push(like, like, like);
  }
  return ctx.db
    .all<Row>(`${SELECT} WHERE ${where.join(' AND ')} ORDER BY cy.inspection_due_at IS NULL, cy.inspection_due_at, cy.serial LIMIT 1000`, ...params)
    .map((r) => dto(ctx, r, warnDays));
}

export function getCylinder(ctx: AppContext, id: string) {
  const { warnDays } = inspectionConfig(ctx);
  const r = ctx.db.get<Row>(`${SELECT} WHERE cy.id = ? AND cy.store_id = ?`, id, ctx.storeId());
  if (!r) throw notFound('Vỏ bình');
  const events = ctx.db
    .all<Row>(
      `SELECT e.*, u.full_name, c.name AS customer_name, d.doc_no FROM cylinder_events e JOIN users u ON u.id = e.created_by
       LEFT JOIN customers c ON c.id = e.customer_id LEFT JOIN deliveries d ON d.id = e.delivery_id
       WHERE e.cylinder_id = ? ORDER BY e.created_at DESC, e.id DESC LIMIT 200`,
      id,
    )
    .map((e) => ({
      kind: e.kind as EventKind,
      fromStatus: e.from_status as string | null,
      toStatus: e.to_status as string | null,
      customerName: e.customer_name as string | null,
      docNo: e.doc_no as string | null,
      inspectionDueAt: e.inspection_due_at as number | null,
      note: e.note as string | null,
      createdBy: e.full_name as string,
      createdAt: e.created_at as number,
    }));
  return { ...dto(ctx, r, warnDays), events };
}

/** Cập nhật một vỏ: gia hạn kiểm định, cách ly, giải phóng (cần quyền hoặc duyệt), loại bỏ, sửa ghi chú. */
export function updateCylinder(ctx: AppContext, actor: Actor, id: string, input: CylinderUpdateInput, approvalToken?: string | null) {
  requirePerm(actor, 'cylinders.manage');
  return ctx.db.tx(() => {
    const c = ctx.db.get<Row>('SELECT * FROM cylinders WHERE id = ? AND store_id = ?', id, ctx.storeId());
    if (!c) throw notFound('Vỏ bình');
    if (c.status === 'retired' && input.action !== 'edit') throw conflict('CYLINDER_RETIRED', 'Vỏ đã loại bỏ');
    let status = c.status as CylinderStatus;
    let due = c.inspection_due_at as number | null;
    let approver: string | null = null;
    if (input.action === 'inspect') {
      if (!input.inspectionDueAt) throw badRequest('Nhập hạn kiểm định mới');
      if (input.inspectionDueAt <= ctx.now()) throw badRequest('Hạn kiểm định mới phải sau thời điểm hiện tại');
      due = input.inspectionDueAt;
    } else if (input.action === 'quarantine') {
      if (status === 'quarantine') throw conflict('CYLINDER_QUARANTINED', 'Vỏ đang cách ly');
      if (status === 'at_customer') throw badRequest('Vỏ đang ở nhà khách: thu về rồi mới cách ly');
      if (!input.note?.trim()) throw badRequest('Cách ly bình cần ghi lý do');
      status = 'quarantine';
    } else if (input.action === 'release') {
      if (status !== 'quarantine') throw badRequest('Vỏ không ở khu cách ly');
      if (!input.note?.trim()) throw badRequest('Giải phóng bình cách ly cần ghi kết quả kiểm tra');
      approver = permOrApproval(ctx, actor, 'quarantine.release', approvalToken, 'Cần quản lý duyệt để giải phóng bình cách ly');
      status = 'in_stock';
    } else if (input.action === 'retire') {
      if (status === 'at_customer') throw badRequest('Vỏ đang ở nhà khách: thu về rồi mới loại bỏ');
      if (!input.note?.trim()) throw badRequest('Loại bỏ vỏ cần ghi lý do');
      status = 'retired';
    } else if (input.inspectionDueAt !== undefined) due = input.inspectionDueAt;
    ctx.db.run('UPDATE cylinders SET status = ?, inspection_due_at = ?, note = COALESCE(?, note), updated_at = ? WHERE id = ?', status, due, input.note ?? null, ctx.now(), id);
    addEvent(ctx, actor, id, input.action, { from: c.status, to: status, inspectionDueAt: due, note: input.note ?? null, customerId: c.customer_id });
    ctx.audit(actor, `cylinder.${input.action}`, 'cylinder', id, { serial: c.serial, from: c.status, to: status, inspectionDueAt: due, note: input.note ?? null }, approver);
    return getCylinder(ctx, id);
  });
}

/**
 * Ghi số sê-ri trên phiếu giao (BR-50): bình đầy giao đi phải có trong sổ, đang ở kho, đúng loại bình,
 * không quá số bình giao; quá hạn kiểm định thì bị chặn (khi bật cài đặt). Vỏ thu về phải có trong sổ;
 * đánh dấu cách ly thì vào khu cách ly. Trả về danh sách sê-ri đã ghi để in phiếu.
 */
export function applyDeliverySerials(
  ctx: AppContext,
  actor: Actor,
  d: { id: string; customerId: string },
  limits: { out: Map<string, number>; collected: Map<string, number>; quarantined: Map<string, number> },
  serialsOut: string[],
  serialsIn: { serial: string; quarantine: boolean }[],
) {
  if (!serialsOut.length && !serialsIn.length) return;
  const { block } = inspectionConfig(ctx);
  const now = ctx.now();
  const norm = (s: string) => s.trim().toUpperCase();
  const all = [...serialsOut.map(norm), ...serialsIn.map((s) => norm(s.serial))];
  if (new Set(all).size !== all.length) throw badRequest('Một số sê-ri chỉ ghi một lần trên phiếu giao');
  const find = (serial: string) => {
    const r = ctx.db.get<Row>('SELECT cy.*, p.name AS product_name FROM cylinders cy JOIN product_variants v ON v.id = cy.variant_id JOIN products p ON p.id = v.product_id WHERE cy.store_id = ? AND cy.serial = ?', ctx.storeId(), serial);
    if (!r) throw badRequest(`Số sê-ri ${serial} chưa có trong sổ bình`);
    return r;
  };
  const outCount = new Map<string, number>();
  for (const raw of serialsOut) {
    const serial = norm(raw);
    const c = find(serial);
    if (c.status !== 'in_stock') throw badRequest(`Vỏ ${serial} không ở trong kho (đang ${c.status === 'at_customer' ? 'ở nhà khách' : c.status === 'quarantine' ? 'cách ly' : 'loại bỏ'})`);
    const n = (outCount.get(c.variant_id) ?? 0) + 1;
    if (n > (limits.out.get(c.variant_id) ?? 0)) throw badRequest(`Số sê-ri ${c.product_name} giao đi nhiều hơn số bình đã giao`);
    outCount.set(c.variant_id, n);
    if (block && c.inspection_due_at !== null && (c.inspection_due_at as number) <= now) {
      throw conflict('INSPECTION_EXPIRED', `Vỏ ${serial} đã quá hạn kiểm định, không được giao cho khách`);
    }
    ctx.db.run("UPDATE cylinders SET status = 'at_customer', customer_id = ?, updated_at = ? WHERE id = ?", d.customerId, now, c.id);
    addEvent(ctx, actor, c.id, 'deliver', { from: c.status, to: 'at_customer', customerId: d.customerId, deliveryId: d.id });
  }
  const inCount = new Map<string, number>();
  const qCount = new Map<string, number>();
  for (const s of serialsIn) {
    const serial = norm(s.serial);
    const c = find(serial);
    if (c.status !== 'at_customer') throw badRequest(`Vỏ ${serial} không ghi nhận đang ở nhà khách`);
    const n = (inCount.get(c.variant_id) ?? 0) + 1;
    if (n > (limits.collected.get(c.variant_id) ?? 0)) throw badRequest(`Số sê-ri ${c.product_name} thu về nhiều hơn số vỏ đã thu`);
    inCount.set(c.variant_id, n);
    if (s.quarantine) {
      const q = (qCount.get(c.variant_id) ?? 0) + 1;
      if (q > (limits.quarantined.get(c.variant_id) ?? 0)) throw badRequest(`Số sê-ri ${c.product_name} đánh dấu cách ly nhiều hơn số vỏ cách ly đã thu`);
      qCount.set(c.variant_id, q);
    }
    const to: CylinderStatus = s.quarantine ? 'quarantine' : 'in_stock';
    ctx.db.run('UPDATE cylinders SET status = ?, customer_id = NULL, updated_at = ? WHERE id = ?', to, now, c.id);
    addEvent(ctx, actor, c.id, 'collect', { from: 'at_customer', to, customerId: c.customer_id, deliveryId: d.id });
  }
}

/** Số sê-ri đã ghi trên một phiếu giao. */
export function deliverySerials(ctx: AppContext, deliveryId: string) {
  return ctx.db
    .all<Row>(
      `SELECT e.kind, e.to_status, cy.serial, p.name FROM cylinder_events e JOIN cylinders cy ON cy.id = e.cylinder_id
       JOIN product_variants v ON v.id = cy.variant_id JOIN products p ON p.id = v.product_id
       WHERE e.delivery_id = ? AND e.kind IN ('deliver','collect') ORDER BY e.kind, cy.serial`,
      deliveryId,
    )
    .map((r) => ({ direction: r.kind === 'deliver' ? ('out' as const) : ('in' as const), serial: r.serial as string, productName: r.name as string, quarantine: r.to_status === 'quarantine' }));
}

/** Tóm tắt sổ bình: số vỏ theo trạng thái, quá hạn / sắp đến hạn kiểm định (theo trạng thái), cho bảng điều khiển và báo cáo. */
export function cylinderSummary(ctx: AppContext) {
  const { warnDays } = inspectionConfig(ctx);
  const now = ctx.now();
  const soon = now + warnDays * 86_400_000;
  const rows = ctx.db.all<Row>(
    `SELECT cy.variant_id, p.name, cy.status, COUNT(*) AS n,
       SUM(CASE WHEN cy.inspection_due_at IS NOT NULL AND cy.inspection_due_at <= ? THEN 1 ELSE 0 END) AS expired,
       SUM(CASE WHEN cy.inspection_due_at > ? AND cy.inspection_due_at < ? THEN 1 ELSE 0 END) AS due_soon
     FROM cylinders cy JOIN product_variants v ON v.id = cy.variant_id JOIN products p ON p.id = v.product_id
     WHERE cy.store_id = ? AND cy.status <> 'retired' GROUP BY cy.variant_id, cy.status ORDER BY p.name`,
    now,
    now,
    soon,
    ctx.storeId(),
  );
  const byVariant = new Map<string, { variantId: string; productName: string; inStock: number; atCustomer: number; quarantine: number; expired: number; dueSoon: number; expiredAtCustomer: number }>();
  for (const r of rows) {
    const v =
      byVariant.get(r.variant_id) ??
      byVariant.set(r.variant_id, { variantId: r.variant_id, productName: r.name, inStock: 0, atCustomer: 0, quarantine: 0, expired: 0, dueSoon: 0, expiredAtCustomer: 0 }).get(r.variant_id)!;
    if (r.status === 'in_stock') v.inStock += r.n;
    if (r.status === 'at_customer') {
      v.atCustomer += r.n;
      v.expiredAtCustomer += r.expired;
    }
    if (r.status === 'quarantine') v.quarantine += r.n;
    v.expired += r.expired;
    v.dueSoon += r.due_soon;
  }
  return { warnDays, rows: [...byVariant.values()] };
}
