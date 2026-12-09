import { createClient } from '@/lib/supabase/server';
import { RESERVED_SLOT_CODES } from '@/constants/slots';
export { RESERVED_SLOT_CODES };

export interface PalletSummarySlot {
  location_id: string;
  location_code: string;
  zone_type: string;
  stored_pallet_count: number;
  physical_pallet_count?: number;
  max_stack_count?: number;
  is_double_stack?: boolean;
  slot_status: string;
  batch_list: string | null;
  pallet_list: string | null;
}

export interface PalletItem {
  id: string;
  batch_no: string;
  pallet_no: string;
  status: string;
  stack_count?: number;
  operator_name: string;
  notes: string | null;
  created_at: string;
  updated_at: string;
  locations?: {
    code: string;
  } | null;
  clients?: {
    name: string;
    code: string;
  } | null;
}

export interface PalletStorageStats {
  totalSlots: number;
  occupiedSlots: number;
  emptySlots: number;
  reservedSlots?: number;
  occupancyRate: number;
  storedPalletCount: number;
  doubleStackCount?: number;
  dailyStorageRate: number;
  monthlyEstimatedBilling: number;
}

export async function getWarehousePalletSummary(aisle?: number): Promise<{ data: PalletSummarySlot[]; error: string | null }> {
  try {
    const supabase = await createClient();
    let q = (supabase as any)
      .from('v_warehouse_summary')
      .select('*')
      .order('location_code', { ascending: true });

    if (aisle) {
      q = q.like('location_code', `${aisle}-%`);
    }

    const { data, error } = await q;
    if (error) {
      return { data: [], error: error.message };
    }
    // CJ 표준 768 슬롯(1-L-01-FLOOR ~ 3-R-32-C)만 엄격히 필터링 (일반 WMS 로케이션 LOC-* 제외)
    const cjSlots = (data || [])
      .filter((s: PalletSummarySlot) =>
        /^[1-3]-[LR]-[0-9]{2}-(FLOOR|[ABC])$/.test(s.location_code)
      )
      .map((s: PalletSummarySlot) => {
        if (RESERVED_SLOT_CODES.has(s.location_code) || s.batch_list?.includes('RESERVED')) {
          return {
            ...s,
            slot_status: '예약',
            batch_list: 'RESERVED',
            pallet_list: '예약',
          };
        }
        return s;
      });
    return { data: cjSlots, error: null };
  } catch (err: unknown) {
    return { data: [], error: err instanceof Error ? err.message : 'Unknown error' };
  }
}

export async function getPalletList(params?: {
  search?: string;
  batch?: string;
  status?: string;
  page?: number;
  limit?: number;
}): Promise<{ data: PalletItem[]; totalCount: number; error: string | null }> {
  try {
    const supabase = await createClient();
    const page = params?.page || 1;
    const limit = params?.limit || 50;
    const from = (page - 1) * limit;
    const to = from + limit - 1;

    const buildQuery = (includeStack: boolean) => {
      let q = (supabase as any)
        .from('pallets')
        .select(
          includeStack
            ? 'id, batch_no, pallet_no, status, stack_count, operator_name, notes, created_at, updated_at, locations(code), clients(name, code)'
            : 'id, batch_no, pallet_no, status, operator_name, notes, created_at, updated_at, locations(code), clients(name, code)',
          { count: 'exact' }
        );

      if (params?.status && params.status !== 'ALL') {
        q = q.eq('status', params.status);
      } else {
        q = q.eq('status', 'STORED');
      }

      if (params?.batch) {
        q = q.ilike('batch_no', `%${params.batch.trim()}%`);
      }

      if (params?.search) {
        const s = params.search.trim();
        q = q.or(`batch_no.ilike.%${s}%,pallet_no.ilike.%${s}%,operator_name.ilike.%${s}%`);
      }

      return q.order('updated_at', { ascending: false }).range(from, to);
    };

    let { data, count, error } = await buildQuery(true);
    if (error && (error.code === '42703' || /stack_count/i.test(error.message || ''))) {
      const retry = await buildQuery(false);
      data = retry.data;
      count = retry.count;
      error = retry.error;
    }

    if (error) {
      return { data: [], totalCount: 0, error: error.message };
    }
    return { data: data || [], totalCount: count || 0, error: null };
  } catch (err: unknown) {
    return { data: [], totalCount: 0, error: err instanceof Error ? err.message : 'Unknown error' };
  }
}

export async function getPalletStorageStats(dailyRate = 0.85): Promise<PalletStorageStats> {
  const { data: slots } = await getWarehousePalletSummary();
  const totalSlots = slots.length || 768;
  const reservedSlots = slots.filter((s) => s.slot_status === '예약').length;
  const occupiedSlots = slots.filter((s) => s.slot_status === '보관중' || s.stored_pallet_count > 0).length;
  const emptySlots = Math.max(0, totalSlots - occupiedSlots - reservedSlots);
  const occupancyRate = totalSlots > 0 ? parseFloat(((occupiedSlots / totalSlots) * 100).toFixed(1)) : 0;
  
  // Total physical pallets for 3PL billing (Double Stack = 2PLT, exclude reserved slots)
  const activeStoredSlots = slots.filter((s) => s.slot_status !== '예약');
  const doubleStackCount = activeStoredSlots.filter(
    (s) => Boolean(s.is_double_stack || (Number(s.max_stack_count) || 0) >= 2)
  ).length;
  const storedPalletCount = activeStoredSlots.reduce(
    (acc, s) => acc + (Number(s.physical_pallet_count ?? s.stored_pallet_count) || 0),
    0
  );
  const monthlyEstimatedBilling = parseFloat((storedPalletCount * dailyRate * 30).toFixed(2));

  return {
    totalSlots,
    occupiedSlots,
    emptySlots,
    reservedSlots,
    occupancyRate,
    storedPalletCount,
    doubleStackCount,
    dailyStorageRate: dailyRate,
    monthlyEstimatedBilling,
  };
}
