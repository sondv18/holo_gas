// SPDX-License-Identifier: GPL-3.0-or-later
// Sổ bình theo số sê-ri và hạn kiểm định (BR-50, tùy chọn): nhập vỏ vào sổ, lọc vỏ quá hạn / sắp đến hạn,
// vỏ đang ở nhà khách nào, gia hạn kiểm định, cách ly, giải phóng, loại bỏ; lịch sử từng vỏ.
import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { api, errMsg } from '../lib/api.ts';
import { dateInputToMs, dt, localDate, msToDateInput } from '../lib/format.ts';
import { toast, useApp } from '../lib/store.ts';
import { t } from '../lib/i18n.ts';
import { Alert, Badge, Button, Card, Field, Input, Modal, PageHeader, Select, Table, Tabs, Textarea } from '../components/ui.tsx';

const STATUS: Record<string, { label: string; color: 'green' | 'blue' | 'amber' | 'slate' }> = {
  in_stock: { label: 'Trong kho', color: 'green' },
  at_customer: { label: 'Ở nhà khách', color: 'blue' },
  quarantine: { label: 'Cách ly', color: 'amber' },
  retired: { label: 'Đã loại bỏ', color: 'slate' },
};
const EVENT: Record<string, string> = {
  register: 'Nhập sổ',
  deliver: 'Giao cho khách',
  collect: 'Thu về',
  quarantine: 'Cách ly',
  release: 'Giải phóng cách ly',
  inspect: 'Gia hạn kiểm định',
  retire: 'Loại bỏ',
  edit: 'Sửa thông tin',
};

function InspectionBadge({ state }: { state: string }) {
  if (state === 'expired') return <Badge color="red">{t('Quá hạn kiểm định')}</Badge>;
  if (state === 'due_soon') return <Badge color="amber">{t('Sắp đến hạn')}</Badge>;
  if (state === 'none') return <span className="text-xs text-slate-400">{t('Chưa ghi hạn')}</span>;
  return <Badge color="green">{t('Còn hạn')}</Badge>;
}

export default function Cylinders() {
  const can = useApp((s) => s.can);
  const [tab, setTab] = useState<'attention' | 'all' | 'quarantine' | 'at_customer' | 'retired'>('attention');
  const [q, setQ] = useState('');
  const [variantId, setVariantId] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const summary = useQuery({ queryKey: ['cylinders', 'summary'], queryFn: () => api.get<any>('/cylinders/summary') });
  const variants = useQuery({ queryKey: ['shells', 'overview'], queryFn: () => api.get<any[]>('/shells') });
  const params = new URLSearchParams({ q, variantId });
  if (tab === 'attention') params.set('inspection', 'attention');
  else if (tab !== 'all') params.set('status', tab);
  const list = useQuery({ queryKey: ['cylinders', 'list', tab, q, variantId], queryFn: () => api.get<any[]>(`/cylinders?${params.toString()}`) });
  const rows = summary.data?.rows ?? [];
  return (
    <div>
      <PageHeader
        title={t('Sổ bình & kiểm định')}
        actions={
          can('cylinders.manage') && (
            <Button data-tour="cylinders-add" onClick={() => setAdding(true)}>
              <Plus size={16} /> {t('Nhập vỏ vào sổ')}
            </Button>
          )
        }
      >
        {t('Theo dõi từng vỏ theo số sê-ri: đang ở kho hay nhà khách nào, hạn kiểm định, cách ly. Không bắt buộc: cửa hàng chưa dùng thì bỏ qua trang này.')}
      </PageHeader>
      <div data-tour="cylinders-summary" className="mb-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {rows.length === 0 && !summary.isLoading && <Alert kind="info">{t('Chưa có vỏ nào trong sổ. Bấm Nhập vỏ vào sổ, dán danh sách số sê-ri (mỗi dòng một số) và hạn kiểm định.')}</Alert>}
        {rows.map((r: any) => (
          <Card key={r.variantId} title={r.productName}>
            <div className="grid grid-cols-3 gap-2 text-sm">
              <Mini label={t('Trong kho')} value={r.inStock} />
              <Mini label={t('Ở nhà khách')} value={r.atCustomer} />
              <Mini label={t('Cách ly')} value={r.quarantine} warn={r.quarantine > 0} />
              <Mini label={t('Quá hạn kiểm định')} value={r.expired} danger={r.expired > 0} />
              <Mini label={t('Sắp đến hạn ({n} ngày)', { n: summary.data?.warnDays ?? 0 })} value={r.dueSoon} warn={r.dueSoon > 0} />
              <Mini label={t('Quá hạn đang ở nhà khách')} value={r.expiredAtCustomer} danger={r.expiredAtCustomer > 0} />
            </div>
          </Card>
        ))}
      </div>
      <div data-tour="cylinders-tabs">
        <Tabs
          value={tab}
          onChange={setTab}
          items={[
            { value: 'attention', label: t('Cần kiểm định') },
            { value: 'all', label: t('Tất cả') },
            { value: 'at_customer', label: t('Ở nhà khách') },
            { value: 'quarantine', label: t('Cách ly') },
            { value: 'retired', label: t('Đã loại bỏ') },
          ]}
        />
      </div>
      <div className="mb-3 flex flex-wrap gap-2">
        <Input className="w-72" placeholder={t('Tìm số sê-ri, khách, điện thoại…')} value={q} onChange={(e) => setQ(e.target.value)} />
        <Select className="w-56" value={variantId} onChange={(e) => setVariantId(e.target.value)}>
          <option value="">{t('Tất cả loại bình')}</option>
          {(variants.data ?? []).map((v: any) => (
            <option key={v.variantId} value={v.variantId}>
              {v.productName}
            </option>
          ))}
        </Select>
      </div>
      <div data-tour="cylinders-list">
        <Table
          rows={list.data ?? []}
          rowKey={(r) => r.id}
          onRow={(r) => setOpen(r.id)}
          empty={tab === 'attention' ? t('Không có vỏ nào quá hạn hoặc sắp đến hạn kiểm định') : t('Không có vỏ nào')}
          columns={[
            { key: 's', header: t('Số sê-ri'), primary: true, render: (r) => <span className="font-mono">{r.serial}</span> },
            { key: 'p', header: t('Loại bình'), render: (r) => r.productName },
            { key: 'st', header: t('Trạng thái'), render: (r) => <Badge color={STATUS[r.status]?.color}>{t(STATUS[r.status]?.label ?? r.status)}</Badge> },
            { key: 'c', header: t('Khách đang giữ'), render: (r) => (r.customerName ? `${r.customerName}${r.customerPhone ? ` · ${r.customerPhone}` : ''}` : '') },
            { key: 'due', header: t('Hạn kiểm định'), render: (r) => localDate(r.inspectionDueAt) },
            { key: 'i', header: '', render: (r) => <InspectionBadge state={r.inspection} /> },
          ]}
        />
      </div>
      {adding && <RegisterDialog variants={variants.data ?? []} onClose={() => setAdding(false)} />}
      {open && <CylinderDialog id={open} onClose={() => setOpen(null)} />}
    </div>
  );
}

function Mini({ label, value, warn, danger }: { label: string; value: number; warn?: boolean; danger?: boolean }) {
  return (
    <div className="rounded-lg bg-slate-50 px-3 py-2">
      <div className="text-xs text-slate-500">{label}</div>
      <div className={`font-semibold tabular ${danger ? 'text-red-600' : warn ? 'text-amber-700' : ''}`}>{value}</div>
    </div>
  );
}

function RegisterDialog({ variants, onClose }: { variants: any[]; onClose: () => void }) {
  const qc = useQueryClient();
  const [variantId, setVariantId] = useState(variants[0]?.variantId ?? '');
  const [serials, setSerials] = useState('');
  const [due, setDue] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    try {
      const r = await api.post<any>('/cylinders', { variantId, serials, inspectionDueAt: dateInputToMs(due), note: note || null });
      toast(t('Đã nhập {n} vỏ vào sổ', { n: r.count }));
      void qc.invalidateQueries({ queryKey: ['cylinders'] });
      onClose();
    } catch (e) {
      toast(errMsg(e), 'error');
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal
      open
      onClose={onClose}
      title={t('Nhập vỏ vào sổ')}
      footer={
        <Button loading={busy} disabled={!variantId || !serials.trim()} onClick={() => void save()}>
          {t('Lưu')}
        </Button>
      }
    >
      <div className="space-y-3">
        {variants.length === 0 && <Alert kind="info">{t('Chưa có sản phẩm nào đánh dấu bình có vỏ. Vào Sản phẩm, bật ô Bình có vỏ phải thu hồi và nhập tiền cọc, giá vỏ.')}</Alert>}
        <Field label={t('Loại bình')}>
          <Select value={variantId} onChange={(e) => setVariantId(e.target.value)}>
            {variants.map((v) => (
              <option key={v.variantId} value={v.variantId}>
                {v.productName}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t('Số sê-ri')} hint={t('Mỗi dòng một số sê-ri (hoặc cách nhau dấu phẩy), tối đa 500 số mỗi lần')}>
          <Textarea rows={6} value={serials} onChange={(e) => setSerials(e.target.value)} />
        </Field>
        <Field label={t('Hạn kiểm định')} hint={t('Ghi theo ngày dập trên vỏ; bỏ trống nếu chưa rõ')}>
          <Input type="date" value={due} onChange={(e) => setDue(e.target.value)} />
        </Field>
        <Field label={t('Ghi chú')}>
          <Input value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
      </div>
    </Modal>
  );
}

function CylinderDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const qc = useQueryClient();
  const can = useApp((s) => s.can);
  const q = useQuery({ queryKey: ['cylinders', 'one', id], queryFn: () => api.get<any>(`/cylinders/${id}`) });
  const c = q.data;
  const [action, setAction] = useState<string | null>(null);
  const [due, setDue] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const start = (a: string) => {
    setAction(a);
    setNote('');
    setDue(a === 'inspect' ? '' : msToDateInput(c?.inspectionDueAt));
  };
  const submit = async () => {
    setBusy(true);
    try {
      await api.post(`/cylinders/${id}`, { action, inspectionDueAt: action === 'inspect' || action === 'edit' ? dateInputToMs(due) : undefined, note: note || null });
      toast(t('Đã cập nhật vỏ'));
      void qc.invalidateQueries({ queryKey: ['cylinders'] });
      setAction(null);
    } catch (e) {
      toast(errMsg(e), 'error');
    } finally {
      setBusy(false);
    }
  };
  const needNote = action === 'quarantine' || action === 'release' || action === 'retire';
  return (
    <Modal open size="lg" onClose={onClose} title={c ? t('Vỏ {serial}', { serial: c.serial }) : t('Sổ bình & kiểm định')}>
      {c && (
        <div className="space-y-3 text-sm">
          <div className="flex flex-wrap items-center gap-2">
            <Badge color={STATUS[c.status]?.color}>{t(STATUS[c.status]?.label ?? c.status)}</Badge>
            <InspectionBadge state={c.inspection} />
            <span>{c.productName}</span>
          </div>
          <div className="grid gap-1 md:grid-cols-2">
            <div>
              {t('Hạn kiểm định')}: <b>{localDate(c.inspectionDueAt)}</b>
            </div>
            <div>{c.customerName && `${t('Khách đang giữ')}: ${c.customerName} ${c.customerPhone ?? ''}`}</div>
            {c.note && <div className="md:col-span-2 text-slate-600">{c.note}</div>}
          </div>
          {can('cylinders.manage') && c.status !== 'retired' && !action && (
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="outline" onClick={() => start('inspect')}>
                {t('Gia hạn kiểm định')}
              </Button>
              {c.status === 'in_stock' && (
                <Button size="sm" variant="outline" onClick={() => start('quarantine')}>
                  {t('Cách ly')}
                </Button>
              )}
              {c.status === 'quarantine' && (
                <Button size="sm" variant="outline" onClick={() => start('release')}>
                  {t('Giải phóng cách ly')}
                </Button>
              )}
              {c.status !== 'at_customer' && (
                <Button size="sm" variant="ghost" onClick={() => start('retire')}>
                  {t('Loại bỏ vỏ')}
                </Button>
              )}
            </div>
          )}
          {action && (
            <div className="space-y-3 rounded-lg border border-sky-200 bg-sky-50 p-3">
              <div className="font-semibold">{t(EVENT[action] ?? action)}</div>
              {action === 'inspect' && (
                <Field label={t('Hạn kiểm định mới')}>
                  <Input type="date" value={due} onChange={(e) => setDue(e.target.value)} />
                </Field>
              )}
              <Field label={needNote ? (action === 'release' ? t('Kết quả kiểm tra *') : t('Lý do *')) : t('Ghi chú')}>
                <Input value={note} onChange={(e) => setNote(e.target.value)} />
              </Field>
              {action === 'release' && <div className="text-xs text-slate-600">{t('Giải phóng bình cách ly cần quyền hoặc quản lý nhập mã PIN duyệt.')}</div>}
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setAction(null)}>
                  {t('Bỏ qua')}
                </Button>
                <Button loading={busy} disabled={(needNote && note.trim().length < 3) || (action === 'inspect' && !due)} onClick={() => void submit()}>
                  {t('Lưu')}
                </Button>
              </div>
            </div>
          )}
          <div>
            <div className="mb-1 font-semibold">{t('Lịch sử vỏ')}</div>
            <Table
              rows={c.events}
              rowKey={(e: any) => `${e.createdAt}-${e.kind}`}
              columns={[
                { key: 'at', header: t('Thời gian'), render: (e: any) => dt(e.createdAt) },
                { key: 'k', header: t('Nghiệp vụ'), primary: true, render: (e: any) => t(EVENT[e.kind] ?? e.kind) },
                { key: 'c', header: t('Khách / phiếu'), render: (e: any) => [e.customerName, e.docNo].filter(Boolean).join(' · ') },
                { key: 'd', header: t('Hạn kiểm định'), render: (e: any) => (e.inspectionDueAt ? localDate(e.inspectionDueAt) : '') },
                { key: 'n', header: t('Ghi chú'), render: (e: any) => <span className="text-xs">{[e.note, e.createdBy].filter(Boolean).join(' · ')}</span> },
              ]}
            />
          </div>
        </div>
      )}
    </Modal>
  );
}
