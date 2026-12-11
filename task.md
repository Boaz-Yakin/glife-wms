# 프로젝트 작업 목록 (Task Tracker)

> [!NOTE]
> AI 에이전트는 작업 착수 시 `[/]`(진행중)로 표시하고, 완료 시 `[x]`(완료)로 업데이트합니다.

---

## 📌 Phase 0: 기획 & 설계 (Design-First)
- [x] 0.1 제품 기획서 확정 (`docs/01_PRD.md` - 현장 WMS_APP 및 역할별 분기)
- [x] 0.2 아키텍처 결정 확정 (`docs/02_ADR.md` - ADR-001 ~ ADR-007)
- [x] 0.3 초기 핵심 기능 TRD 작성 (`docs/03_TRD.md` - TRD-001 재고 조사/실사 모듈)
- [x] 0.4 UI/UX 디자인 시스템 가이드 보완 (`docs/04_UI_GUIDE.md` - 현장 인스펙션 컴포넌트)
- [x] 0.5 바코드 시스템 표준 규격 및 연동 설계서 확정 (`docs/Glife WMS Barcode System.md`)
- [x] 0.6 구글 시트(glifeinfo) vs Supabase DB 일관성 및 충돌 분석 완료 (`docs/issues/01_google_sheets_vs_supabase_consistency_analysis.md`)

---

## 🏗️ Phase 1: 기반 아키텍처 & DB 셋업
- [x] 1.1 Supabase(PostgreSQL) DDL 스크립트 작성 및 마이그레이션 적용 (**9개 핵심 테이블**: stores, users, locations, items, inventory, orders, order_items, `inventory_adjustments`, `cycle_count_requests`)
  - locations 신표준 좌표 체계 적용 (Zone·Aisle·Bay·Level[A/B/C/D]·Bin), 바코드 형식: `LOC-A0105B01`
  - users.role: `'ADMIN'`, `'INSPECTOR'`, `'PICKER'`, `'STORE'` (4종)
  - RLS 정책 적용 (inventory_adjustments: INSPECTOR/ADMIN INSERT만 허용)
  - Realtime 구독 활성화 (cycle_count_requests 테이블)
  - `adjust_inventory_stock()` PostgreSQL RPC 함수 등록
- [x] 1.2 프로젝트 디렉토리 뼈대 생성 (`src/components`, `src/services`, `src/types`, `src/app/(inventory)`)
- [x] 1.3 DB 클라이언트 및 기본 서비스 레이어 (`services/inventory.service.ts`)
- [x] 1.4 전역 바코드 이벤트 리스너(HID 링스캐너) 및 사운드/햅틱 피드백 셋업

---

## 🔍 Phase 2: [우선 착수] 현장 재고 조사/실사 모듈 (`/inventory`)
- [x] 2.1 [F-07] 바코드 퀵 조회 뷰어 `/inventory/lookup` (로케이션 스캔 ➔ 품목 리스트 / 상품 스캔 ➔ 로케이션 목록)
- [x] 2.2 [F-09] 실사 큐 화면 `/inventory/queue` (URGENT 긴급/NORMAL 정기 목록, Realtime 배너 연동)
- [x] 2.3 [F-09] 재고 실사(Cycle Count) UI `/inventory/count` (One-Tap 전산 일치, 인라인 퀵 증감 패드 `[-10]/[-1]/[+1]/[+10]`)
- [x] 2.4 [F-09] 재고 오차 보정 API 및 PostgreSQL 단일 트랜잭션 (원장 갱신 + 감사 로그 기록)
- [x] 2.5 [F-08] 로케이션 간 재고 이동 `/inventory/transfer` (Bin-to-Bin Transfer)
- [x] 2.6 [F-09] 피킹 결품(`CMD-SKIP`) 자동 연동 긴급 실사 큐 조회 및 완료 처리

---

## ⚡ Phase 3: No-Click 초고속 피킹 러너 (`/picking/run`)
- [x] 3.1 [F-01] 송장/주문 목록 조회 및 피킹 작업 시작
- [x] 3.2 [F-02/F-03] S-Shape 최단 동선 정렬 및 Cold Chain 게이트
- [x] 3.3 [F-04/F-05] No-Click 바코드 연속 스캔 및 3대 명령 바코드(`SKIP`/`UNDO`/`DONE`)
- [x] 3.4 [F-06] 실시간 오디오/진동 피드백 및 결과 안내

---

## 🛡️ Phase 4: QA, 현장 하드웨어 연동 및 안정성 검증
- [x] 4.1 아키텍처 규칙 검증 통과 (`scripts/validate-arch.ps1` 실행)
- [ ] 4.2 핑거 링 스캐너 연속 스캔 및 50ms 이내 반응성 검증
- [x] 4.3 동시 실사/피킹 시 마이너스 재고 차단 원자성 검증
- [x] 4.4 오프라인 서비스 워커 캐싱 및 IndexedDB 큐 테스트

---

## 🏬 Phase 5: web-app 3PL 멀티테넌트 매장 관리 (Store Master)
- [x] 5.1 `stores` 테이블 스키마 확장 (`client_id` FK, `is_active`, `phone`, `contact_person`, `note`, `(client_id, store_no)` 복합 유니크 마이그레이션 적용)
- [x] 5.2 `stores.service.ts` 서비스 레이어 및 주문 참조 검사 (`checkStoreOrderCount`) 구현
- [x] 5.3 Server Actions (`createStoreAction`, `updateStoreAction`, `toggleStoreStatusAction`, `deleteStoreAction`) 안전 처리 구현
- [x] 5.4 매장 UI 컴포넌트 (`StoresTable`, `StoreFormDialog`, `StoreDeleteDialog`) 및 `/master/stores` 페이지 구현
- [x] 5.5 AppSidebar `Master Data` 하위 메뉴에 `Stores` 연동 및 프로덕션 빌드 검증 완료

---

## 🔐 Phase 6: web-app Google OTP (TOTP) 무과금 2단계 인증 구현
- [x] 6.1 `docs/web-app/03_TRD.md`에 전화번호+비밀번호 + Google OTP (TOTP) 설계 반영
- [x] 6.2 `src/lib/supabase/middleware.ts`에 AAL2 다중인증 검증 및 라우팅 가드 적용
- [x] 6.3 `src/app/(auth)/login/page.tsx`에 2단계 Google OTP 인증 UI 및 챌린지 로직 구현
- [x] 6.4 `src/app/(dashboard)/settings/security/page.tsx`에 QR 코드 스캔 기반 Google OTP 등록/해제 관리 UI 구현
- [x] 6.5 `src/components/AppSidebar.tsx` 메뉴 연동 및 전체 빌드 검증

---

## 👤 Phase 7: web-app 내 계정 정보(My Account Profile & Password) 수정 기능
- [x] 7.1 Server Actions (`getMyProfileAction`, `updateMyProfileAction`, `updateMyPasswordAction`) 구현
- [x] 7.2 `/settings/profile` 페이지 및 프로필/비밀번호 변경 UI 컴포넌트 구현
- [x] 7.3 `TopHeader` 상단 계정 정보 프로필 바로가기 및 `AppSidebar` 내 메뉴 연동
- [x] 7.4 전체 프로덕션 빌드 검증
## 📦 Phase 8: Items Master 한글 필드 완전 제거 및 RLS 보안 강화 (방안 1 적용)
- [x] 8.1 Supabase `items` 테이블에서 `name_kr`, `desc_kr` 컬럼 완전 영구 삭제 (`DROP COLUMN`)
- [x] 8.2 RLS 무한 재귀 영구 방지용 `is_admin()`, `get_my_role()` `SECURITY DEFINER` 함수 마이그레이션 적용
- [x] 8.3 `web-app` 서비스, 타입 (`database.ts`, `supabase.ts`), 액션, UI 폼 (`ItemFormDialog`), CSV 템플릿 정리 완료
- [x] 8.4 Next.js Turbopack 프로덕션 빌드 검증 완료

---

## 🚀 Phase 9: web-app 대시보드 고도화 Phase 2 (LogistiX Flow™ & 공정 품질 관제탑)
- [x] 9.1 `dashboard.service.ts`에 `getLogistixFlowMetrics()` 서비스 함수 및 프로세스별 SLA 지표 집계 로직 구축 (Dock-to-Stock 리드타임, CMD-SKIP 회피율 연계 가이드 피킹 정확도 %, 순환실사 장부 일치율 %)
- [x] 9.2 `DockToStockGauge.tsx` 반원형(180도) SVG 속도계 게이지 컴포넌트 개발 (목표 30분 마커, 진행도 색상 코딩, 실시간 수치 표출)
- [x] 9.3 `ProcessQualityCard.tsx` 5대 엔드투엔드 공정 카드 컴포넌트 개발 (Receiving, Place Smart, Guided Picking, Packing QC, Cycle Count 정확도 및 실시간 SLA 뱃지)
- [x] 9.4 `LogistixFlowPanel.tsx` 통합 관제탑 패널 컴포넌트 개발 및 실시간 연결 상태 표시
- [x] 9.5 `WarehouseSelector.tsx` 멀티 창고(전체 센터, 김포 메인센터, 용인 저온센터) 셀렉터 개발 및 URL SearchParams 동기화
- [x] 9.6 `src/app/(dashboard)/dashboard/page.tsx` 메인 대시보드 페이지에 통합 연동 및 Turbopack 프로덕션 빌드 검증 완료

---

## 💡 Phase 10: web-app 대시보드 고도화 Phase 3 (Inventory Intelligence & Tabbed Navigation)
- [x] 10.1 `dashboard.service.ts`에 `getInventoryIntelligenceData()` 순수 실데이터 쿼리 함수 구축 (Dead Stock 60일 분석, 안전재고 미달 Smart Reorder 큐, 고회전 품목 Dynamic Slotting 전진 배치)
- [x] 10.2 `DashboardTabNav.tsx` 대시보드 상단 세그먼트 탭 네비게이션 구현 (`Operations` / `Inventory Intelligence` / `2D Layout Map`) 및 URL SearchParams 연동
- [x] 10.3 `DeadStockCard.tsx` 체화 재고 지표 요약 및 비유동 자산 목록 카드 구현
- [x] 10.4 `SmartReorderQueue.tsx` 결품 방지 자동 보충 제안 및 1-Click PO 생성 카드 구현
- [x] 10.5 `DynamicSlottingCard.tsx` 보관 온도 불일치 및 피킹 동선 최적화 슬로팅 제안 카드 구현
- [x] 10.6 `src/app/(dashboard)/dashboard/page.tsx`에 탭별 분기 렌더링 통합 및 Turbopack 프로덕션 빌드 검증 완료

---

## 🗺️ Phase 11: web-app 대시보드 고도화 Phase 4 (2D Digital Warehouse Layout Map & Rack Elevation)
- [x] 11.1 `dashboard.service.ts`에 `getWarehouseMapData()` 실데이터 쿼리 함수 구축 (표준 바코드 좌표 `LOC-Zone(1)Aisle(2)Bay(2)Level(1)Bin(2)` 파싱, 베이별 점유율 및 S자 피킹 동선 좌표 계산)
- [x] 11.2 `WarehouseMapViewer.tsx` 2D 디지털 플로어 플랜 뷰어 컴포넌트 개발 (입고 하역장, 통로별 랙 베이, 냉장 챔버 구역, 출하 패킹장, S-Shape 피킹 동선 토글 및 점유율 히트맵 범례)
- [x] 11.3 `RackElevationView.tsx` 4단 수직 랙 입면도(Elevation View) 다이얼로그 개발 (Level A 골든존 뱃지, 빈 슬롯/실제 SKU 정보, 수량 및 재고 가치 표출)
- [x] 11.4 `warehouse-layout.actions.ts` 표준 창고 좌표 생성 및 초기화 Server Action 개발 (데이터 부재 시 원클릭 표준 레이아웃 생성 지원)
- [x] 11.5 `dashboard/page.tsx` 3번째 탭(`2D Layout Map`)에 통합 연동 및 Turbopack 프로덕션 빌드 검증 완료

---

## 📝 Phase 12: web-app 주문 상세(Order Details) 편집 및 라인 아이템 관리
- [x] 12.1 `03_TRD.md` 설계 문서 및 `task.md` 갱신
- [x] 12.2 `orders.service.ts`에 주문 일자, 품목 수정/추가/삭제 및 마스터 상품 검색 서비스 함수 개발
- [x] 12.3 `orders/actions.ts` Server Action 개발 및 캐시 무효화(`revalidatePath`) 연동
- [x] 12.4 `OrderDetailsDialog.tsx` UI 고도화 (Order Date 수정, 품목별 UOM/단가/수량 인라인 편집, 실시간 합계 계산, 품목 삭제 및 신규 품목 검색/추가)
- [x] 12.5 빌드 검증 및 QA 테스트 완료

---

## 🧾 Phase 13: web-app 인보이스 발행일(Invoice Date) 분리 관리
- [x] 13.1 `/grill-me` 설계 인터뷰 및 `docs/web-app/03_TRD.md` §6.3 반영
- [x] 13.2 `lib/date.ts` NY 기준 날짜 변환/검증 헬퍼 (`toAtlantaDateString`, `validateInvoiceDate`)
- [x] 13.3 `orders.service.ts#updateOrder` `invoiceDate` 지원 + 쓰기 전 서버 검증 (invoice_date ≥ order_date)
- [x] 13.4 `OrderDetailsDialog.tsx` Invoice Date 카드 (Not set 표시, ✕ 초기화, 인라인 검증, 발행 후 수정 확인창)
- [x] 13.5 TypeScript 검사 통과
- [x] 13.6 브라우저 수동 QA (설정/초기화/주문일 충돌 차단/발행 주문 확인창)

---

## 💰 Phase 14: web-app 주문 품목 UOM 변경에 따른 단가 연동 및 목록/상세 합계 일치화
- [x] 14.1 `lib/pricing.ts`의 `getOrderItemEffectivePrice()`에서 주문 품목 UOM 우선 참조 버그 수정 및 `orderItem.price` fallback 보완
- [x] 14.2 `services/orders.service.ts`의 `getOrders()` 총액 계산 로직을 확정 단가(`item.price`) 최우선 사용으로 통일
- [x] 14.3 `OrderDetailsDialog.tsx`의 `handleUomChange()`에서 UOM별 단가 추천 매핑 정확도 보정
- [x] 14.4 `ORD-20261015-KCVM` 주문 데이터 검증 ($787.16 ➔ $915.60 상세와 100% 일치) 및 Turbopack 프로덕션 빌드 검증 완료
- [x] 14.5 `OrderDetailsDialog.tsx` & `orders.service.ts`에 G-manager 피킹 수량(`picked_qty`) 우선 연동 및 0개 피킹(미출고/결품) 시각적 표시 지원

---

## 🏭 Phase 15: web-app 창고 로케이션 구조 동적 설정 및 120개 로케이션(Zone A/F 10-Bay 3-Level) 개편
- [x] 15.1 창고 표준 구조 재구성: Zone A(상온 1 aisle × 10 bays × 3 tiers × 2 bins = 60), Zone F(냉동 1 aisle × 10 bays × 3 tiers × 2 bins = 60), 총 120개 로케이션 DB 마이그레이션 및 샘플 재고 분산 적재 완료
- [x] 15.2 `warehouse-layout.actions.ts`에 동적 창고 구조 조회(`getWarehouseStructureConfigAction`) 및 적용(`applyWarehouseStructureAction`) 서버 액션 개발
- [x] 15.3 대화형 창고 구조 설정 모달(`WarehouseStructureModal.tsx`) 개발 (Aisles, Bays, Levels, Bins 자유 설정 및 120개 원클릭 프리셋 지원)
- [x] 15.4 `WarehouseMapViewer.tsx` 2D 디지털 플로어 뷰어 10개 Bay 5열 반응형 그리드 최적화 및 구조 설정 버튼 연동
- [x] 15.5 `LocationsTable.tsx` 로케이션 마스터 페이지에 "Configure Structure" 액션 버튼 마운트
- [x] 15.6 `dashboard.service.ts` 동적 층수 감지 및 랙 점유율 계산 로직 고도화 완료
- [x] 15.7 2D 레이아웃 맵 랙 입면도(`RackElevationView`)에서 특정 Bin 슬롯 클릭 시 상품 검색 및 수량 직접 배정/수정/비우기 기능 개발 (`BinAssignModal.tsx`, `bin-inventory.actions.ts`)

---

## 🗑️ Phase 16: web-app 특정 주문 삭제 기능 (Order Deletion)
- [x] 16.1 `docs/web-app/03_TRD.md` §6.4 주문 삭제 설계 및 안전 정책 반영
- [x] 16.2 `orders.service.ts#deleteOrder` 서비스 로직 구현 (주문 유효성 검사, `order_items` 및 `orders` 연계 삭제)
- [x] 16.3 `orders/actions.ts#deleteOrderAction` Server Action 구현 및 캐시 무효화(`revalidatePath`)
- [x] 16.4 `OrdersTable.tsx` 각 행 삭제 버튼(Trash2) 및 확인 모달(Dialog) 연동, sonner 토스트 피드백
- [x] 16.5 `OrderDetailsDialog.tsx` 모달 Footer에 'Delete Order' 액션 및 2차 확인 모달 추가
- [x] 16.6 Next.js Turbopack 빌드(`npm run build`) 및 아키텍처 규칙 검증 통과

---

## 🧾 Phase 17: web-app 주문 다중 인보이스 번호(Grocery, General, Frozen) 조회 및 UI 고도화
- [x] 17.1 `services/orders.service.ts`의 `OrderData` 인터페이스에 `category_invoices` 필드 추가 및 주문 검색 필터(`search`)에 `invoice_number` 검색 지원 추가
- [x] 17.2 `OrdersTable.tsx`의 `Invoice No.` 컬럼에 다중 인보이스 뱃지(`+N`) 및 카테고리별 툴팁(Tooltip) 조회 연동
- [x] 17.3 `OrderDetailsDialog.tsx` 상단 요약 카드에 카테고리별 인보이스(Grocery, General, Frozen) 개별 뱃지 칩 표시 연동
- [x] 17.4 TypeScript 정적 검증(`tsc --noEmit`), Next.js Turbopack 프로덕션 빌드 및 아키텍처 규칙 검증 통과

---

## 🔄 Phase 18: WMS 주문 상태(Order Status) G-manager 실무 표준 통일
- [x] 18.1 `types/database.ts`에 G-manager 표준 상태(`PACKED`, `INVOICED`, `SHIPPED`) 추가
- [x] 18.2 `OrdersTable.tsx` 필터 드롭다운을 실데이터 기준 6대 표준 상태(`Pending`, `Picking`, `Packed`, `Invoiced`, `Shipped`, `Canceled`)로 전면 개편 및 뱃지 색상/라벨 매핑 확장
- [x] 18.3 `OrderDetailsDialog.tsx`의 `statusBadgeVariants`에 6대 표준 상태 뱃지 매핑 완료
- [x] 18.4 `services/dashboard.service.ts` 대시보드 KPI 쿼리(출고량, 피킹 완료율 등)에서 실제 상태(`SHIPPED`, `PACKED`, `INVOICED`)가 포함되도록 통계 쿼리 확장
- [x] 18.5 TypeScript 타입 검증 및 Next.js Turbopack 빌드 검증 완료

---

## 🏢 Phase 19: 주문 화주사(Client) 데이터 정합성 보정 (23건 ➔ 24건 일치화)
- [x] 19.1 WMS vs G-manager 주문 수 불일치 원인 분석 (WMS의 Active Client `Food Depot` 필터링 및 `Cosmetics Co` 소속 주문 1건 확인)
- [x] 19.2 식품 품목 주문 `ORD-20261014-W78H`의 `client_id`를 `Cosmetics Co`에서 `Food Depot`(`9df4f04d-b4be-4256-bfa5-aa48c4fd5d13`)으로 업데이트
- [x] 19.3 WMS `Food Depot` 기준 주문 24건 및 DB 전체 24건 100% 일치 확인 완료

---

## 📄 Phase 20: web-app 주문 관리(Orders) 페이지네이션 및 페이지당 표시 개수 컨트롤 구현
- [x] 20.1 `(dashboard)/orders/page.tsx`에 `limit` 쿼리 파라미터 지원 및 기본 표시 개수를 50개(`limit = 50`)로 확장 (초기 24건 전체 및 SHIPPED 주문 즉시 노출)
- [x] 20.2 `OrdersTable.tsx`에 `currentPage`, `pageSize` 프로퍼티 연동 및 하단 페이지네이션 UI 구현 (Showing X to Y of Z orders, 페이지당 20/50/100/200개 선택 드롭다운, 이전/다음/첫/마지막/페이지번호 이동 버튼)
- [x] 20.3 TypeScript 정적 검증(`tsc --noEmit`), Next.js Turbopack 프로덕션 빌드(`npm run build`) 및 아키텍처 규칙 검증 통과 완료

---

## 🏬 Phase 21: web-app 특정 주문 화주사(Client) 수정 기능 구현
- [x] 21.1 `docs/web-app/03_TRD.md` §6.5 주문 화주사 변경(Client Reassignment) 설계 반영
- [x] 21.2 `services/orders.service.ts`: `OrderData`에 `client` 조인 추가, `UpdateOrderPayload.clientId` 인터페이스 확장 및 `updateOrder` 서비스에 `orders.client_id` 원자적 갱신 로직 구현
- [x] 21.3 `(dashboard)/orders/page.tsx`: `getClients()` 연동하여 화주사 마스터 목록 조회 및 `OrdersTable`에 주입
- [x] 21.4 `OrdersTable.tsx`: 테이블에 `Client` 컬럼(화주사명, 코드) 추가 및 `OrderDetailsDialog`로 `clients` 목록 전달
- [x] 21.5 `OrderDetailsDialog.tsx`: 상단 요약 카드에 `Client` 카드 배치, 화주사 `Select` 드롭다운 제공, 변경 감지(`isClientChanged`, `Modified` 뱃지, `isDirty` 연동) 및 `Save Changes` 클릭 시 주문 일자/품목과 함께 일괄 저장 연동
- [x] 21.6 `OrderDetailsDialog.tsx` Client 카드 드롭다운 트리거에 UUID 대신 화주사 이름(`Food Depot`, `Cosmetics Co` 등)이 명확히 표시되도록 `SelectValue` 렌더링 보정
- [x] 21.7 TypeScript 정적 검증(`tsc --noEmit`), Next.js Turbopack 프로덕션 빌드(`npm run build`) 및 아키텍처 규칙 검증 통과 완료

---

## 🏷️ Phase 22: web-app 주문 상태(Order Status) 변경 기능 구현
- [x] 22.1 `docs/web-app/03_TRD.md` §6.6 주문 상태 변경(Order Status Update) 설계 반영 (지원 상태: `PENDING`, `PICKING`, `PACKED`, `INVOICED`, `SHIPPED`, `CANCELED`)
- [x] 22.2 `services/orders.service.ts`: `updateOrderStatus(orderId, status)` 단독 상태 변경 서비스 구현 및 `updateOrder(payload)`에 `status` 헤더 갱신 지원 추가 (DB 제약조건 및 유효 상태 검증)
- [x] 22.3 `(dashboard)/orders/actions.ts`: `updateOrderStatusAction(orderId, status)` Server Action 추가 (`/orders`, `/dashboard` 캐시 재검증 포함)
- [x] 22.4 `OrdersTable.tsx`: 테이블의 Status 컬럼은 고정된 뱃지(Read-Only)로 명확히 표시하여 실수 방지 및 안정성 확보
- [x] 22.5 `OrderDetailsDialog.tsx`: 다이얼로그 헤더의 기존 정적 뱃지를 상태 선택 `<Select>` 드롭다운으로 교체, `isStatusChanged` 감지 시 `Modified` 표시 및 `isDirty` / `Save Changes` 통합 저장 연동
- [x] 22.6 TypeScript 정적 검증, Next.js Turbopack 프로덕션 빌드(`npm run build`) 및 아키텍처 규칙 검증 통과 완료

---

## 🏷️ Phase 23: web-app 선반 랙 실물 라벨 인쇄(Shelf Rack Labels) 규격 구현
- [x] 23.1 선반 랙 공식 물리적 라벨 규격(100mm × 45mm, 단별 컬러 밴드, 44pt 시각적 계층화) 컴포넌트(`ShelfRackLabelCard`) 구현
- [x] 23.2 4대 단(Level) 컬러 밴드(A단 초록, B단 노랑/골드, C단 파랑, D단 보라) 및 구역(Zone A 상온, Zone F 냉동) 뱃지 스타일링 반영
- [x] 23.3 브라우저 인쇄 CSS 및 `@page` 설정에 `-webkit-print-color-adjust: exact` 적용하여 컬러 밴드 색상 누락 방지 및 롤 라벨지(100×45mm), A4(2열 그리드), Letter(2열 그리드) 완벽 호환
- [x] 23.4 DB 등록 로케이션 일괄 불러오기(`initialDbCodes`), 4단 컬러 밴드 샘플, Zone A/F 원클릭 프리셋 지원
- [x] 23.5 TypeScript 정적 검증, Next.js Turbopack 프로덕션 빌드(`npm run build`) 및 아키텍처 규칙 검증 통과 완료

---

## 📱 Phase 24: web-app 선반 랙 2D QR 코드 라벨 시스템 및 영문화 통합
- [x] 24.1 `qrcode.react` 라이브러리 도입 및 고해상도 벡터 SVG(`QRCodeSVG`) 기반 2D QR 코드 라벨 렌더링 구현
- [x] 24.2 라벨 심볼로지 선택 기능 구현 (`symbology: "qr" | "barcode"`, 기본값: `qr` 2D QR 코드)
- [x] 24.3 100mm × 45mm 실물 규격 최적화: 좌측 휴먼 리더블 좌표계(구역/통로/베이/단/빈 44pt 시각적 계층화) + 우측 34mm 고정밀 정방형 QR 코드 + 우측 7.5mm 단별 컬러 밴드(초록/골드/파랑/보라) 배치
- [x] 24.4 브라우저 인쇄 미리보기에서 배경 그래픽 옵션 해제 시에도 컬러 밴드가 인쇄되도록 SVG `<rect>` 벡터 처리
- [x] 24.5 프로젝트 전역 언어 영문화(English Unified) 원칙 적용 및 US Letter(8.5" × 11") 10라벨/시트 절단선 가이드 통합
- [x] 24.6 Next.js Turbopack 프로덕션 빌드(`npm run build`) 및 아키텍처 규칙 검증 통과 완료

---

## ⚡ Phase 25: 선반 랙 2D QR 코드 지그재그(Staggered / Anti-Crossfire) 배치 및 LEVEL 용어 통일
- [x] 25.1 용어 전면 통일: 기존 `Tier` 용어를 글로벌 물류창고 표준인 `Level`로 전체 교체 (`LEVEL A/B/C/D`, `Level A • Bin 01` 등)
- [x] 25.2 오스캔 방지(Anti-Crossfire) 지그재그(Staggered) 교차 배치 구현:
  - **Level A (1단/바닥)**: 좌측 좌표계/뱃지, 우측 정방형 QR 코드 + 하단 간이 로케이션 코드(`01-05-A`)
  - **Level B (2단/골든존)**: 좌측 정방형 QR 코드 + 하단 간이 로케이션 코드(`01-05-B`), 우측 좌표계/뱃지
  - **Level C (3단/상단)**: 좌측 좌표계/뱃지, 우측 정방형 QR 코드 + 하단 간이 로케이션 코드(`01-05-C`)
  - **Level D (4단/최상단)**: 좌측 정방형 QR 코드 + 하단 간이 로케이션 코드(`01-05-D`), 우측 좌표계/뱃지
- [x] 25.3 QR 코드 정렬 모드 컨트롤러 구현 (`⚡ Zig-Zag (Staggered)`, `➡️ All Right`, `⬅️ All Left`)
- [x] 25.4 Next.js Turbopack 프로덕션 빌드(`npm run build`) 및 아키텍처 규칙 검증 통과 완료

---

## ↕ Phase 26: 선반 랙 2D QR 코드 상하 지그재그(Vertical Top ↔ Bottom) 교차 배치 구현
- [x] 26.1 상하 지그재그(Vertical Zig-Zag) 레이아웃 엔진 구현:
  - **Level A / C (홀수단)**: QR 코드를 **상단(TOP)**에 고정(24mm 벡터 QR) + 하단에 녹색 계열 간이 로케이션 태그(`01-05-A` + `▲ TOP QR`) 배치, 좌측 좌표계 하단 집중
  - **Level B / D (짝수단)**: 상단에 황색 계열 간이 로케이션 태그(`01-05-B` + `▼ BTM QR`) + QR 코드를 **하단(BOTTOM)**에 고정, 좌측 좌표계 상단 집중
- [x] 26.2 가로 선반 빔(Shelf Rack Beam) 라벨 연속 부착 시 수평 스캐너 레이저/카메라 오스캔(Crossfire) 완전 차단
- [x] 26.3 다채널 정렬 모드 컨트롤러 확장 (`↕ Top ↔ Bottom (Vertical Zig-Zag • 기본값)`, `↔ Left ↔ Right (Horizontal)`, `⤡ Diagonal (Corner)`)
- [x] 26.4 Next.js Turbopack 프로덕션 빌드(`npm run build`) 및 아키텍처 규칙 검증 통과 완료

---

## 📐 Phase 27: 바코드/QR 라벨 카드 세로 길이 컴팩트(Compact Beam Fit) 최적화
- [x] 27.1 선반 랙 빔 규격에 맞춘 컴팩트 세로 길이 축소 (기존 45mm → **30mm 컴팩트 기본값**, 35mm 미디엄, 45mm 풀사이즈 동적 지원)
- [x] 27.2 100mm × 30mm 슬림 폼팩터 내 요소 정밀 재배치:
  - 우측 6.5mm 수직 Level 컬러 밴드(A 초록 / B 골드 / C 파랑 / D 보라, SVG 벡터)
  - 28mm 정밀 2D QR 코드 컬럼: 상단(Level A/C) ↔ 하단(Level B/D) 상하 지그재그 유지, `01-05-A` 간이 태그 및 `▲ TOP` / `▼ BTM` 미니 뱃지 일체형 배치
  - 좌측 좌표계 계층 구조: 통로/베이(15pt bold) + 단/빈(27pt black mono) + 기계 판독용 로케이션 코드(`LOC-A0105B01`) 및 뱃지 완벽 압축
- [x] 27.3 라벨 높이 선택 UI(`CardHeight`: `30mm Compact • Default`, `35mm Medium`, `45mm Full Size`) 및 US Letter 시트 인쇄 효율 60% 향상 (장당 10개 → **16개 출력**)
- [x] 27.4 Next.js Turbopack 프로덕션 빌드(`npm run build`), 브라우저 비주얼 검증 및 아키텍처 규칙 검증 통과 완료

---

## 📏 Phase 28: 바코드/QR 라벨 카드 가로 길이 컴팩트(Compact Width 65mm / 60mm) 최적화
- [x] 28.1 랙 빔 공간 절약형 컴팩트 가로 너비 구현:
  - 세로 길이는 안정적인 가독성을 위해 표준 `45mm` 유지
  - 가로 너비를 기존 100mm(4")에서 **`65mm Compact Width (2.5")` 기본값**으로 전면 최적화
  - 가로 너비 동적 선택기(`CardWidth`: `60mm Slim`, `65mm Compact • 기본값`, `75mm Medium`, `100mm Full Width`) 구현
- [x] 28.2 65mm 컴팩트 너비 내 시각 요소 정밀 압축:
  - 좌측 좌표계: 상단 통로/베이(14pt mono bold) + 하단 30pt 대형 단/빈(B01) 수직 스택으로 좁은 너비에서 가독성 극대화
  - 우측 25.5mm 2D QR 코드 컬럼: 상하 지그재그(Top ↔ Bottom) 및 미니 태그 일체형 유지
  - 우측 5.5mm Level 컬러 밴드: SVG 벡터 100% 보존
## 📷 Phase 29: mobile-app 스마트폰 내장 카메라 바코드/2D QR 스캐너 연동
- [x] 29.1 `html5-qrcode` 기반 모바일 웹 전용 고성능 카메라 스캐너 컴포넌트(`CameraBarcodeScanner.tsx`) 구현:
  - 2D QR 코드, Code 128, UPC/EAN 등 물류창고 바코드 멀티 포맷 지원
  - 플래시/손전등(Torch) 토글 및 전면/후면 카메라 전환 지원
  - 스캔 레이저 뷰파인더 애니메이션 및 스캔 시 사운드/진동 피드백(`feedback.normal()`) 연동
- [x] 29.2 피킹 러너(`/picking/run`) 상단 헤더에 `Camera` 스캔 버튼 연동 (로케이션 QR 및 품목 바코드 연속 인식)
- [x] 29.3 재고 실사 및 조회(`/inventory/lookup`) 메인 카드에 `Start Phone Camera Scan` 전면 배치 및 수동 입력 폴백 지원
- [x] 29.4 로케이션 간 재고 이동(`/inventory/transfer`) 헤더에 `Camera` 스캔 버튼 연동 (출발지 로케이션 ➔ 품목 ➔ 도착지 로케이션 연속 스캔)
- [x] 29.5 `mobile-app` ESLint(`npm run lint`) 및 Next.js Turbopack 프로덕션 빌드(`npm run build`) 무결점 통과 완료

---

## 🔢 Phase 30: mobile-app Lookup 및 Queue 실사(Count) 진입 버튼 보강
- [x] 30.1 `(inventory)/lookup/page.tsx`: 바코드 스캔 결과 카드에 스캔 대상(`locId` / `itemId`) 기반 `Start Count` 버튼 추가 및 최하단 직접 실사 바로가기 버튼 배치
- [x] 30.2 `(inventory)/queue/page.tsx`: 상단 탭 우측에 `+ Start Count` 고정 버튼 추가 및 대기열 공백 시 직관적인 `Start Direct Count` 액션 카드 표시
- [x] 30.3 TypeScript 정적 타입 검증(`tsc --noEmit`), 프로덕션 빌드 통과 및 Vercel 프로덕션 배포 완료

---

## 🔐 Phase 31: mobile-app 작업자 인증 & 역할 기반 접근 제어 (F-11, TRD-002)
- [x] 31.1 `/grill-me` 설계 인터뷰 (Q1~Q11) 및 `docs/mobile-app/03_TRD.md` TRD-002 작성
- [x] 31.2 DB 마이그레이션: `users.must_change_pin`, `auth_login_attempts` (RLS, service_role 전용)
- [x] 31.3 `@supabase/ssr` 도입, `lib/supabase/server.ts`·`client.ts`, `services/auth.service.ts#requireWorker`
- [x] 31.4 `src/proxy.ts` 라우트 가드 (Next.js 16 proxy, 역할별 리다이렉트, PIN 변경 강제)
- [x] 31.5 `/login` (전화번호 + 6자리 PIN 키패드), `/api/auth/login` (5회 실패 15분 잠금), `/login/change-pin`, ADMIN `/mode`
- [x] 31.6 API 보호: `adjust`·`queue`·`picking/*`에 `requireWorker` 적용, 본문 `userId` 제거 (`USR-TEST-1` 삭제)
- [x] 31.7 오프라인 스캔 큐에 `userId` 저장 및 사용자 불일치 시 전송 보류 + 경고
- [x] 31.8 web-app: PICKER/INSPECTOR 로그인 차단, Users 화면 6자리 PIN 검증 + 임시 PIN 발급
- [x] 31.9 TRD-002 §6 수용 기준 QA, lint/build, `validate-arch.ps1` 통과

---

## 🔍 Phase 32: mobile-app 현장 재고 실데이터 조회(Lookup) & 로케이션 이동(Transfer) 및 목 데이터 전면 제거
- [x] 32.1 `services/inventory.service.ts`에 `lookupByLocation(code)` 및 `lookupByItem(code)` 실데이터 조인 쿼리 함수 구현 (실재고, 할당재고, 가용재고 `on_hand - allocated` 정확 계산)
- [x] 32.2 `app/api/inventory/lookup/route.ts` API Route Handler 신설 (`GET /api/inventory/lookup?type=location|item&code=...`, `requireWorker(INSPECTOR_ROLES)` 세션 검증)
- [x] 32.3 `(inventory)/lookup/page.tsx` 실데이터 연동 (스캔 시 API 즉시 조회, 로케이션 내 적치 상품 목록 카드, 상품 스캔 시 보관 로케이션 목록 카드 렌더링 및 `Start Count` 바로가기)
- [x] 32.4 `transferInventoryStock()` 서비스 및 트랜잭션 함수 구현 (출발지 차감 + 도착지 증가 원자성 보장, 마이너스 재고 차단, 감사 로그 기록)
- [x] 32.5 `services/inventory.service.ts#transferInventoryStock` 및 `app/api/inventory/transfer/route.ts` API Route Handler 신설 (`POST /api/inventory/transfer`, 작업자 ID 세션 주입)
- [x] 32.6 `(inventory)/transfer/page.tsx` 4단계 위저드(출발지 로케이션 스캔 ➔ 이동 품목 선택 ➔ 수량 패드 ➔ 도착지 스캔) 실API 연동 및 햅틱/사운드 피드백 적용
- [x] 32.7 `picking.service.ts` 목 데이터(`mock-order-1/2`, `mock-item-1/2/3`) 전면 제거 및 실데이터 주문/로케이션 조회 연결
- [x] 32.8 `(inventory)/page.tsx` 대시보드 및 `(inventory)/count/page.tsx` 하드코딩 제거 및 실 DB 집계/조회/조정 반영
- [x] 32.9 TypeScript 정적 타입 검증, Next.js Turbopack 빌드(`npm run build`) 및 아키텍처 규칙 검증 통과

---

## ⏱️ Phase 33: mobile-app 피킹 작업자 감사 추적 & 생산성 연동 (F-12 Audit Trail)
- [ ] 33.1 `services/picking.service.ts`에 피킹 품목 확정 및 세션 작업자(`picker_id`), 완료시각(`picked_at`) 기록 RPC/서비스 함수 구현
- [ ] 33.2 `app/api/picking/complete/route.ts` API Route Handler 생성 및 `(picking)/picking/run/page.tsx` 피킹 완료(`CMD-DONE` 및 전체 품목 완료) 시 실세션 `picker_id` 연계 저장
- [ ] 33.3 `web-app` 주문 상세(`OrderDetailsDialog`) 및 대시보드 지표에서 실제 피킹 작업자(`first_name`, `phone`) 및 리드타임 표출 연동
- [ ] 33.4 TypeScript 정적 타입 검증, Next.js Turbopack 빌드 및 아키텍처 규칙 검증 통과

---

## 📥 Phase 34: mobile-app 간이 입고 적치 및 초기 재고 설정 모듈 (F-10 Put-away & Initial Stock In)
- [x] 34.1 `docs/mobile-app/03_TRD.md`에 TRD-003 간이 입고 적치 및 초기 재고 설정 상세 설계 작성 (Design-First 원칙 준수)
- [x] 34.2 `services/inventory.service.ts`에 `putAwayStock` 원자적 신규 등록/가산 로직 및 감사 로그(`inventory_adjustments`) 연동 구현
- [x] 34.3 `app/api/inventory/put-away/route.ts` API Route Handler 생성 (`POST /api/inventory/put-away`, `requireWorker(INSPECTOR_ROLES)` 세션 검증)
- [x] 34.4 `(inventory)/put-away/page.tsx` 모바일 현장 입고/초기적치 화면 구현 (로케이션 스캔 ➔ 상품 스캔 ➔ 수량 넘버패드 ➔ 즉시 원장 반영, 오디오/진동 피드백 및 연속 적치 지원)
- [x] 34.5 `(inventory)/layout.tsx` 하단 5대 네비게이션 탭(`Put-away`), 재고 메인 홈 CTA 배너, `/inventory/lookup` 빈 랙 원클릭 연동 배치
- [x] 34.6 TypeScript 정적 타입 검증, Next.js Turbopack 빌드(`npm run build`) 및 아키텍처 규칙 검증 통과

---

## 🚀 Phase 35: 카메라 바코드 스캔 확인성 강화, RLS 예외 보정, 목데이터 원장 초기화 및 v0.1.1 프로덕션 배포
- [x] 35.1 `CameraBarcodeScanner` 시각적 확정 피드백 강화: 초록색 록온 타겟팅 사각 프레임, 650ms 딜레이 프로그레스 바, 디코딩 코드 프리뷰 뱃지, 오디오/햅틱 피드백 적용
- [x] 35.2 `mobile-app` Put-away 단계별 UUID 파싱 및 Supabase RLS 권한 수정: `createAdminClient`를 통한 재고 원장(`inventory`) 및 감사 로그(`inventory_adjustments`) 안전 트랜잭션 기록
- [x] 35.3 DB 시드/목데이터 101개 전량 삭제(`public.inventory` 0건 초기화): `web-app` 로케이션 마스터(56개 랙 전체 `Empty Slot (0 units)`) 및 재고 현황판 클린 상태 전환
- [x] 35.4 `web-app`, `mobile-app` 버전 `v0.1.1` 태깅 및 Git 메인 브랜치 푸시
- [x] 35.5 Vercel 프로덕션 배포 완료 (`web-app`: https://glife-web-app.vercel.app, `mobile-app`: https://glife-mobile-app.vercel.app)

---

## 🎯 Phase 36: 이동(Transfer) 후 잔여 0 재고 슬롯 필터링 및 화주사(`client_id`) 일관성 보정 (v0.1.3 배포)
- [x] 36.1 `web-app` 재고 현황(`Inventory Status`): 이동 후 잔여 수량이 0인 슬롯(`on_hand_qty = 0 && allocated_qty = 0`)이 테이블에 노출되지 않도록 실재고 보유 조건(`on_hand_qty > 0 || allocated_qty > 0`) 필터링 적용
- [x] 36.2 `mobile-app` 로케이션 및 품목 조회(`lookupByLocation`, `lookupByItem`): 이동 완료로 빈 랙 슬롯이 조회되지 않도록 실재고 보유 조건 추가
- [x] 36.3 `mobile-app` 적치 및 이동 시 상품의 `client_id` 원자적 전파 및 누락 방지 처리
- [x] 36.4 DB 내 `client_id` 미지정 잔여 레코드 보정 완료
- [x] 36.5 `web-app`, `mobile-app` v0.1.3 태깅 및 Vercel 프로덕션 배포 완료

---

## 🔄 Phase 37: 4대 앱 통합 재고 라이프사이클 엔진 구축 (OrderAPP, G-manager, WMS Web & Mobile)
- [x] 37.1 DB 테이블 `order_item_allocations` 구축: 주문 품목별 할당 로케이션(`inventory_id`), 수량(`allocated_qty`) 정밀 추적
- [x] 37.2 주문 자동 소프트 할당 RPC(`allocate_single_order_item`, `allocate_order_stock`) 및 트리거(`trg_order_items_inventory_sync`): 주문 인입 즉시 가용 재고 한도 내 로케이션별 `allocated_qty` 자동 증가
- [x] 37.3 주문 상태별 자동 라이프사이클 트리거(`trg_orders_inventory_sync`):
  - `CANCELED` 전환 시: 묶여 있던 `allocated_qty` 자동 환원 (`deallocate_order_stock`)
  - `SHIPPED` 출고 전환 시: `allocated_qty` 해제 + `on_hand_qty` 실물 확정 차감 + `inventory_adjustments` 출고 감사 로그 기록 (`fulfill_order_stock`)
  - `PENDING`/`PICKING` 복구 시: 재할당 자동 실행
- [x] 37.4 기존 활성 주문(`ORD-20261022-C4V8` 등) 미할당 데이터 일괄 동기화 완료 (`sync_all_active_order_allocations`: Shin Cups Black 3박스 할당 정합성 복원)
- [x] 37.5 `mobile-app` 피킹 완료 API(`POST /api/picking/complete`) 신설 및 피킹 화면(`CMD-DONE` 및 전체 완료) 상태 연동
- [x] 37.6 `web-app`, `mobile-app` v0.1.4 릴리스 및 프로덕션 배포

---

## 🛒 Phase 38: OrderAPP 실시간 창고 가용 재고 연동 및 백오더(B안) 안내 체계 구축
- [x] 38.1 `OrderAPP` 재고 정책 설정 모듈 신설 ([`stockPolicy.ts`](file:///C:/Users/boazn/Projects/OrderAPP/dashboard/src/utils/stockPolicy.ts)): B안(`BACKORDER_ALLOWED`) 기본 적용 및 A안(`HARD_LIMIT`) 전환 토글 구조 확립
- [x] 38.2 `OrderAPP` 상품 API([`GET /api/items`](file:///C:/Users/boazn/Projects/OrderAPP/dashboard/src/app/api/items/route.ts)): `inventory` 테이블 병렬 조회를 통한 품목별 실시간 가용 재고(`available_qty = Math.max(0, on_hand - allocated)`) 산출 및 반환
- [x] 38.3 상품 카드 UI 재고 상태 뱃지([`StockBadge`](file:///C:/Users/boazn/Projects/OrderAPP/dashboard/src/app/page.tsx)): 재고 여유(`>10`), 잔여(`1~10`), 품절(`<=0`) 3단계 상태 시각화
- [x] 38.4 수량 선택 위젯([`QtyWidget`](file:///C:/Users/boazn/Projects/OrderAPP/dashboard/src/app/page.tsx)): 가용 재고 초과 시 백오더(초과 예약발주) 실시간 인디케이터 표시 (A안 활성화 시 증량 버튼 자동 차단)
- [x] 38.5 주문 검토 모달 백오더 배너 및 품목별 분할 안내: 초과 품목에 대해 즉시 출고 가능 수량과 예약발주(백오더) 수량 분리 명시 및 주문 메모 자동 태깅(`[백오더 발생: ...]`)
- [x] 38.6 주문 API([`POST /api/order`](file:///C:/Users/boazn/Projects/OrderAPP/dashboard/src/app/api/order/route.ts)): A안(`HARD_LIMIT`) 전환 시 레이스 컨디션을 방지하는 서버사이드 재고 최종 검증 가드 구현
- [x] 38.7 빌드 검증 및 `OrderAPP` GitHub `master` 푸시 배포 완료

---

## 📦 Phase 39: 스테이징(바닥 적치) 로케이션(LOC-S****) 체계 구축 및 Cross-docking(A안) 연동
- [x] 39.1 스테이징 바닥 로케이션 DB 마이그레이션 신설 및 적용 ([`20261023180500_add_staging_locations.sql`](file:///c:/Users/boazn/Projects/WMS/supabase/migrations/20261023180500_add_staging_locations.sql)): 표준 10자리 규격 준수 `LOC-S0101A01` ~ `LOC-S0110A01` (총 10개 구획, `zone_type='A'`) DB upsert 완료
- [x] 39.2 A안(실시간 가용 / Cross-docking) 자동 연동 확인: `inventory`에 등록 시 `available_qty` 즉시 반영 및 주문 자동 소프트 할당(`allocate_single_order_item`) 정합성 검증
- [x] 39.3 `web-app` 라벨 인쇄 시스템 연동 ([`PrintClient.tsx`](file:///c:/Users/boazn/Projects/WMS/web-app/src/app/%28dashboard%29/master/labels/PrintClient.tsx)): `Zone S (Staging Floor)` 전용 앰버 뱃지 스타일링 및 원클릭 바코드 인쇄 프리셋(`LOC-S0101A01~S0110A01`) 탑재
- [x] 39.4 `mobile-app` 바코드 스캔 및 적치/이동 정합성 검증: `Put-away`, `Lookup`, `Relocate`에서 `LOC-S` 접두어 자동 파싱 및 현장 작업 지원 확인

---

## 📷 Phase 40: 카메라 바코드 스캐너 시각 피드백 고도화 (1초 오버랩 & 일치/불일치 검증 UX)
- [x] 40.1 카메라 스캐너 컴포넌트 고도화 ([`camera-scanner.tsx`](file:///c:/Users/boazn/Projects/WMS/mobile-app/src/components/features/camera-scanner.tsx)):
  - 검증 인터페이스(`onValidate`, `onMismatch`) 및 기본 DB 연동 비동기 검증(`defaultValidator`) 탑재
  - **인식영역(사각BOX) 1초(1000ms) 유지 시간 보장**: 급작스러운 화면 전환 방지 및 작업자 시각 인지 확보
  - **일치(성공) 시**: 사각BOX 내 **옅은 녹색 사각형 오버랩**(`bg-emerald-500/25`), 체크 뱃지, 1초 게이지 애니메이션 후 화면 복귀
  - **불일치(실패/미등록) 시**: 사각BOX 내 **적색 사각형 오버랩**(`bg-rose-500/30`), 경고 뱃지, 에러 버저 사운드 후 1초 뒤 화면 복귀
- [x] 40.2 피킹 실행 화면 연동 ([`picking/run/page.tsx`](file:///c:/Users/boazn/Projects/WMS/mobile-app/src/app/%28picking%29/picking/run/page.tsx)):
  - 로케이션 대기 상태(`WAITING_LOCATION`) / 아이템 대기 상태(`WAITING_ITEM`)별 목표 정보 일치 여부 정밀 검증
- [x] 40.3 적치 및 로케이션 이동 화면 연동 ([`put-away/page.tsx`](file:///c:/Users/boazn/Projects/WMS/mobile-app/src/app/inventory/put-away/page.tsx), [`transfer/page.tsx`](file:///c:/Users/boazn/Projects/WMS/mobile-app/src/app/inventory/transfer/page.tsx)):
  - 스캔 대상(`LOCATION` vs `ITEM`) 타입 판별 및 등록 정보 검증 후 녹색/적색 오버랩 적용
- [x] 40.4 모바일 앱 프로덕션 빌드 타입 검증 및 번들 정합성 확인 완료

---

## 🏷️ Phase 41: Item (SKU) Master 품목명 및 Description 병기 표시
- [x] 41.1 품목 마스터 테이블 UI 개선 ([`ItemsTable.tsx`](file:///c:/Users/boazn/Projects/WMS/web-app/src/components/features/master/ItemsTable.tsx)):
  - `Item Name` 컬럼에 `desc_en`이 존재할 경우 `Item Name (Description)` 형식으로 병기 렌더링
  - 검색창 플레이스홀더를 `Search Item Name, SKU, or Description...`으로 확장
- [x] 41.2 마스터 서비스 검색 쿼리 확장 ([`master.service.ts`](file:///c:/Users/boazn/Projects/WMS/web-app/src/services/master.service.ts)):
  - `getItems` 검색 시 `desc_en` 필드도 OR 검색 조건에 포함하여 설명(규격, 용량 등)으로도 품목 검색 지원
- [x] 41.3 `web-app` Next.js 16 프로덕션 빌드 검증 완료

---

## 📊 Phase 42: Inventory Status 및 Audit 이력 품목명 (Description) 병기 표시
- [x] 42.1 재고 현황 테이블 UI 개선 ([`InventoryTable.tsx`](file:///c:/Users/boazn/Projects/WMS/web-app/src/components/features/inventory/InventoryTable.tsx)):
  - `Item Name` 컬럼에 `desc_en`이 존재할 경우 `Item Name (Description)` 형식으로 병기 렌더링
  - 엑셀 다운로드 내보내기 시에도 `Item Name (Description)` 적용
  - 검색창 플레이스홀더를 `Search Item Name, SKU, or Description...`으로 확장
- [x] 42.2 재고 서비스 검색 쿼리 확장 ([`inventory.service.ts`](file:///c:/Users/boazn/Projects/WMS/web-app/src/services/inventory.service.ts)):
  - `getInventoryList` 조회 시 `desc_en` 필드 추가 및 Description 키워드 OR 검색 조건 연동
- [x] 42.3 재고 감사 이력 화면 연동 ([`AuditTable.tsx`](file:///c:/Users/boazn/Projects/WMS/web-app/src/components/features/inventory/AuditTable.tsx), [`audit.service.ts`](file:///c:/Users/boazn/Projects/WMS/web-app/src/services/audit.service.ts)):
  - 감사 로그 테이블 및 엑셀 리포트에서도 `Item Name (Description)`으로 통일 표기
- [x] 42.4 `web-app` Next.js 16 프로덕션 빌드 검증 완료

---

## 🏷️ Phase 43: 선반 랙 로케이션 라벨 인쇄 2단(Level A, B) 정합성 일치화 (존재하지 않는 C단 제거)
- [x] 43.1 2D 레이아웃 맵 및 실제 창고 구조(Level A, Level B 2단)와 불일치하던 가상 C단 코드(`LOC-*C01`) 제거
- [x] 43.2 [`warehouse-layout.ts`](file:///c:/Users/boazn/Projects/WMS/web-app/src/types/warehouse-layout.ts) 및 [`warehouse-layout.actions.ts`](file:///c:/Users/boazn/Projects/WMS/web-app/src/app/actions/warehouse-layout.actions.ts)의 `DEFAULT_WAREHOUSE_CONFIG` 기본 레벨(단수)을 3에서 2로 조정
- [x] 43.3 [`PrintClient.tsx`](file:///c:/Users/boazn/Projects/WMS/web-app/src/app/%28dashboard%29/master/labels/PrintClient.tsx):
  - Zone A / Zone F 프리셋 버튼 클릭 시 실제 DB에 등록된 2단 로케이션(`A01`, `A02`, `B01`, `B02`)을 우선 로드하도록 개선
  - fallback 상수에서 존재하지 않는 C단(`C01`)을 완전히 제거하고 2단 규격에 맞게 동기화
  - 페이지 최초 마운트 시 DB 실제 2단 로케이션 코드로 기본 텍스트에어리어 초기화
- [x] 43.4 Next.js 16 프로덕션 빌드(`npm run build`) 통과 및 Vercel 프로덕션 배포 완료

---

## 🎨 Phase 44: web-app 주문 상태(Order Status)별 고유 컬러 뱃지 및 필터 UI 개선
- [x] 44.1 전용 주문 상태 뱃지 컴포넌트 신설 ([`OrderStatusBadge.tsx`](file:///c:/Users/boazn/Projects/WMS/web-app/src/components/features/orders/OrderStatusBadge.tsx)):
  - **PENDING (대기)**: 앰버/노랑 (`bg-amber-500/15 text-amber-700 border-amber-500/30`) + 앰버 도트
  - **PICKING (피킹 중)**: 블루 (`bg-blue-500/15 text-blue-700 border-blue-500/30`) + 펄스 애니메이션 도트
  - **PACKED (패킹 완료)**: 퍼플 (`bg-purple-500/15 text-purple-700 border-purple-500/30`) + 퍼플 도트
  - **INVOICED (인보이스 발행)**: 인디고 (`bg-indigo-500/15 text-indigo-700 border-indigo-500/30`) + 인디고 도트
  - **SHIPPED (출고 완료)**: 에메랄드/그린 (`bg-emerald-500/15 text-emerald-700 border-emerald-500/30`) + 에메랄드 도트
  - **CANCELED (주문 취소)**: 로즈/레드 (`bg-rose-500/15 text-rose-700 border-rose-500/30`) + 로즈 도트
- [x] 44.2 주문 목록 테이블 연동 ([`OrdersTable.tsx`](file:///c:/Users/boazn/Projects/WMS/web-app/src/components/features/orders/OrdersTable.tsx)):
  - 테이블 Status 컬럼을 `OrderStatusBadge`로 교체하여 한눈에 식별 가능하도록 시각화
  - 상단 Status 필터 드롭다운 각 옵션에 컬러 인디케이터 도트 적용
- [x] 44.3 주문 상세 다이얼로그 연동 ([`OrderDetailsDialog.tsx`](file:///c:/Users/boazn/Projects/WMS/web-app/src/components/features/orders/OrderDetailsDialog.tsx)):
  - 다이얼로그 헤더의 Status 변경 드롭다운 트리거 및 선택 아이템에 `OrderStatusBadge` 적용
- [x] 44.4 Next.js 16 프로덕션 빌드(`npm run build`) 통과 및 배포 완료

---

## 📊 Phase 45: 대시보드 원형(도넛) 차트 툴팁 외측 표시 및 중앙 메트릭 오버랩 방지
- [x] 45.1 `StorageCapacityChart` ([`StorageCapacityChart.tsx`](file:///c:/Users/boazn/Projects/WMS/web-app/src/components/features/dashboard/StorageCapacityChart.tsx)):
  - 호버 툴팁이 도넛 중앙의 `24.2% OCCUPIED` 메트릭과 오버랩되는 현상 해결
  - `containerRef` 및 `ResizeObserver`를 통한 컨테이너 크기 동적 감지
  - 커서의 방위각/사분면에 따라 툴팁 카드를 도넛 링 외측(Top은 상단, Bottom은 하단, Left/Right는 좌우 외측)으로 자동 투영하는 `getOutsideTooltipStyle` 적용
  - 컬러 도트, 호버 품목/구역명, 빈 개수 및 백분율을 선명하게 표시
- [x] 45.2 `InventoryStatusChart` ([`InventoryStatusChart.tsx`](file:///c:/Users/boazn/Projects/WMS/web-app/src/components/features/dashboard/InventoryStatusChart.tsx)):
  - `Inventory Health Index` 도넛 차트 역시 원형 외측으로 툴팁 팝업이 위치하도록 `getOutsideTooltipStyle` 일원화
  - 범례 컬러 도트와 수량(units), 백분율(%)을 함께 표기
- [x] 45.3 Next.js 16 프로덕션 빌드(`npm run build`) 통과 및 Vercel 프로덕션 배포 완료

---

## 📅 Phase 46: 아이템 유통기한(Expiration Date) 및 선입선출(FEFO) 체계 구축
- [x] 46.1 DB 스키마 마이그레이션 스크립트 작성 ([`20261024101500_add_inventory_expiration_tracking.sql`](file:///c:/Users/boazn/Projects/WMS/supabase/migrations/20261024101500_add_inventory_expiration_tracking.sql)):
  - `public.inventory`에 `expiration_date DATE`, `lot_no VARCHAR(50)` 컬럼 및 인덱스 신설
  - `public.items`에 `min_outbound_days INT DEFAULT 14` (출고 최소 잔여 유효일수) 추가
  - 기존 재고 대상 일괄 초기화(Seed/Backfill) 쿼리 포함
- [x] 46.2 TypeScript 데이터베이스 타입 동기화 ([`database.ts`](file:///c:/Users/boazn/Projects/WMS/web-app/src/types/database.ts), [`supabase.ts`](file:///c:/Users/boazn/Projects/WMS/web-app/src/types/supabase.ts)):
  - `inventory` 테이블 Row/Insert/Update에 `expiration_date`, `lot_no` 필드 추가
  - `items` 테이블에 `min_outbound_days` 필드 추가
- [x] 46.3 재고 현황 서비스 및 테이블 연동 ([`inventory.service.ts`](file:///c:/Users/boazn/Projects/WMS/web-app/src/services/inventory.service.ts), [`InventoryTable.tsx`](file:///c:/Users/boazn/Projects/WMS/web-app/src/components/features/inventory/InventoryTable.tsx)):
  - `getInventoryList`에 유통기한 및 Lot 번호 조회 및 계산 로직 연동
  - 재고 테이블에 `Exp. Date / D-Day` 및 `Lot No.` 컬럼 추가
  - 남은 일수에 따른 단계별 컬러 뱃지(`D-Day/Expired` 붉은색 펄스, `D-Critical(≤14일)` 붉은색 뱃지, `D-Warning(15~45일)` 노란색 뱃지, `D-Safe(>45일)` 초록색 뱃지) 구현
  - 엑셀 내보내기에 유통기한(`Exp. Date`) 및 `Lot No` 포함
- [x] 46.4 대시보드 FEFO & 만료 위험 분석 모듈 신설 ([`ExpirationAlertCard.tsx`](file:///c:/Users/boazn/Projects/WMS/web-app/src/components/features/dashboard/ExpirationAlertCard.tsx), [`dashboard.service.ts`](file:///c:/Users/boazn/Projects/WMS/web-app/src/services/dashboard.service.ts), [`dashboard/page.tsx`](file:///c:/Users/boazn/Projects/WMS/web-app/src/app/(dashboard)/dashboard/page.tsx)):
  - `getExpirationRiskMetrics()`로 전체 재고 중 만료 임박(Critical/Warning/Safe) 건수 및 수량, 긴급 FEFO 큐 산출
  - Intelligence 탭 상단 KPI에 `FEFO Near-Expiry Risk` 카드 배치
  - 하단 분석 영역에 `ExpirationAlertCard`를 배치하여 로케이션, Lot, D-Day, 재고 수량 우선순위 표기
- [x] 46.5 Next.js 16 프로덕션 빌드(`npm run build`) 통과 및 Vercel 프로덕션 배포 완료

---

## 📱 Phase 47: 모바일 앱 입고 적치(Put-away) 유통기한(Expiration Date) & Lot 번호 실시간 입력 연동
- [x] 47.1 모바일 앱 타입 및 API 확장 ([`supabase.ts`](file:///c:/Users/boazn/Projects/WMS/mobile-app/src/types/supabase.ts), [`route.ts`](file:///c:/Users/boazn/Projects/WMS/mobile-app/src/app/api/inventory/put-away/route.ts)):
  - `inventory` 테이블 Row 타입에 `expiration_date`, `lot_no` 필드 추가
  - `/api/inventory/put-away` 요청 본문에서 `expirationDate` 및 `lotNo` 수신 및 서비스 전달
- [x] 47.2 모바일 재고 서비스 고도화 ([`inventory.service.ts`](file:///c:/Users/boazn/Projects/WMS/mobile-app/src/services/inventory.service.ts)):
  - `findItemRecord` 및 `lookupByItem`에서 `shelf_life_days` 및 `min_outbound_days` 조회 지원
  - `putAwayStock`에서 적치 시 `expiration_date` 및 `lot_no`를 `inventory`에 upsert 반영
  - `inventory_adjustments` 변경 로그에 Expiration Date 및 Lot No 기록
- [x] 47.3 모바일 입고 적치 UI 고도화 ([`put-away/page.tsx`](file:///c:/Users/boazn/Projects/WMS/mobile-app/src/app/inventory/put-away/page.tsx)):
  - 상품 스캔 시 품목 마스터의 `shelf_life_days`를 읽어 **입고일 + Shelf Life 일수로 기본 유통기한 자동 계산 및 입력**
  - 당일 날짜 기반 기본 Lot 번호(`LOT-YYMMDD-SKU`) 자동 생성
  - Step 3 화면에 **유통기한(FEFO) & 로트 번호 입력 카드** 배치
  - D-Day 실시간 계산 뱃지 및 빠른 날짜 프리셋(`+30일`, `+90일`, `+180일`, `+1년`) 원클릭 지원
  - 적치 완료 성공 화면에 등록된 `Exp. Date (FEFO)` 및 `Lot No` 명확히 표기
- [x] 47.4 모바일 앱 Next.js 16 프로덕션 빌드(`npm run build`) 검증 통과 완료

---

## ⚡ Phase 48: 품목별 소진율(Velocity) & 리드타임 기반 가용재고(Available) 동적 임계치 자동 산출 체계 구축
- [x] 48.1 DB 스키마 마이그레이션 적용 ([`20261024130000_add_lead_time_and_dynamic_stock_thresholds.sql`](file:///c:/Users/boazn/Projects/WMS/supabase/migrations/20261024130000_add_lead_time_and_dynamic_stock_thresholds.sql), [`20261024130500_update_dynamic_thresholds_rpc.sql`](file:///c:/Users/boazn/Projects/WMS/supabase/migrations/20261024130500_update_dynamic_thresholds_rpc.sql)):
  - `public.items` 테이블에 `lead_time_days INT DEFAULT 7` (공급 리드타임), `target_service_level NUMERIC(3, 2) DEFAULT 0.95` (결품 방지 신뢰수준 95%) 컬럼 신설
  - 통계적 동적 임계치 산출 RPC 함수 `calculate_item_dynamic_thresholds(p_client_id, p_lookback_days)` 구축 (275개 SKU 대상 실시간 소진율 $ADU$, 출고 변동성 $\sigma_D$, 안전재고 $SS$, 재주문점 $ROP$, 잉여 상한 $Surplus$ 자동 집계)
  - `supabase db push`를 통해 원격 프로덕션 DB 마이그레이션 및 권한 부여 완료
- [x] 48.2 재고 서비스 백엔드 연동 ([`inventory.service.ts`](file:///c:/Users/boazn/Projects/WMS/web-app/src/services/inventory.service.ts)):
  - `getItemDynamicThresholdsMap()` 함수 신설 및 `getInventoryList` 병렬 조회 연동
  - `items` 쿼리에 `min_stock_qty`, `lead_time_days` 컬럼 추가 및 각 인벤토리 행에 `dynamicThreshold` 메타데이터 자동 매핑
- [x] 48.3 가용재고(Available) 컬러 뱃지 및 임계치 설정 UI 구현 ([`InventoryTable.tsx`](file:///c:/Users/boazn/Projects/WMS/web-app/src/components/features/inventory/InventoryTable.tsx)):
  - 텍스트 없이 깔끔한 4단계 컬러 수치 뱃지 (🔴 Stockout / 🟠 Low / 🟢 Optimal / 🔵 Surplus)
  - **Thresholds 설정 팝오버**:
    - ⚡ **Auto-Tuned Mode (동적 통계 산출)**: 실시간 일평균 소진율($ADU$)과 공급 리드타임($L$) 기반 품목별 맞춤 $SS$ 및 $ROP$ 실시간 적용
    - ⚙️ **Manual Mode (수동 고정값)**: Low / Optimal 임계치 직접 입력 및 `localStorage` 영구 보존
  - Available 배지 호버 시 품목별 소진 속도 및 임계치 세부 내역(`Daily Burn`, `Lead Time`, `Safety Stock`, `Reorder Point`) 툴팁 제공
  - 엑셀 내보내기 리포트에 `Daily Velocity (ADU)`, `Safety Stock`, `Reorder Point`, `Lead Time` 자동 포함
- [x] 48.4 Next.js 16 프로덕션 빌드(`npm run build`) 타입 및 번들링 100% 통과 완료

---

## 👥 Phase 49: 사용자 관리(User Management) 안전 삭제(Safe Deletion) 및 외래키 연계 해결
- [x] 49.1 원인 규명: 과거 주문(`orders.user_id`), 재고 조정(`inventory_adjustments.adjusted_by`), 실사 요청(`cycle_count_requests`)에 참조된 유저 삭제 시 외래키 제약조건(`violates foreign key constraint`)으로 인한 DB 레벨 삭제 차단 현상 확인
- [x] 49.2 DB 마이그레이션 적용 ([`20261024134000_cascade_user_deletion.sql`](file:///c:/Users/boazn/Projects/WMS/supabase/migrations/20261024134000_cascade_user_deletion.sql)):
  - `orders.user_id` 외래키 `ON DELETE SET NULL` 제약조건 변경
  - `inventory_adjustments.adjusted_by` 컬럼 NOT NULL 해제 및 `ON DELETE SET NULL` 적용
  - `cycle_count_requests` (`requested_by`, `reported_by`, `completed_by`) NOT NULL 해제 및 `ON DELETE SET NULL` 적용
  - `supabase db push`를 통해 원격 프로덕션 DB 배포 완료
- [x] 49.3 백엔드 삭제 액션 강화 ([`actions.ts`](file:///c:/Users/boazn/Projects/WMS/web-app/src/app/(dashboard)/settings/users/actions.ts)):
  - `deleteUserAction`: 삭제 전 연관된 외래키 참조 명시적 nullify 처리, `auth_login_attempts` 잔여 로그인 잠금 기록 정리, `public.users` 및 `auth.users` 2단계 완전 삭제 파이프라인 구축
- [x] 49.4 프론트엔드 UX 고도화 ([`UsersTable.tsx`](file:///c:/Users/boazn/Projects/WMS/web-app/src/components/features/settings/UsersTable.tsx)):
  - 테이블 Row 'Manage' 컬럼에 원클릭 삭제(`Trash2`) 버튼 직관적 추가
  - 모달 내 Delete 버튼 및 행 삭제 버튼 클릭 시 실시간 로딩 토스트(`toast.loading`) 및 성공/실패 피드백 제공
- [x] 49.5 Next.js 16 프로덕션 빌드(`npm run build`) 검증 100% 통과 완료

---

## 🎭 Phase 50: 사용자 역할(Role) 변경 즉시 반영 및 DB enum 동기화
- [x] 50.1 원인 규명:
  - PostgreSQL의 `user_role` enum 타입에 `'SUPERVISOR'`가 누락되어 있어 드롭다운에서 SUPERVISOR 선택 시 `22P02 invalid input value for enum user_role: "SUPERVISOR"` DB 오류 발생
  - 테이블의 Role 셀렉트 변경 시 클라이언트 상태 업데이트 및 `router.refresh()` 누락으로 변경 사항이 즉각 뷰에 반영되지 않음
  - 'Edit User' 모달 폼에 Role 선택 필드가 누락되어 정보 수정 창에서 역할 변경 불가
- [x] 50.2 DB 마이그레이션 적용 ([`20261024135000_add_supervisor_to_user_role.sql`](file:///c:/Users/boazn/Projects/WMS/supabase/migrations/20261024135000_add_supervisor_to_user_role.sql)):
  - `ALTER TYPE public.user_role ADD VALUE IF NOT EXISTS 'SUPERVISOR'` 원격 프로덕션 DB 배포 완료
- [x] 50.3 Server Actions 동기화 강화 ([`actions.ts`](file:///c:/Users/boazn/Projects/WMS/web-app/src/app/(dashboard)/settings/users/actions.ts)):
  - `updateUserRoleAction`: `public.users`와 `auth.users` user_metadata 동시 원자적 갱신
  - `updateUserAction`: 모달 폼 저장 시 `role` 필드 반영 및 Supabase Auth 메타데이터 연계 동기화
- [x] 50.4 프론트엔드 반응형 상태 및 UI 개선 ([`UsersTable.tsx`](file:///c:/Users/boazn/Projects/WMS/web-app/src/components/features/settings/UsersTable.tsx)):
  - 테이블 내 드롭다운 변경 시 낙관적 업데이트(Optimistic Update) 적용 및 에러 시 자동 롤백
  - 작업 진행 상황 실시간 토스트(`Updating role to...`) 안내
  - 'Edit User' 모달에 Role 셀렉트 박스 추가
  - 역할 수정/삭제 완료 후 `router.refresh()` 및 로컬 상태 동기화로 무새로고침 즉각 반영
- [x] 50.5 Next.js 16 프로덕션 빌드(`npm run build`) 검증 100% 통과 완료

---

## 📊 Phase 51: [1단계] 다중 시트 통합 재고 리포트(Executive Multi-Sheet Excel) 체계 구축
- [x] 51.1 `lib/export.ts` 다중 시트 엑셀 내보내기 엔진 (`exportMultiSheetExcel`) 구현 (열 너비 자동 계산 및 워크시트 분할)
- [x] 51.2 5대 전문 워크시트 자동 생성 파이프라인 구축 ([`InventoryTable.tsx`](file:///c:/Users/boazn/Projects/WMS/web-app/src/components/features/inventory/InventoryTable.tsx)):
  - Sheet 1: `All Inventory` (전체 재고 현황 및 로케이션, ADU, SS, ROP, DOS)
  - Sheet 2: `Reorder Suggestions` (발주 제안서: Available ≤ ROP, 긴급도 Critical/High/Normal, 부족 수량, 추천 발주량 ROQ, 리드타임)
  - Sheet 3: `Stockout Risk (DOS)` (결품 위험: DOS ≤ 7일 품목 정렬, 일일 소진율, 잔여일수)
  - Sheet 4: `FEFO & Expiry Alert` (유통기한 임박/만료: D-Day 순 정렬, 잔여 일수, Lot 번호, 상태 라벨)
  - Sheet 5: `Overstock & Dead Stock` (잉여/부동 재고: Available ≥ Surplus 및 최근 30일 무출고 품목)
- [x] 51.3 `InventoryTable` 상단에 [Export All Reports (5-in-1 .xlsx)] 스마트 내보내기 버튼 탑재

---

## 📈 Phase 52: [2단계] 종합 재고 분석 보고서 허브(`/inventory/reports`) 구축
- [x] 52.1 리포트 전용 백엔드 집계 서비스 구축 ([`services/reports.service.ts`](file:///c:/Users/boazn/Projects/WMS/web-app/src/services/reports.service.ts))
- [x] 52.2 4대 핵심 KPI 카드 및 인터랙티브 탭 UI 구현 ([`InventoryReportsView.tsx`](file:///c:/Users/boazn/Projects/WMS/web-app/src/components/features/inventory/InventoryReportsView.tsx))
- [x] 52.3 보고서 전용 라우트 생성 ([`app/(dashboard)/inventory/reports/page.tsx`](file:///c:/Users/boazn/Projects/WMS/web-app/src/app/(dashboard)/inventory/reports/page.tsx))
- [x] 52.4 사이드바 네비게이션 서브메뉴 연동 ([`AppSidebar.tsx`](file:///c:/Users/boazn/Projects/WMS/web-app/src/components/AppSidebar.tsx))
- [x] 52.5 Next.js 16 프로덕션 빌드(`npm run build`) 100% 통과 검증 완료

---

## 🏷️ Phase 53: 바코드 라벨 인쇄 센터 다목적화 (랙 로케이션 vs 아이템 상품 바코드 모드)
- [x] 53.1 데이터 레이어 확장: `master/labels/page.tsx`에서 `locations` 및 `items` 마스터 목록 동시 로드
- [x] 53.2 `ItemBarcodePrintClient.tsx` 아이템 바코드 인쇄 컴포넌트 개발:
  - 품목 검색 및 빠른 선택, 품목별 인쇄 매수(Copies) 증감 패드
  - 바코드 형식(Code128 1D 바코드 vs QR Code) 및 라벨 규격(롤 라벨 50×30mm, 60×40mm, 80×50mm / A4 24칸)
  - `Item Name (Description)` 공식 포맷 표기
  - 브라우저 인쇄(`@media print`) 무결점 최적화 레이아웃
- [x] 53.3 `MasterLabelsHub.tsx` 모드 선택 허브 래퍼 구축 (상단 탭 전환: 📍 Rack Location vs 🏷️ Item Barcode)
- [x] 53.4 Next.js 16 프로덕션 빌드(`npm run build`) 100% 통과 검증 완료

---

## 🎨 Phase 54: 랙 로케이션 라벨(Rack Locations Labels) 설정 & 인쇄 화면 UX/UI 전면 개편
- [x] 54.1 정보 계층 구조(Hierarchy) 최적화:
  - 상단 비대했던 4단 레벨 카드들을 슬림한 인라인 컬러 뱃지 리본(`Level A~D Color Band Legend`)으로 압축
  - 좌측 설정 패널(7 cols)과 우측 타겟 로케이션 큐 패널(5 cols)의 2열 그리드 구조로 정돈
- [x] 54.2 라벨 설정(Dimensions & Symbology) 조작성 개선:
  - Label Width (60mm / 65mm Default / 75mm / 100mm) & Height (45mm / 35mm / 30mm) 모던 필(Pill) 셀렉터 적용
  - 바코드 심볼(2D QR Code vs 1D Barcode) 및 Anti-Crossfire 오독 방지 지그재그 정렬(Top-Bottom, Left-Right, Diagonal) 컨트롤 정리
  - Paper Size 및 재단 보조선(Cut-Line) 토글 버튼 직관화
- [x] 54.3 인쇄 대상 로케이션 관리 및 프리셋 고도화:
  - 원클릭 퀵 프리셋 칩(`All Locations`, `Zone A`, `Zone F`, `Staging Floor 01~10`, `A~D Demo`, `Clear`)
  - 실시간 대상 로케이션 수 카운트 뱃지 및 모노스페이스 코드 텍스트에어리어
- [x] 54.4 인쇄 미리보기(Print Preview) 사용자 경험 강화:
  - 실제 크기(Actual Size 100%) vs 축소 개요(Compact Overview 85%) 줌 토글 탑재
  - 화면상에서 수십 장의 라벨 검토 시 가독성 및 조작 편의성 극대화
- [x] 54.5 Next.js 16 프로덕션 빌드(`npm run build`) 100% 통과 검증 완료

---

## 🛠️ Phase 55: 랙 로케이션 패널 높이 동기화 및 아이템 바코드 전체 검색/카테고리 필터 고도화
- [x] 55.1 랙 로케이션 설정 패널 컴팩트 복원 및 큐(Target Locations Queue) 높이 440px 완전 고정 & 내부 스크롤:
  - `Geometry & Hardware Alignment` 패널 내부 간격 및 버튼 패딩을 컴팩트하게 정돈하여 이전의 깔끔한 세로 사이즈로 복원
  - 좌/우 패널을 데스크톱 `lg:h-[440px]` 동일 높이로 잠그고, `items-start`로 상호 팽창 방지
  - 로케이션 코드 Textarea를 `flex-1 min-h-0 h-full overflow-y-auto`로 감싸 로케이션 코드가 수십~수백 개로 늘어나더라도 외부 카드 높이는 절대 늘어나지 않고 내부 스크롤로 깔끔하게 탐색 가능하도록 구현
- [x] 55.2 아이템 바코드(Item Barcodes) 전체 품목 검색 및 카테고리 필터 개선:
  - 기존 초기 화면의 15개 제한(`slice(0, 15)`)을 제거하여 전체 288개 SKU가 스크롤 가능한 카탈로그에 표시되도록 개선
  - 13개 카테고리(Beverage, General, Candy, Nuts, Ramyun 등) 원클릭 필터 드롭다운 탑재
  - 스마트 토큰 다중 검색(SKU 하이픈 유무 무관 일치, Name, Description, Category, UPC) 및 실시간 검색어 초기화(Clear) 버튼 지원
  - `MasterLabelsPage` 및 `getItems`에 3PL 활성 클라이언트 무관 창고 전체 품목 로드 안전 장치(Fallback) 적용
- [x] 55.3 Next.js 16 프로덕션 빌드(`npm run build`) 100% 통과 검증 완료
- [x] 55.4 `Geometry & Hardware Alignment` 버튼 스타일링을 `Item Barcodes`와 100% 동일한 세그먼트 볼드 포맷으로 일원화:
  - 인위적인 색상(Black / Blue)을 배제하고, `Item Barcodes`와 동일한 `p-0.5 bg-muted/70 rounded-lg` 트랙 적용
  - 선택(Active) 항목: `bg-background text-foreground shadow-xs font-bold` (클린 배경에 볼드 타이포 강조)
  - 비선택(Inactive) 항목: `text-muted-foreground hover:text-foreground font-medium` (동일한 심플 반투명 톤)
  - 두 설정 화면의 컨트롤 UI가 완전한 일체감과 직관성을 갖추도록 통일

---

## 🔍 Phase 56: 재고 감사 이력(Inventory Audit History) 작업자(Audited By / Operator) 정보 추가 및 엑셀 연동
- [x] 56.1 `audit.service.ts` Supabase 조인 쿼리 확장:
  - `inventory_adjustments.adjusted_by` 컬럼을 `operator:adjusted_by(id, first_name, last_name, role, phone)`로 Foreign Key 관계 조인
- [x] 56.2 `AuditTable.tsx` 데이터 그리드 컬럼 추가:
  - `Audited By` 컬럼 신설: 작업자 성명(`first_name` + `last_name`) 및 직책/역할(`role`) 서브 뱃지 표시
  - 시스템 자동 조정 건(`adjusted_by`가 null인 배치/시더 데이터)은 점 표시와 함께 `System (Auto)`로 명확하게 대체 표기
- [x] 56.3 엑셀(Excel) 내보내기 연동:
  - `exportToExcel` 매핑에 `Audited By` 필드 추가 ("이름 (역할)" 포맷 및 System (Auto) 지원)
- [x] 56.4 Next.js 16 프로덕션 빌드(`npm run build`) 통과 검증 완료

---

## 📦 Phase 57: 아이템 마스터(Item Master) 유통기한 정책(Shelf Life / Min Outbound Days) 관리 UI 구현
- [x] 57.1 `ItemData` 및 Server Actions 확장:
  - [`master.service.ts`](file:///c:/Users/boazn/Projects/WMS/web-app/src/services/master.service.ts) `ItemData`에 `min_outbound_days` 필드 추가
  - [`actions.ts`](file:///c:/Users/boazn/Projects/WMS/web-app/src/app/(dashboard)/master/items/actions.ts)의 `createItemAction`에서 `min_outbound_days` 폼 데이터 추출 및 저장/업데이트 지원 (기본 14일)
- [x] 57.2 등록/수정 팝업(`ItemFormDialog.tsx`)에 출고 제한 기준일 필드 탑재:
  - `Settings & Details` 탭의 `Shelf Life (Days)` 바로 아래에 `Min Outbound Days` (출고 보증 최소 잔여일수, 기본 14일) 입력 컨트롤 추가
- [x] 57.3 마스터 테이블 그리드(`ItemsTable.tsx`) 컬럼 신설:
  - `Shelf Life / Policy` 컬럼 추가: 품목별 기준 수명(`180 Days`) 및 출고 최소 잔여일(`Min: 14d`)을 직관적인 2단 타이포로 표시
- [x] 57.4 Next.js 16 프로덕션 빌드(`npm run build`) 100% 통과 검증 완료

---

## 🏢 Phase 58: 3PL 화주사 마스터(Client Master) 관리 기능 및 온보딩 파이프라인 구축
- [x] 58.1 `master.service.ts`의 `getClients({ withStats: true })` 확장:
  - 각 화주사별 보유 SKU 수(`item_count`), 배송지 매장 수(`store_count`), 누적 주문 수(`order_count`) 통계 집계 기능 추가
- [x] 58.2 Server Actions (`master/clients/actions.ts`):
  - `createClientAction`: 화주사명 기반 고유 코드 자동 슬러그(`CLIENT-***`) 생성 및 중복 방지
  - `updateClientAction`: 화주사명, 코드, 활성 상태 수정
  - `toggleClientStatusAction`: 화주사 원클릭 활성/비활성 토글
  - `deleteClientAction`: 종속된 아이템/매장/주문이 존재할 경우 삭제 방지 및 비활성화 권고(Safety Guard)
- [x] 58.3 UI 컴포넌트 개발:
  - `ClientFormDialog.tsx`: 화주사 등록/수정 모달 다이얼로그 (이름 입력 시 코드 자동 완성)
  - `ClientsTable.tsx`: 화주사 목록 그리드 (Warehouse Footprint 통계, Active Tenant 배지, 옵션 메뉴, 즉시 테넌트 전환 지원)
  - `/master/clients/page.tsx`: 3PL Client Master 메인 페이지 구축
- [x] 58.4 네비게이션 연동:
  - `AppSidebar.tsx` 내 `Master Data` 첫 번째 하위 메뉴로 `Clients (3PL)` 등록
- [x] 58.5 Next.js 16 프로덕션 빌드(`npm run build`) 100% 통과 검증 완료

---

## 🏗️ Phase 59: 창고 구조 설정(Structure Settings) Zone S (Staging Floor) 설정 연동 및 동기화 지원
- [x] 59.1 레이아웃 설정 인터페이스 확장 ([`warehouse-layout.ts`](file:///c:/Users/boazn/Projects/WMS/web-app/src/types/warehouse-layout.ts)):
  - `ZoneStructureConfig` zoneType에 `'S'` 지원 및 `WarehouseStructureConfig`에 `zoneS` 추가
  - `DEFAULT_WAREHOUSE_CONFIG`에 Zone S 기본값(1 Aisle, 10 Bays, 1 Level, 1 Bin) 정의
  - `generateLocationCodes()`에서 Zone S 로케이션(`LOC-S0101A01~LOC-S0110A01`) 일괄 자동 생성 및 DB enum 호환 매핑 탑재
- [x] 59.2 Server Actions 동기화 및 고아 재고 보호 ([`warehouse-layout.actions.ts`](file:///c:/Users/boazn/Projects/WMS/web-app/src/app/actions/warehouse-layout.actions.ts)):
  - `getWarehouseStructureConfigAction`: DB 내 `LOC-S` 정규식 감지 및 Zone S 구획 수(Bays) 동적 감지
  - `applyWarehouseStructureAction`: 구조 재편성 시 기존 `LOC-S` 로케이션 보존 및 고아 재고 재라우팅 대상에 Zone S 포함
- [x] 59.3 구조 설정 UI 모달 확장 ([`WarehouseStructureModal.tsx`](file:///c:/Users/boazn/Projects/WMS/web-app/src/components/features/dashboard/WarehouseStructureModal.tsx)):
  - Zone S (Staging Floor / 바닥 적치 구역) 전용 설정 카드 추가 (앰버/주황 테마, 바닥 구획 수 실시간 조절)
  - 랙 생성 총 개수(`grandTotal`)에 Zone S 바닥 구획 합산 및 프리셋 반영
- [x] 59.4 로케이션 마스터 및 서비스 연동:
  - [`master.service.ts`](file:///c:/Users/boazn/Projects/WMS/web-app/src/services/master.service.ts): `LocationData`에 `zone_type: 'S'` 및 `Zone S (Staging Floor)` 명칭 매핑
  - [`LocationsTable.tsx`](file:///c:/Users/boazn/Projects/WMS/web-app/src/components/features/master/LocationsTable.tsx): 앰버 뱃지 스타일링 및 존 필터 탭(`Zone S (n)`) 신설
- [x] 59.5 Next.js 16 프로덕션 빌드(`npm run build`) 100% 통과 검증 완료

---

## 📲 Phase 60: 카카오 개발자 REST API 연동 및 신규 주문 실시간 자동 보고 체계 구축
- [x] 60.1 데이터 모델 및 마이그레이션 (`20261027205000_add_system_settings.sql`):
  - 동적 설정 관리를 위한 `public.system_settings` 테이블 신설 및 RLS 정책 적용
  - `kakao_notification` 기본 설정 레코드(enabled, rest_api_key, access_token, refresh_token, notify_on_new_order) 초기화 및 원격 Supabase DB 반영 완료
- [x] 60.2 카카오 REST API 서비스 모듈 신설 ([`kakao.service.ts`](file:///c:/Users/boazn/Projects/WMS/web-app/src/services/kakao.service.ts)):
  - "나에게 보내기" REST API(`POST https://kapi.kakao.com/v2/api/talk/memo/default/send`) 전송 클라이언트 구현
  - 토큰 만료(401) 시 카카오 OAuth 토큰 자동 갱신(`refreshKakaoAccessToken`) 및 `system_settings` 자동 저장 매커니즘 구현
  - 신규 주문 상세 보고서 포맷팅(`sendKakaoOrderNotification`): 주문번호, 발주매장, 품목요약, 총수량, 청구금액, 메모, WMS 바로가기 버튼 링크
  - 실시간 연동 검증용 테스트 메시지 발송(`sendKakaoTestMessage`) 기능 구현
- [x] 60.3 서버 액션 및 웹훅/API 라우트:
  - [`actions.ts`](file:///c:/Users/boazn/Projects/WMS/web-app/src/app/%28dashboard%29/settings/notifications/actions.ts): 설정 조회, 저장, ON/OFF 원클릭 토글, 테스트 발송 Server Actions
  - [`/api/notifications/kakao/order`](file:///c:/Users/boazn/Projects/WMS/web-app/src/app/api/notifications/kakao/order/route.ts): 주문 ID 기반 비동기 알림 트리거 API 라우트
  - [`OrderAPP /api/order/route.ts`](file:///c:/Users/boazn/Projects/OrderAPP/dashboard/src/app/api/order/route.ts): 신규 주문 DB 커밋 직후 WMS 카카오 알림 API 안전 비동기 연동
- [x] 60.4 UI 관리자 대시보드 구축 ([`settings/notifications/page.tsx`](file:///c:/Users/boazn/Projects/WMS/web-app/src/app/%28dashboard%29/settings/notifications/page.tsx)):
  - 대형 원클릭 ON/OFF 마스터 스위치 및 실시간 상태 뱃지 (ON 정상작동, OFF 비활성, 토큰 만료, 미설정)
  - REST API Key, Access Token, Refresh Token 설정 폼 및 실시간 "테스트 메시지 발송" 피드백
  - 3분 만에 카카오 토큰 발급받는 단계별 가이드 아코디언 및 실제 전송 메시지 프리뷰 카드 탑재
  - 사이드바 네비게이션([`AppSidebar.tsx`](file:///c:/Users/boazn/Projects/WMS/web-app/src/components/AppSidebar.tsx)): Settings 하위에 `Notifications (카카오톡)` 등록
- [x] 60.5 Next.js 16 프로덕션 빌드(`web-app`, `OrderAPP`) 100% 통과 검증 완료

---

## 🔒 Phase 61: WMS 보안 강화 Phase 1 (Server Actions & API Routes RBAC 가드 전면 적용)
- [x] 61.1 보안 감사 보고서 및 가이드라인 수립 ([`Security_Audit_and_Hardening_Guide.md`](file:///c:/Users/boazn/Projects/WMS/docs/web-app/Security_Audit_and_Hardening_Guide.md))
- [x] 61.2 인증/인가 가드 헬퍼 모듈 구축 ([`guard.ts`](file:///c:/Users/boazn/Projects/WMS/web-app/src/lib/auth/guard.ts)):
  - `requireAuth()`: 로그인 필수 검증
  - `requireAdmin()`: ADMIN 권한 필수 검증
  - `requireManager()`: ADMIN 또는 SUPERVISOR 권한 필수 검증
  - `verifyInternalSecret()`: 시스템 간 API 호출용 Bearer 토큰 검증
- [x] 61.3 12개 Server Action 파일 및 카카오 알림 API 라우트 전면 RBAC 가드 적용
- [x] 61.4 Next.js 16 프로덕션 빌드 통과 및 배포 완료

---

## 🍜 Phase 62: Buldak 라면 Multi 5pk ↔ Single 낱개 해체(De-kitting) 및 가용재고 연동 시스템
- [x] 62.1 기술 설계서(TRD) Section 6.8 작성 ([`03_TRD.md`](file:///c:/Users/boazn/Projects/WMS/docs/web-app/03_TRD.md))
- [x] 62.2 DB 마이그레이션 SQL 작성 ([`20261101080000_add_item_conversions_and_auto_dekit.sql`](file:///c:/Users/boazn/Projects/WMS/supabase/migrations/20261101080000_add_item_conversions_and_auto_dekit.sql)):
  - `item_conversions` 테이블 및 인덱스, RLS 정책 수립
  - Buldak 8종 맛(Original, Carbonara, Cream Carbonara, 2x Spicy, Cheese, Rose, Quatro, Habanero) Description 매칭 기반 1:1 바인딩 시드
  - 방법 1 수동 해체 RPC (`dekit_multi_to_single`): Multi 차감, 전용 로케이션 `LOC-S0105A01`에 Single 입고, `inventory_adjustments` 기록
  - 방법 2 주문할당 자동 해체 RPC (`allocate_single_order_item`): Single 주문 시 물리재고 부족 시 Multi 자동 해체 후 즉시 할당
  - Single 가상 가용재고 계산 함수 (`get_item_virtual_available_stock`)
- [x] 62.3 서비스 및 서버 액션 구축 ([`dekit.service.ts`](file:///c:/Users/boazn/Projects/WMS/web-app/src/services/dekit.service.ts), [`bin-inventory.actions.ts`](file:///c:/Users/boazn/Projects/WMS/web-app/src/app/actions/bin-inventory.actions.ts), [`inventory.service.ts`](file:///c:/Users/boazn/Projects/WMS/web-app/src/services/inventory.service.ts)):
  - Multi ↔ Single 매칭 맵 및 애플리케이션 레벨 트랜잭션/폴백 구현
  - `dekitBundleAction` Server Action (`requireManager` 인가 가드 보호)
  - `getInventoryList` 및 `getItemInventoryList`에 Buldak 번들 메타데이터 및 가용재고(`Single 재고 + Multi 재고 * 5`) 산출 반영
- [x] 62.4 프론트엔드 UI 구축 ([`DeKitDialog.tsx`](file:///c:/Users/boazn/Projects/WMS/web-app/src/components/features/inventory/DeKitDialog.tsx), [`ItemInventoryTable.tsx`](file:///c:/Users/boazn/Projects/WMS/web-app/src/components/features/inventory/ItemInventoryTable.tsx), [`InventoryTable.tsx`](file:///c:/Users/boazn/Projects/WMS/web-app/src/components/features/inventory/InventoryTable.tsx)):
  - Single 행: 가용재고에 `Single 재고 + Multi 재고 * 5` 총 수량 표시 및 `Single: X | Multi: +Y` 상세 보조 라벨 & 툴팁 제공
  - Multi 5pk 행: `De-kit` 원클릭 버튼 및 모달 연동 (해체 수량 선택, 배율 미리보기, 전용 로케이션 `LOC-S0105A01` 입고)
- [x] 62.5 Next.js 16 프로덕션 빌드 및 TypeScript 무결성 검증 100% 완료
- [x] 62.6 OrderAPP 방안 A(단순 가용재고) 연동 완료 ([`OrderAPP /api/items`](file:///c:/Users/boazn/Projects/OrderAPP/dashboard/src/app/api/items/route.ts), [`OrderAPP /api/order`](file:///c:/Users/boazn/Projects/OrderAPP/dashboard/src/app/api/order/route.ts)):
  - `/api/items`: 상품 목록 조회 시 Single 품목 가용재고에 `Single 물리재고 + Multi 가용재고 × 5` 자동 계산 적용
  - `/api/order`: 발주 제출 시 `HARD_LIMIT` 재고 검증에 Multi 연동 가상 가용량 합산 적용하여 낱개 발주 즉시 수용
  - `StockBadge`: 가맹점/바이어에게 복잡한 번들 용어 없이 깔끔하게 `재고 N EA`로 표시되어 가맹점 혼선 완전 방지
  - OrderAPP 빌드 검증 및 GitHub 배포 완료 (`glife-orderapp` commit `583d3c2`)

---

## 🌐 Phase 63: 멀티테넌트 B2B SaaS 제품화 마스터 플랜 및 Phase 1 상세 구현 명세서 수립
- [x] 63.1 B2B SaaS 제품화 마스터 플랜 문서 작성 ([`docs/SaaS_Productization_Master_Plan.md`](file:///c:/Users/boazn/Projects/WMS/docs/SaaS_Productization_Master_Plan.md)):
  - 4대 시스템(`WMS Web`, `WMS Mobile`, `OrderAPP`, `G-Manager`) 멀티테넌시 통합 로드맵 수립
  - 4단계(Phase 1~4) 6개월 진화 계획 및 구독 수익화(Monetization) 티어 설계
- [x] 63.2 Phase 1 상세 개발 명세서 작성 ([`docs/SaaS_Phase1_Implementation_Spec.md`](file:///c:/Users/boazn/Projects/WMS/docs/SaaS_Phase1_Implementation_Spec.md)):
  - Week 1: `tenants`, `tenant_settings` 스키마 및 10대 핵심 테이블 `tenant_id` 백필 & 복합 인덱스, RLS 정책 명세
  - Week 2: Next.js 도메인/서브도메인 기반 테넌트 리졸버, 가상 이메일/고정 UUID 하드코딩 제거, 화이트라벨 브랜딩 주입 명세
  - Week 3: 범용 번들 해체(De-kitting) 관리 GUI(`/master/conversions`) 및 테넌트별 운영 정책 스위치(`/settings`) 명세
  - Week 4: RLS 데이터 격리 침투 테스트 및 2호 테넌트(Acme Food) 30분 온보딩 실증 & Zero-Downtime 회귀 검증 계획 수립
- [x] 63.3 Phase 2 상세 개발 명세서 작성 ([`docs/SaaS_Phase2_Implementation_Spec.md`](file:///c:/Users/boazn/Projects/WMS/docs/SaaS_Phase2_Implementation_Spec.md)):
  - 2D 비주얼 창고 스튜디오 (Drag & Drop Warehouse Builder) & 1클릭 바코드 라벨 일괄 생성
  - 모바일 PDA Offline-First (IndexedDB & Background Sync Worker) 및 산업용 스캐너 SDK 탑재
  - OrderAPP 가맹점/바이어 차등 등급 단가표 및 여신(Credit Limit) 한도 통제 엔진
  - 동적 파동 피킹 (Wave Picking Planner) 및 멀티 오더 카트 분배 (Pick-to-Tote)
- [x] 63.4 Phase 3 상세 개발 명세서 작성 ([`docs/SaaS_Phase3_Implementation_Spec.md`](file:///c:/Users/boazn/Projects/WMS/docs/SaaS_Phase3_Implementation_Spec.md)):
  - 토스페이먼츠/Stripe 정기 구독 결제 웹훅 및 플랜별 기능 제한 가드(Gatekeeper)
  - 30분 셀프 온보딩 위저드 (`/onboarding`) 및 고성능 엑셀 대량 업로드 검증 엔진
  - 카카오 알림톡/SMS 종량제 미터링(Metering) 및 국세청 전자세금계산서 자동 발행 연동
  - 엔터프라이즈 보안 감사 로그(`audit-logs`) 및 인앱 헬프센터 티켓팅
- [x] 63.5 Phase 4 상세 개발 명세서 작성 ([`docs/SaaS_Phase4_Implementation_Spec.md`](file:///c:/Users/boazn/Projects/WMS/docs/SaaS_Phase4_Implementation_Spec.md)):
  - Headless WMS Open REST API & Webhooks 디스패처 (외부 ERP/자체 발주몰 연동)
  - 3PL 다중 화주 일일 파렛트/CBM 보관료 및 입출고 핸들링 피 자동 정산 엔진
  - 공급사 위탁 재고 포털 (Vendor Managed Inventory, VMI)
  - 대규모 부하 테스트, SLA 99.9% 보증 체계 및 3개 유통사 파일럿 온보딩 & 정식 GTM

---

## 📦 Phase 64: 단품(UPC) & 박스(Box Barcode) 듀얼 바코드 체계 구축
- [x] 64.1 DB 스키마 마이그레이션 및 타입 정의 확장:
  - [`supabase/migrations/20261101201500_add_box_barcode_to_items.sql`](file:///c:/Users/boazn/Projects/WMS/supabase/migrations/20261101201500_add_box_barcode_to_items.sql) 작성 (`items.box_barcode` 및 `idx_items_box_barcode` 인덱스)
  - `web-app/src/types/database.ts`, `web-app/src/types/supabase.ts`, `master.service.ts`에 `box_barcode` 타입 반영
- [x] 64.2 WMS Web-App 관리 기능 고도화:
  - [`ItemFormDialog.tsx`](file:///c:/Users/boazn/Projects/WMS/web-app/src/components/features/master/ItemFormDialog.tsx): `Unit UPC (낱개)` 및 `Box Barcode (박스)` 분리 입력 지원
  - [`ItemsTable.tsx`](file:///c:/Users/boazn/Projects/WMS/web-app/src/components/features/master/ItemsTable.tsx): 품목 목록에서 UPC와 `BOX: {box_barcode}` 배지 동시 표시
  - [`actions.ts`](file:///c:/Users/boazn/Projects/WMS/web-app/src/app/(dashboard)/master/items/actions.ts): 단일 등록/수정 및 엑셀 일괄 등록(`bulkCreateItemsAction`)에 `box_barcode` 저장 로직 추가
  - [`items_import_template.csv`](file:///c:/Users/boazn/Projects/WMS/web-app/public/items_import_template.csv): `box_barcode` 헤더 및 샘플 데이터 반영
  - [`ItemBarcodePrintClient.tsx`](file:///c:/Users/boazn/Projects/WMS/web-app/src/app/(dashboard)/master/labels/ItemBarcodePrintClient.tsx): 박스 바코드 검색 필터 및 뱃지 표시
- [x] 64.3 WMS Mobile-App 현장 스캔 엔진 고도화:
  - [`inventory.service.ts`](file:///c:/Users/boazn/Projects/WMS/mobile-app/src/services/inventory.service.ts): `findItemRecord`에 `byBoxBarcode` 매치 추가 (1순위 UPC ➔ 2순위 Box Barcode ➔ 3순위 SKU)
  - [`lookup/page.tsx`](file:///c:/Users/boazn/Projects/WMS/mobile-app/src/app/inventory/lookup/page.tsx): 로케이션 및 품목 조회 시 박스 바코드 스캔 지원 및 카드 표기
  - [`put-away/page.tsx`](file:///c:/Users/boazn/Projects/WMS/mobile-app/src/app/inventory/put-away/page.tsx): 박스 스캔 감지(`📦 Box Barcode Verified`) 및 입고 안내 문구 개선
- [x] 64.4 TRD 기술 설계서 갱신 및 검증 완료:
  - [`docs/web-app/03_TRD.md`](file:///c:/Users/boazn/Projects/WMS/docs/web-app/03_TRD.md) 섹션 8에 듀얼 바코드 표준 명세 추가
  - `web-app` 및 `mobile-app` 양측 TypeScript 컴파일 검증 (`npx tsc --noEmit`) 100% 무결성 통과

---

## 🌐 Phase 65: B2B SaaS 멀티테넌트 코어 구축 - Week 1 (DB Core & Glife 무손실 백필)
- [x] 65.1 [Step 1] 테넌트 관리 테이블 신설 및 Glife 1호 등록 마이그레이션 작성 (`20261102191000_phase1_step1_tenants_and_settings.sql`):
  - `tenants`, `tenant_settings` 테이블 정의 및 인덱스 설정
  - Glife 테넌트(`9df4f04d-b4be-4256-bfa5-aa48c4fd5d13`) 및 기본 설정 자동 삽입
- [x] 65.2 [Step 2] 11개 핵심 비즈니스 테이블 `tenant_id` 추가 및 Glife ID 백필 (`20261102192000_phase1_step2_add_tenant_id_to_tables.sql`):
  - 대상: `clients`, `items`, `inventory`, `locations`, `orders`, `order_items`, `users`, `stores`, `partners`, `item_conversions`, `inventory_adjustments`
  - 기존 레코드 Glife ID 백필 및 신규 삽입용 Glife DEFAULT 부여 (Zero-Downtime 보장)
  - `users.tenant_id`는 슈퍼관리자 지원을 위해 NULL 허용
- [x] 65.3 [Step 3] 테넌트별 초고속 조회를 위한 복합 인덱스(Composite Indexes) 생성 (`20261102193000_phase1_step3_tenant_composite_indexes.sql`)
- [x] 65.4 [Step 4] Supabase Row-Level Security (RLS) 격리 정책 및 슈퍼관리자 우회 함수 적용 (`20261102194000_phase1_step4_tenant_rls_policies.sql`)
- [x] 65.5 Supabase SQL Editor를 통한 순차 마이그레이션 실행 및 데이터 무결성 검증 완료 (Step 1 ~ Step 4 100% 반영)

---

## 🌐 Phase 67: B2B SaaS 멀티테넌트 코어 구축 - Week 3 (De-kitting GUI & Dynamic Config)
- [x] 67.1 [Task 3.2] 범용 De-kit 원자적 PostgreSQL RPC 함수 마이그레이션 (`20261102200000_phase1_task3_dekit_rpc_function.sql`):
  - `public.dekit_bundle_item(...)` 함수 구현 (테넌트 격리, 부모 재고 차감 및 낱개 자식 증액, 감사 로그 자동 기록)
- [x] 67.2 [Task 3.1] 번들 해체(De-kitting) 관리자 GUI 신설 (`/master/conversions`):
  - `services/conversion.service.ts`: 테넌트별 번들 변환 규칙 CRUD 로직 구축
  - `ConversionFormDialog.tsx`: 부모/자식 품목 선택, 환산 배율, 입고 로케이션, 자동 해체 토글 등록 모달
  - `ManualDekitDialog.tsx`: 작업자가 부모 수량을 입력하여 즉시 낱개로 변환하는 원클릭 해체 모달
  - `ConversionsTable.tsx`: 배율 시각화 다이어그램, 자동 해체 토글, 즉시 해체 및 삭제 액션 테이블
  - `ConversionsClient.tsx` & `page.tsx`: 3대 통계 카드(규칙 수, 자동 해체 활성 수, 연계 랙 수) 및 검색 필터 구축
- [x] 67.3 [Task 3.3] 테넌트별 운영 정책 스위치 관리 화면 (`/settings/policy`):
  - `stock_policy` (HARD_LIMIT vs BACKORDER) 스위치
  - `perishable_mode` (FEFO 선석출 강제) 토글
  - `auto_dekit_enabled` 및 기본 해체 입고 랙 선택
- [x] 67.4 사이드바 메뉴 연동 (`AppSidebar.tsx`):
  - `Master Data` ➔ `Conversions (De-kit)`
  - `Settings` ➔ `Operating Policies`
- [x] 67.5 TypeScript 컴파일 검증 및 Next.js 18개 라우트 프로덕션 빌드 100% 통과
## 🌐 Phase 67: B2B SaaS 멀티테넌트 코어 구축 - Week 3 (De-kitting GUI & Dynamic Config)
- [x] 67.1 [Task 3.2] 범용 De-kit 원자적 PostgreSQL RPC 함수 마이그레이션 (`20261102200000_phase1_task3_dekit_rpc_function.sql`):
  - `public.dekit_bundle_item(...)` 함수 구현 (테넌트 격리, 부모 재고 차감 및 낱개 자식 증액, 감사 로그 자동 기록)
- [x] 67.2 [Task 3.1] 번들 해체(De-kitting) 관리자 GUI 신설 (`/master/conversions`):
  - `services/conversion.service.ts`: 테넌트별 번들 변환 규칙 CRUD 로직 구축
  - `ConversionFormDialog.tsx`: 부모/자식 품목 선택, 환산 배율, 입고 로케이션, 자동 해체 토글 등록 모달
  - `ManualDekitDialog.tsx`: 작업자가 부모 수량을 입력하여 즉시 낱개로 변환하는 원클릭 해체 모달
  - `ConversionsTable.tsx`: 배율 시각화 다이어그램, 자동 해체 토글, 즉시 해체 및 삭제 액션 테이블
  - `ConversionsClient.tsx` & `page.tsx`: 3대 통계 카드(규칙 수, 자동 해체 활성 수, 연계 랙 수) 및 검색 필터 구축
- [x] 67.3 [Task 3.3] 테넌트별 운영 정책 스위치 관리 화면 (`/settings/policy`):
  - `stock_policy` (HARD_LIMIT vs BACKORDER) 스위치
  - `perishable_mode` (FEFO 선석출 강제) 토글
  - `auto_dekit_enabled` 및 기본 해체 입고 랙 선택
- [x] 67.4 사이드바 메뉴 연동 (`AppSidebar.tsx`):
  - `Master Data` ➔ `Conversions (De-kit)`
  - `Settings` ➔ `Operating Policies`
- [x] 67.5 TypeScript 컴파일 검증 및 Next.js 18개 라우트 프로덕션 빌드 100% 통과

---

## 🗑️ Phase 68: 카카오톡 알림 기능 및 스키마 완전 영구 제거 (Purge Kakao Notifications)
- [x] 68.1 DB 스키마 및 데이터 삭제 마이그레이션 (`20261102201000_remove_kakao_notification.sql`):
  - `tenant_settings.kakao_notification_enabled` 컬럼 삭제
  - `system_settings` 테이블에서 카카오 관련 모든 레코드 영구 삭제
- [x] 68.2 소스코드 및 UI 컴포넌트 완전 제거:
  - `web-app/src/app/api/notifications/kakao/` 라우트 완전 삭제
  - `web-app/src/app/(dashboard)/settings/notifications/` 대시보드 및 Server Action 완전 삭제
  - `web-app/src/services/kakao.service.ts` 모듈 삭제
  - `web-app/src/types/notifications.ts` 타입 정의 삭제
  - `AppSidebar.tsx` 내비게이션 메뉴에서 카카오 알림톡 항목 제거
  - `tenant/types.ts`, `tenant/resolver.ts`, `PolicyForm.tsx`, `policy/actions.ts`에서 카카오 관련 필드 및 로직 완전 제거
- [x] 68.3 TypeScript 컴파일 및 Next.js 16 프로덕션 빌드 무결성 검증 완료

---

## 🎯 Phase 69: B2B SaaS 멀티테넌트 코어 구축 - Week 4 (보안 침투 검증, QA & 2호 테넌트 온보딩)
- [x] 69.1 [Task 4.2] 가상 2호 테넌트 ('Acme Food Logistics') 온보딩 시드 구축 (`supabase/migrations/20261102210000_phase1_week4_onboard_acme_tenant.sql`):
  - 테넌트 마스터, Sky Blue 브랜딩(#0284c7), USD 통화, HARD_LIMIT 정책 등록
  - 전용 파트너, 클라이언트, 발주 매장 등록
  - 전용 랙 3개(`LOC-A0901A01`, `LOC-A0901A02`, `LOC-S0901A01`) 등록
  - 음료/스낵 품목 3종(코카콜라 24캔 박스, 낱개 캔, 감자칩) 등록
  - 코카콜라 24캔 박스 -> 낱개 캔 De-kit 번들 규칙(Ratio: 24) 및 초기 재고 등록
- [x] 69.2 [Task 4.1] RLS 데이터 교차 조회(Cross-Tenant Leak) 침투 테스트 스크립트 작성 (`scripts/test_rls_penetration.sql`):
  - 6대 보안 시나리오(타 테넌트 품목 조회 차단, 재고 임의 변조 차단, De-kit 규칙 격리, 본인 데이터 정상 가시성, 환경설정 격리) 검증
- [x] 69.3 [Task 4.3] 글라이프 기존 운영 회귀 테스트 스크립트 작성 (`scripts/test_glife_regression.sql`):
  - 기존 Glife 물류센터 품목, 로케이션, 거래처, 재고의 무손실 100% 보존 검증
- [x] 69.4 멀티테넌트 보안 감사 보고서 발행 (`docs/Security_RLS_Audit_Report.md`)

---

## 🍜 G-Manager: Pick Ticket 라면류 [Single] 품목 통합 그룹핑
- [x] Pick Ticket 모달 (`src/app/components/PickTicketModal.tsx`):
  - 라면류 품목 중 `[Single]`이 포함된 모든 아이템(`NS Soon [Single]`, `NS Chapagetti [Single]`, `Buldak Ramyeon [Single]` 등)을 **"Buldak Ramyeon [Single]"** 단일 그룹으로 자동 통합
  - 주문 수량(`qty`) 및 피킹 수량(`pickedQty`) 통합 합산 및 피킹 수량 일괄 분배 지원
  - 하단 세부 내역에 맛/품목명별 수량(`Soon(2), Chapagetti(3), Carbonara(5)` 등) 선명하게 자동 추출 표시
  - Next.js 16 프로덕션 빌드 통과 및 GitHub 푸시 배포 완료 (`240635f`)

---

## 🎨 Phase 70: B2B SaaS 멀티테넌트 고도화 - Phase 2 Week 1 (2D 비주얼 창고 스튜디오 & 로케이션 DDL 확장)
- [x] 70.1 DB 스키마 마이그레이션 (`20261103200000_phase2_week1_warehouse_studio.sql`):
  - `locations` 테이블에 `pos_x`, `pos_y`, `rotation`, `temperature_zone` 컬럼 신설
  - `warehouse_layouts` (테넌트별 도면 및 캔버스 직렬화 데이터) 테이블 신설 및 RLS 격리 정책 부여
  - 기존 Glife 물류센터 기본 레이아웃 시드 자동 삽입
- [x] 70.2 TypeScript 타입 및 스키마 인터페이스 확장:
  - `web-app/src/types/warehouse-studio.ts` (스튜디오 노드, 요소 타입, 좌표, 랙 속성, 그리드 설정)
  - `web-app/src/types/database.ts` 및 `supabase.ts`에 `warehouse_layouts` 및 `locations` 신규 컬럼 반영
- [x] 70.3 창고 스튜디오 서비스 및 Server Action 구축:
  - `web-app/src/services/warehouse-studio.service.ts` (도면 저장/로드, 랙 기반 로케이션 일괄 생성 및 DB upsert)
  - `web-app/src/app/(dashboard)/master/warehouse-studio/actions.ts`
- [x] 70.4 2D 인터랙티브 드래그 앤 드롭 캔버스 UI 구축 (`/master/warehouse-studio`):
  - `StudioToolbox.tsx`: 랙(Rack), 스테이징(Staging), 저온구역(Cold Zone), 출고패킹(Dock), 벽체(Wall) 드래그 팔레트
  - `WarehouseStudioCanvas.tsx`: SVG/Canvas 기반 인터랙티브 그리드, 줌/팬, 노드 스냅 및 회전
  - `StudioPropertyPanel.tsx`: 단수(1~5단), 칸수(1~4칸), 구역명, 온도대 실시간 속성 편집기
  - `BuildLocationsDialog.tsx`: 캔버스 배치 랙 기반 원클릭 로케이션 바코드 생성 및 라벨 인쇄 연계
- [x] 70.5 사이드바 메뉴 연동 (`AppSidebar.tsx`): Master Data 하위 `Warehouse Studio` 추가
- [x] 70.6 Next.js 16 프로덕션 빌드 검증 및 무결성 확인 완료 (전체 18개 라우트 100% 통과)

---

## 📱 Phase 71: SaaS Phase 2 - Week 3 (Mobile-App 오프라인 우선 IndexedDB 동기화 아키텍처)
- [x] 71.1 Dexie.js 기반 모바일 IndexedDB 로컬 스토리지 구축 (`mobile-app/src/offline/db.ts`):
  - `pendingActions` (미전송 트랜잭션 큐: PICK, PUTAWAY, TRANSFER, COUNT)
  - `cachedItems`, `cachedLocations`, `cachedInventory` 마스터 및 로컬 재고 캐시 테이블
- [x] 71.2 로컬 데이터 프리패칭 및 캐시 매니저 (`mobile-app/src/offline/cache-manager.ts`):
  - 작업 시작 전 품목/로케이션/할당 작업 사전 캐싱 및 오프라인 바코드 검색 엔진 (UPC/Box/SKU/Location)
- [x] 71.3 백그라운드 재연결 자동 동기화 워커 (`mobile-app/src/offline/sync-worker.ts`):
  - `online` 이벤트 감지 및 미동기화 큐 순차(FIFO) 서버 전송 및 상태 리스너 시스템
- [x] 71.4 현장 작업(피킹, 적치, 로케이션 이동) 오프라인 우선 액션 연동:
  - 온라인 우선 시도 후 네트워크 단절 시 IndexedDB 큐잉 및 낙관적 로컬 재고 반영 (0-latency)
  - Put-away, Transfer, Picking Run에 오프라인 캐시 조회 및 액션 fallback 통합
- [x] 71.5 네트워크 상태 인디케이터 UI (`mobile-app/src/components/NetworkStatusIndicator.tsx`):
  - 실시간 오프라인/온라인 상태 감지, 미동기화 건수 뱃지 및 수동 [지금 동기화] 지원 (RootLayout 마운트)
- [x] 71.6 TypeScript 무결성 검증 및 Next.js 16 프로덕션 빌드 통과 (전체 24개 라우트 100% 빌드 완료)

---

## ⚡ Phase 72: SaaS Phase 2 - Week 4 (산업용 스캐너 SDK & 2D TSP 최단 피킹 경로 엔진)
- [x] 72.1 Zebra DataWedge & 산업용 PDA 하드웨어 스캐너 SDK (`mobile-app/src/lib/hardware-scanner/`):
  - Zebra DataWedge Broadcast Intent 리스너 (`com.symbol.datawedge.data_string`)
  - Honeywell / PointMobile / Android WebView JavascriptInterface 브릿지 연동
  - 통합 하드웨어 스캐너 훅 (`useHardwareScanner.ts`) 구축 및 50ms 즉시 응답성 보장
- [x] 72.2 2D 공간 좌표 기반 TSP 최단 피킹 경로 계산 엔진 (`mobile-app/src/lib/routing/tsp-picker.ts`):
  - 로케이션 실측 좌표(`pos_x`, `pos_y`) 및 온도대(`temperature_zone`) 데이터 연동
  - Cold Chain Gate(상온 -> 냉장 -> 냉동) 선행 후 구역별 Nearest Neighbor + 2-Opt TSP 알고리즘 적용
  - 이전 작업 위치 기반 실시간 상대 거리(m) 및 네비게이션 방위각(전방/좌측/우측/후방) 연산
- [x] 72.3 모바일 피킹 러너 UI 고도화 (`mobile-app/src/app/picking/run/PickingRunClient.tsx`):
  - 실시간 네비게이션 가이드 배너 (목표 랙, 화살표, 전방 이동 거리 미터, 온도대 인디케이터)
  - 산업용 스캐너 연결 상태 뱃지 (Zebra DataWedge / HID Scanner) 및 소프트 레이저 트리거 연동
- [x] 72.4 현장 스캔 뷰어/적치/이동 화면(`lookup`, `put-away`, `transfer`) 하드웨어 스캐너 SDK 전면 적용
  - `useBarcodeScanner` 래퍼를 통한 하위 호환성 유지 및 DataWedge + 50ms HID 통합
- [x] 72.5 TypeScript 컴파일 및 Next.js 16 프로덕션 빌드 무결성 검증 (mobile-app 24/24 라우트, web-app 16/16 라우트 100% 빌드 완료)

---

## 🛒 Phase 73: SaaS Phase 2 - Week 5 (B2B 수주몰 OrderAPP 등급별 단가/여신 한도 엔진)
- [x] 73.1 B2B 고객/매장별 등급 및 단가표 스키마 확장 (`supabase/migrations/20261103213000_phase2_week5_tiered_pricing_and_credit_limit.sql`):
  - `stores` 테이블에 `price_tier`(VIP, WHOLESALE, STANDARD, RETAIL), `credit_limit`(여신 한도), `outstanding_balance`(현재 미수금) 컬럼 추가
  - 등급별 / 가맹점별 특수 차등 단가표 테이블 `store_item_prices` 및 테넌트 격리 RLS 구축
- [x] 73.2 여신 한도(Credit Limit) & 미수금 실시간 검증 엔진 및 PostgreSQL RPC 구현:
  - `check_store_credit_limit`: 발주 전/발주 시 `(신규 발주액 + 미수금) > 여신 한도` 초과 여부 자동 차단 검증
  - `apply_store_credit_charge`: 발주 승인 시 원자적 미수금 누적 반영
- [x] 73.3 계층적 B2B 단가 해석 서비스 (`web-app/src/services/pricing.service.ts`):
  - 1순위 매장 특수 지정가 ➔ 2순위 등급별 지정가 ➔ 3순위 마스터 UOM 기본가 순차 해석
- [x] 73.4 가맹점 관리 UI 및 B2B 특수 단가표 관리 모듈 구현:
  - `StoresTable.tsx`: 등급 뱃지(VIP/WHOLESALE/STANDARD), 여신 한도 및 미수금 소진율 프로그레스 바 시각화
  - `StoreFormDialog.tsx`: 등급, 여신 한도, 초기 미수금 설정 입력 폼 연동
  - `web-app/src/app/(dashboard)/master/pricing/page.tsx`: 등급별/매장별 특수 단가표(`PricingTable.tsx`, `PricingFormDialog.tsx`) 등록/수정/삭제 모듈 신설
  - `OrdersTable.tsx` & `OrderDetailsDialog.tsx`: 주문 목록/상세에 거래처 등급 및 여신 한도 초과 위험 경고 뱃지 연동
  - 사이드바 메뉴 연동 (`AppSidebar.tsx`): Master Data 하위 `Pricing & Tiers` 추가
- [x] 73.5 TypeScript 및 프로덕션 빌드 무결성 검증 (web-app 17개 라우트, mobile-app 24개 라우트 100% 빌드 완료)

---

## 🌊 Phase 74: SaaS Phase 2 - Week 6 (동적 파동 출고 Wave Picking & 다중 카트 피킹 Pick-to-Tote)
- [x] 74.1 파동 출고(Wave Picking) 스키마 DDL 및 웨이브 플래너 (`supabase/migrations/20261103220000_phase2_week6_wave_picking_and_pick_to_tote.sql`):
  - `picking_waves` 테이블 (웨이브 번호, 상태, 보관 구역, 주문/품목/수량 집계)
  - `wave_orders` 테이블 (웨이브-주문-카트 토트 바구니 1~8 매핑 및 토트 바코드 부여)
  - PostgreSQL RPC 함수 `create_picking_wave`, `complete_picking_wave` 구현 및 테넌트 격리 RLS 적용
- [x] 74.2 다중 오더 품목 통합 집계 및 2D TSP 최적 동선 엔진 (`web-app/src/services/wave.service.ts` & `mobile-app/src/services/wave.service.ts`):
  - 동일 로케이션/품목 수량 일괄 피킹(Consolidation) 후 토트별 분배 리스트 생성
  - Cold Chain 우선순위(상온 ➔ 냉장 ➔ 냉동) 및 2D TSP 최단 동선 정렬
- [x] 74.3 다중 오더 카트 분배 피킹 (Pick-to-Tote) 모바일 UI 및 토트 검증 스캔 바인딩:
  - `mobile-app/src/app/picking/wave/run/WaveRunClient.tsx`: 4~8분할 카트 토트 그래픽 HUD, 랙 위치/품목 바코드 확인 후 토트 번호(`TOTE-01`~`TOTE-08`) 투입 스캔 검증
  - `mobile-app/src/app/picking/page.tsx`: WAVE PICK 탭 및 SINGLE ORDERS 탭 듀얼 모드 연동
  - 모바일 API 엔드포인트: `/api/picking/waves`, `/api/picking/wave`, `/api/picking/wave/complete`
- [x] 74.4 웹 관리자 웨이브 출고 현황 콘솔 및 대시보드 (`web-app/src/app/(dashboard)/orders/waves/page.tsx`):
  - `WaveConsoleTable.tsx` & `CreateWaveDialog.tsx`: 미출고 주문 선택 후 원클릭 웨이브 생성 및 출고 완료 일괄 처리
  - 사이드바 메뉴 연동 (`AppSidebar.tsx`): Orders 하위 `Wave Picking` 메뉴 추가
- [x] 74.5 TypeScript 및 프로덕션 빌드 무결성 검증 (web-app 18개 라우트, mobile-app 28개 라우트 100% 빌드 완료)

---

## 💳 Phase 80: SaaS Phase 3 - Week 1 (정기 구독 결제 & 테넌트 플랜 게이트키퍼 엔진)
- [x] 80.1 정기 구독 및 청구 인보이스 스키마 DDL (`supabase/migrations/20261103230000_phase3_week1_subscriptions_and_gatekeeper.sql`):
  - `tenant_subscriptions` 테이블 (플랜 등급: STARTER/PRO/ENTERPRISE, 결제 주기: MONTHLY/ANNUAL, 빌링키, 카드사 정보)
  - `billing_invoices` 테이블 (월별 청구 인보이스, 기본료, 사용량 합산, 결제 상태)
  - 테넌트 격리 RLS 정책 및 기존 테넌트(glife/acme) 기본 구독 레코드 시딩
- [x] 80.2 플랜별 기능 제한 매트릭스 & 게이트키퍼 모듈 (`web-app/src/lib/billing/plans.ts`):
  - 플랜 정의: STARTER (19만/월), PRO (49만/월 - 15% 연간할인), ENTERPRISE (120만/월)
  - `canAccessFeature(currentPlan, featureKey)`: 2D스튜디오/오프라인싱크/Zebra스캐너/차등단가/웨이브피킹/감사로그 계층적 권한 제어
- [x] 80.3 기능 제한 알림 모달 컴포넌트 (`web-app/src/components/features/billing/FeatureGateModal.tsx`):
  - 상위 플랜 전용 기능 클릭 시 플랜별 혜택 비교 및 원클릭 [플랜 업그레이드] 다이얼로그
- [x] 80.4 구독 및 인보이스 관리 콘솔 (`web-app/src/app/(dashboard)/settings/billing/page.tsx`):
  - `BillingDashboardClient.tsx`: 현재 이용 플랜, 결제 수단, 다음 결제일, 월간/연간 스위처, 플랜 즉시 변경 및 영수증 내역 표출
  - 사이드바 메뉴 연동 (`AppSidebar.tsx`): Settings 하위 `Billing & Plans` 추가
- [x] 80.5 결제 웹훅 API (`/api/billing/webhook/route.ts`):
  - 정기 결제 승인/갱신 이벤트 수신, 인보이스 자동 발행 및 구독 기간 연장 처리
- [x] 80.6 TypeScript 무결성 검증 및 Next.js 16 빌드 완료 (web-app 19개 라우트, mobile-app 28개 라우트 100% 통과)

---

## 🧙 Phase 81: SaaS Phase 3 - Week 2 (30분 셀프 온보딩 마법사 & 엑셀 일괄 업로드 검증 엔진)
- [x] 81.1 5단계 셀프 온보딩 마법사 GUI (`web-app/src/app/onboarding/page.tsx`):
  - Step 1: 테넌트 브랜딩 (회사명, 로고 파일 업로드, 브랜드 컬러 테마)
  - Step 2: 엑셀 마스터 품목 업로드 & 실시간 검증
  - Step 3: 간이 창고 구획 마스터 생성 (기본 로케이션 자동 빌드)
  - Step 4: 매장/거래처 등록
  - Step 5: 온보딩 완료 및 시험 발주/피킹 튜토리얼
- [x] 81.2 대용량 엑셀 일괄 임포터 & 실시간 에러 하이라이터 (`excel-bulk-importer.ts`):
  - SheetJS(`xlsx`) 기반 초고속 파서 및 누락/중복/타입 실시간 에러 그리드 하이라이터
  - 표준 엑셀 템플릿 다운로드 생성기 (`generateItemTemplateExcel`)
- [x] 81.3 테넌트 최초 로그인 시 온보딩 미완료 리다이렉트 미들웨어 바인딩 (`middleware.ts`):
  - `tenant.settings.onboarding_completed === false`인 관리자 로그인 시 `/onboarding`으로 안전하게 유도
  - 사이드바 Settings 메뉴에 `Setup Wizard (Onboarding)` 빠른 링크 제공
- [x] 81.4 TypeScript 및 프로덕션 빌드 검증 (36개 라우트 100% 컴파일 완료)

---

## 🛠️ Phase 82: web-app OrderDetailsDialog 닫기(X) 버튼 및 Status 드롭다운 겹침 해결
- [x] 82.1 [`OrderDetailsDialog.tsx`](file:///c:/Users/boazn/Projects/WMS/web-app/src/components/features/orders/OrderDetailsDialog.tsx):
  - `DialogHeader`에 우측 여백(`pr-12`) 안전 구역을 확보하여 닫기(`✕`) 버튼과의 물리적 충돌 차단
  - 타이틀 영역과 상태(Status) 드롭다운을 `flex-col sm:flex-row justify-between` 구조로 재배치하여 클릭 오작동 방지 및 시인성 향상
- [x] 82.2 Next.js 16 프로덕션 빌드 검증 통과 및 Git 커밋 완료

---

## 📊 Phase 83: SaaS Phase 3 - Week 3 (WMS 자원 종량제 미터링 & 부가 사용량 정산 엔진)
> **설계 원칙**: 카카오 비즈메시지/알림톡을 완전히 배제하고, WMS 핵심 자원(추가 PDA 작업자 계정 및 월 처리 주문 초과량)에 집중한 순수 B2B 미터링 구축.
- [x] 83.1 테넌트 자원 사용량 미터링 스키마 DDL (`tenant_usage_meters`):
  - `metric_type`: `ADDITIONAL_SEAT`(추가 현장 PDA 계정), `ORDER_OVERAGE`(월 주문량 초과분)
  - 월별/테넌트별 복합 유니크 제약 및 원자적 카운팅
- [x] 83.2 종량제 집계 서비스 (`usage-meter.service.ts`):
  - 플랜별 기본 제공 한도(Starter: 작업자 3명 / 월 주문 1,000건, Pro: 작업자 10명 / 월 주문 10,000건) 대비 초과 사용량 산출
  - 당월 예상 추가 청구액 실시간 계산기
- [x] 83.3 빌링 콘솔 자원 사용량 모니터링 UI (`BillingDashboardClient.tsx`):
  - 플랜 한도 대비 작업자 계정 및 주문 처리량 진행도(Progress Bar) 게이지
  - 초과 예상 금액 및 다음 결제 청구 예정 내역 실시간 표시
- [x] 83.4 TypeScript 무결성 검증 및 Next.js 프로덕션 빌드 (27개 전 라우트 컴파일 통과)

---

## 🛡️ Phase 84: SaaS Phase 3 - Week 4 (전사 보안 감사 로그 Audit Logs & 인앱 헬프센터/지원 위젯)
- [x] 84.1 불변 보안 감사 로그 및 고객지원 티켓 스키마 DDL (`supabase/migrations/20261105220000_phase3_week4_audit_logs_and_support.sql`):
  - `audit_logs` 테이블 (작업자, 행위 유형, 엔티티, JSON Diff 스냅샷, Append-Only 불변 원장, RLS 적용)
  - `support_tickets` 테이블 (1:1 기술 지원 및 장애 문의 티켓팅)
  - 초기 Glife 및 Acme 보안 감사 로그 시드
- [x] 84.2 감사 로그 및 고객지원 서비스 (`audit-log.service.ts`, `support-ticket.service.ts`):
  - 실시간 감사 로그 필터링 조회 및 ISO-27001 규정 준수용 CSV 보고서 내보내기 엔진
  - 1:1 지원 티켓 접수 액션 및 4대 3분 퀵 튜토리얼 가이드 제공
- [x] 84.3 전사 보안 감사 로그 관리 콘솔 (`/settings/audit-logs`, `AuditLogsClient.tsx`):
  - 작업 유형/엔티티/검색어 필터, 작업자 뱃지, JSON Diff 모달 다이얼로그
  - Enterprise 플랜 게이트키퍼 연동 (Starter/Pro 플랜 업그레이드 안내 배너 및 데모 프리뷰)
- [x] 84.4 인앱 헬프센터 위젯 (`HelpCenterDialog.tsx` & `AppSidebar.tsx`):
  - 사이드바 푸터에 1-클릭 `Help & Support` 모달 연동
  - 3분 완성 실무 동영상/문서 가이드, 1:1 티켓 접수 폼, 내 문의 내역 실시간 확인 탭
- [x] 84.5 TypeScript 무결성 검증 및 Next.js 16 프로덕션 빌드 (28개 전 라우트 컴파일 100% 완료)

---

## 🔌 Phase 85: SaaS Phase 4 - Week 1~2 (Headless WMS: Open REST API Gateway & Webhook 엔진)
- [x] 85.1 테넌트 API 키 및 웹훅 엔드포인트 스키마 DDL (`supabase/migrations/20261105230000_phase4_week1_open_api_and_webhooks.sql`):
  - `tenant_api_keys` 테이블 (SHA-256 해시 비밀키, 권한 스코프, 분당 호출 한도, RLS 적용)
  - `tenant_webhooks` 테이블 (HMAC 서명 시크릿, 구독 이벤트, 발송 상태 코드 추적)
  - Glife 초기 데모 API 키 시딩
- [x] 85.2 API Key 인증 미들웨어 & HMAC Webhook 발송 엔진 (`api-auth.ts`, `webhook-dispatcher.ts`):
  - Bearer `wms_live_...` 키 추출, SHA-256 해시 검증 및 권한 스코프 확인
  - `order.created`, `order.fulfilled`, `inventory.adjusted`, `stock.low` 이벤트 발생 시 HMAC-SHA256(`X-WMS-Signature`) 서명 첨부 비동기 Webhook 푸시
- [x] 85.3 Headless WMS Open REST API 엔드포인트 (`/api/v1/...`):
  - `GET /api/v1/inventory`: SKU/로케이션별 실시간 가용 재고 및 유통기한 조회 API
  - `GET /api/v1/orders`: 테넌트 최근 주문 목록 조회 API
  - `POST /api/v1/orders`: 외부 ERP/쇼핑몰에서 WMS로 신규 발주 직접 인입 API (주문/주문상세 생성, 감사 로그 기록, `order.created` 웹훅 즉시 발행)
  - `GET /api/v1/orders/[orderNo]`: 주문 피킹 및 출고 진행 현황 실시간 추적 API
- [x] 85.4 개발자 콘솔 및 빠른 연동 가이드 (`/settings/developer`, `DeveloperSettingsClient.tsx`):
  - API 키 신규 발급 (1회성 원본 비밀키 노출 및 복사), 폐기 기능
  - 웹훅 엔드포인트 등록 및 실시간 Ping 테스트 발송 기능
  - 엔드포인트별 cURL 코드 스니펫 및 파라미터 퀵 레퍼런스
  - 사이드바 Settings 하위 `Developer & Open API` 메뉴 연동
- [x] 85.5 TypeScript 무결성 검증 및 Next.js 프로덕션 빌드 (32개 전체 라우트 100% 컴파일 통과)

---

## 🏬 Phase 86: SaaS Phase 4 - Week 3 (3PL 물류 정산 엔진: 일일 파렛트/CBM 보관료 & 입출고 작업비 청구)
- [x] 86.1 3PL 요율 계약 및 일일 정산 원장 스키마 DDL (`supabase/migrations/20261105240000_phase4_week3_3pl_billing_engine.sql`):
  - `client_billing_contracts` 테이블 (상온/냉장 파렛트 일일 보관료, CBM 보관료, 입고 하역비, 출고 피킹/포장비 계약 요율표)
  - `third_party_logistics_ledger` 테이블 (일별 상온/냉장 파렛트 점유수, 입출고 작업량, 일일 합산 수수료 스냅샷)
  - `calculate_daily_3pl_settlement` PostgreSQL RPC 정산 집계 함수 (자정 크론 실행 지원)
  - 초기 Food Depot 및 Cosmetics Co 계약 및 최근 3일 정산 시드
- [x] 86.2 3PL 정산 서비스 및 계산기 (`three-pl-billing.service.ts`):
  - 화주사별 계약 요율 조회/저장, 월간 합산 지표 집계
  - 수동 일일 정산 트리거 및 화주사 월간 정산 명세서 CSV 생성기
- [x] 86.3 3PL 다중 화주 물류비 정산 콘솔 (`/master/clients/billing`, `ThreePlBillingClient.tsx`):
  - 4대 KPI 요약 카드 (총 위탁 화주사, 당월 보관료, 입출고 하역/피킹비, 총 정산 청구액)
  - 화주사별 평균 점유 파렛트, 보관료, 출고량, 작업비 테이블 표출
  - [일별 상세] 모달: 날짜별 파렛트/작업량 명세 및 CSV 다운로드
  - [요율 계약 설정] 모달: 6대 보관/하역 단가 인라인 수정 및 실시간 반영
  - `ClientsTable` 상단 툴바에 `3PL 물류비 정산 콘솔` 바로가기 버튼 탑재
- [x] 86.4 TypeScript 무결성 검증 및 Next.js 16 프로덕션 빌드 (33개 전체 라우트 100% 컴파일 통과)

---

## 🏭 Phase 87: SaaS Phase 4 - Week 4 (공급사 위탁 재고 협업 포털 Vendor Managed Inventory, VMI)
- [x] 87.1 공급사 권한 분기 및 사전 입고 예정(ASN) 스키마 DDL (`supabase/migrations/20261105250000_phase4_week4_vendor_vmi_portal.sql`):
  - `user_role` enum에 `'VENDOR'` 공급사 전용 권한 추가
  - `users.partner_id` FK 매핑 (공급사 담당자와 파트너 원장 연결)
  - `inbound_shipment_notices` (ASN 헤더 원장: 입고예정일, 운송사, 송장, 상태)
  - `inbound_shipment_notice_items` (ASN 품목 상세: 예정수량, 검수수량, LOT, 유통기한)
  - 테넌트 및 공급사 격리 RLS 정책 적용 및 데모 ASN 시드
- [x] 87.2 VMI 재고 소진율 분석 & ASN 처리 서비스 (`vendor-vmi.service.ts`):
  - 자사 납품 SKU 실시간 가용 재고 및 안전재고 대비 소진율(%) 계산기
  - 30일 일평균 출고량 추이 기반 품절 예상일자(Runout Date, D-Day) 실시간 예측
  - 사전 입고 예정 통지(ASN) 신규 제출 및 감사 로그 연동
- [x] 87.3 공급사 VMI 대시보드 콘솔 (`/vendor/vmi`, `VendorVmiClient.tsx`):
  - 4대 KPI 카드 (위탁 품목수, 가용 재고 총합, 보충 권고/위험 품목수, 입고 진행중 ASN)
  - 공급사 셀렉터 (파트너별 위탁 재고 즉시 전환)
  - [실시간 재고 & 소진율 분석] 탭: 소진/충족 프로그레스 바 및 품절 D-Day 경보
  - [사전 입고 예정(ASN) 관리] 탭: ASN 목록, [신규 ASN 등록] 모달 다이얼로그
  - 사이드바 Master Data 하위 `Vendor VMI Portal` 메뉴 연동
- [x] 87.4 TypeScript 무결성 검증 및 Next.js 16 프로덕션 빌드 (34개 전체 라우트 100% 컴파일 통과)

---

## 🎯 Phase 88: SaaS Phase 4 - Week 5~6 (엔터프라이즈 동시성 부하 테스트 & SLA 99.9% 고가용성 검증 및 파일럿 런칭 패키지)
- [x] 88.1 SLA 99.9% 엔터프라이즈 헬스체크 & 모니터링 API (`web-app/src/app/api/health/route.ts`):
  - Supabase DB 연결 상태 및 왕복 레이턴시(ping latency ms) 실시간 측정
  - 런타임 메모리 사용량 (heapUsed, heapTotal, rss) 및 프로세스 업타임 추적
  - SLA 가용성 상태 판정 (`HEALTHY`, `DEGRADED`, `UNHEALTHY`) 및 RFC 호환 JSON 응답
  - `X-SLA-Status`, `X-Response-Time-Ms`, 캐시 방지 헤더 구성
- [x] 88.2 동시성 & 고부하 성능 테스트 슈트 (`scripts/load-test-k6.js`, `scripts/run-load-simulation.js`, `scripts/run-load-test.ps1`):
  - k6 테스트 스크립트: 100개 가맹점 동시 발주 인입 (300 TPS 목표, 0% 락 경합 및 무오류 검증), 30명 작업자 연속 바코드 스캔 (p95 < 150ms), SLA 가용성 프로브
  - 독립형 Node.js 부하 시뮬레이터: 외부 바이너리 없이 100 동시성, TPS, Min/Max/Avg/p50/p95/p99 지연 시간 및 SLA 성공률 자동 리포팅
  - PowerShell 원클릭 실행 래퍼 스크립트 연동
- [x] 88.3 파일럿 고객 온보딩 및 GTM 런칭 패키지 (`docs/Pilot_Onboarding_and_GTM_Guide.md`):
  - 3대 타깃 유통사(수도권 냉동/냉장 도매사, 프랜차이즈 3PL사, 수입 가공식품 도매사) 프로필 & 페인포인트 매핑
  - 2주 초고속 온보딩 SOP (30분 마법사, 2D 맵핑 & 라벨링, PDA 실무 교육, VMI/3PL 가동, Shadow Run)
  - 파일럿 50% 할인 프로모션 계약 조건 & SLA 99.9% 고가용성 보증/크레딧 환급 조항
  - B2B 콜드 아웃바운드 이메일 템플릿 및 성공 사례(Case Study) 인터뷰 설문지
- [x] 88.4 TypeScript 무결성 검증 및 Next.js 16 프로덕션 빌드 (35개 전체 라우트 100% 컴파일 통과)

---

## 🗑️ Phase 89: 주문 논리 삭제(Soft Delete) & 휴지통(Trash) 및 복원(Restore) 시스템
- [x] 89.1 [설계] TRD-003 업데이트 (`docs/web-app/03_TRD.md` Section 6.7):
  - Soft Delete & Trash / Restore 데이터 모델, API 시그니처 및 UI/UX 정책 명세
- [x] 89.2 [DB] Supabase 마이그레이션 DDL 스크립트 작성 (`supabase/migrations/20261113223000_add_orders_deleted_at_soft_delete.sql`):
  - `orders.deleted_at` 컬럼 및 `idx_orders_deleted_at` 인덱스 정의
- [x] 89.3 [서비스/액션] 안전한 삭제 및 복원 계층 구현 (`orders.service.ts`, `orders/actions.ts`):
  - `softDeleteOrder`: 주문 논리 삭제 (status='CANCELED', deleted_at 갱신 및 이전 상태 보관)
  - `restoreOrder`: 휴지통에서 활성 주문으로 1-Click 복원 (이전 상태 복구, deleted_at=null)
  - `permanentlyDeleteOrder`: ADMIN 전용 완전 영구 삭제 처리
  - `getOrders`: `view='active' | 'trash'` 필터링 지원
- [x] 89.4 [UI] 주문 테이블 휴지통 탭 및 복원/영구삭제 액션 (`OrdersTable.tsx`, `OrderDetailsDialog.tsx`):
  - 상단 `Active Orders` / `Trash (휴지통)` 전환 탭 지원
  - 휴지통 모드 전용 안내 배너 및 `복원(Restore)` / `영구 삭제(Permanent Delete)` 2단 액션
  - 상세 모달 및 테이블 행 삭제 안내 문구를 휴지통 안전 보관 안내로 개편
- [x] 89.5 아키텍처 및 TypeScript 무결성 검증 (`validate-arch.ps1`, `tsc --noEmit` 통과)

## 🚫 Phase 90: 주문 카테고리별 부분 취소(Category Partial Cancel) & 인보이스 결번(Void) 보존 시스템
- [x] 90.1 [설계] TRD-003 업데이트 (`docs/web-app/03_TRD.md` Section 6.8):
  - 카테고리별 부분 취소 데이터 모델(`cancelled_categories JSONB`), 인보이스 결번 보존 정책, 청구/피킹 분기 및 복원 정책 명세
- [x] 90.2 [DB] Supabase 마이그레이션 DDL 스크립트 작성 (`supabase/migrations/20261114080000_add_cancelled_categories_to_orders.sql`):
  - `orders.cancelled_categories` JSONB 컬럼 정의 및 note 폴백 연동
- [x] 90.3 [타입] TypeScript DB 인터페이스 갱신 (`database.ts`, `supabase.ts`, `orders.service.ts`):
  - `cancelled_categories?: string[] | null` 및 `item.category` 추가
- [x] 90.4 [서비스/액션] 카테고리 부분 취소 및 복원 엔진 구현 (`orders.service.ts`, `orders/actions.ts`):
  - `cancelOrderCategory`: 카테고리 부분 취소, 모든 카테고리 취소 시 `status = CANCELED` 전환
  - `uncancelOrderCategory`: 카테고리 복원 및 청구 금액/상태 재산입
  - `parseCancelledCategories`: DB 컬럼 및 note 태그 하이브리드 파싱
- [x] 90.5 [UI] 주문 상세 다이얼로그 및 테이블 UI 개편 (`OrderDetailsDialog.tsx`, `OrdersTable.tsx`):
  - Category Filter & Cancel Bar (`ALL`, `GROCERY`, `GENERAL`, `FROZEN`)
  - 각 카테고리별 `[Cancel Category]` / `[Restore Category]` 원클릭 버튼 및 확인 다이얼로그
  - 취소된 카테고리의 인보이스 번호 `[VOID]` 결번 뱃지 보존 표시
  - 취소된 품목 취소선 및 활성 품목 기준 금액(Subtotal/Net Total) 재계산
- [x] 90.6 [G-manager] G-manager 주문 서비스 및 인보이스/피킹 티켓 연동 (`ordersService.ts`, `InvoiceModal.tsx`, `PickTicketModal.tsx`, `route.ts`):
  - `cancelledCategories` 반영: 취소된 카테고리 인보이스 결번(VOID) 표기, 피킹 리스트 취소 마킹 및 API 처리
- [x] 90.7 아키텍처 및 TypeScript 무결성 검증 (`tsc --noEmit` 통과)

---

## 🏢 Phase 91: CJ Pallet Storage 총 슬롯 정합성(768) 및 Occupied/Vacant 필터 인터랙션 교정
- [x] 91.1 `pallet-storage.service.ts`: `getWarehousePalletSummary()`에서 일반 WMS 랙(LOC-*) 69개를 제외하고 CJ 768 표준 규격(`^[1-3]-[LR]-[0-9]{2}-(FLOOR|[ABC])$`)만 정확히 필터링하도록 수정 (Total Slots: 768, Vacant Slots: 484, 점유율 37.0% 정상화)
- [x] 91.2 `PalletStorageClient.tsx`: Facing Corridor (↔️ Facing L/R) 뷰 렌더링 루프에 `statusFilter`(`isFilteredOut`) 조건 연동 (Occupied 선택 시 보관 슬롯 강조 & 빈 슬롯 디밍, Vacant 선택 시 빈 슬롯 강조 & 보관 슬롯 디밍)
- [x] 91.3 `PalletStorageClient.tsx`: 상단 `All Slots / Occupied / Vacant` 토글 버튼 액티브 스타일 및 슬롯 카운트 요약 문구(`(Occupied only)` / `(Vacant only)`) 시각화 개선
- [x] 91.4 `supabase/migrations/20261122000000_fix_v_warehouse_summary_cj_slots.sql` 마이그레이션 생성
- [x] 91.5 Next.js 16 프로덕션 빌드 무결성 검증 통과 및 Vercel 프로덕션 배포 완료 (`https://glife-web-app.vercel.app`)

---

## 🏷️ Phase 92: web-app 창고 위치정보 표기 형식 간소화 (`1L-04F` 표준 규격화)
- [x] 92.1 `lib/location.ts`: `formatDisplayLocation` 정규식 고도화 (Aisle-Side-Bay-Level 구조를 `1L-04F`, `1L-04A` 컴팩트 포맷으로 변환, "FLOOR" 및 "FL"은 "F"로 통일) 및 역변환 함수 `parseToDatabaseLocation` 추가
- [x] 92.2 `LocationsTable.tsx`: 로케이션 마스터 테이블 Location Code 배지에 `formatDisplayLocation` 적용 (`1-L-04-FLOOR` ➔ `1L-04F`)
- [x] 92.3 `PalletStorageClient.tsx`: 팔레트 마스터 리스트 테이블의 Location 컬럼에 `formatDisplayLocation` 적용
- [x] 92.4 `InventoryTable.tsx`: 재고 현황 테이블 및 엑셀 내보내기 시트의 Location 표기에 `formatDisplayLocation` 적용
- [x] 92.5 `AuditTable.tsx`, `ItemInventoryTable.tsx`, `InventoryReportsView.tsx`: 재고 실사 감사 로그, 품목별 재고 팝오버, 재고 분석 리포트 화면 및 엑셀 시트에 `formatDisplayLocation` 일괄 적용
- [x] 92.6 `ExpirationAlertCard.tsx`, `DynamicSlottingCard.tsx`, `BinAssignModal.tsx`: 대시보드 FEFO 만료 카드, 슬로팅 최적화 카드, 슬롯 배정 다이얼로그 위치 정보에 `formatDisplayLocation` 적용
- [x] 92.7 Next.js 16 프로덕션 빌드 무결성 검증 통과 및 Vercel 프로덕션 배포 완료 (`https://glife-web-app.vercel.app`)
- [x] 92.8 `PalletStorageClient.tsx`: Aisle, Slots, View Mode 필터 버튼 액티브 스타일을 Level과 동일한 `bg-primary text-primary-foreground`로 통일 (선택 항목 시각적 하이라이트 정상화)

---

## 🛡️ Phase 93: DB Control Plane Phase 0 보안·정합성 하드닝 & GLIFE-DISPATCH Shared Supabase 이관
- [x] 93.1 [Phase 0-Pre] 5대 앱(`OrderAPP`, `G-MANAGER`, `WMS-G (CJ-Inv)`, `GLIFE-WEB-APP`, `MOBILE-APP`) Supabase 인증/anon 접근 호환성 전수 감사 완료 (`CJ-Inv` `PalletService`의 `createClient()` anon 의존성 식별 → 2단 무중단 마이그레이션 분리)
- [x] 93.2 [설계] `docs/web-app/03_TRD.md` Section 9 업데이트 (Phase 0 보안·트리거 하드닝, `GLIFE-DISPATCH` Shared Supabase 스키마, Safe-Write 3단계 계약, Splinter 내장 보안 린터 명세)
- [x] 93.3 [DB 즉시 적용] `supabase/migrations/20261211000000_phase0_security_definer_triggers_and_audit.sql` 작성:
  - `is_platform_super_admin()` 권한 상승 백도어(`OR tenant_id IS NULL`) 제거 및 `status = 'ACTIVE'` 검증 추가
  - 29개 `SECURITY DEFINER` 함수 `SET search_path` 일괄 고정 및 `PUBLIC/anon` `REVOKE`
  - `allocate_single_order_item()` 수량 축소 시 `allocated_qty` 이중 차감 버그 수정 + `trg_orders_inventory_sync`에 `DISPATCHED`/`deleted_at`/`cancelled_categories` 연동 보강
  - `audit_logs` 진정한 불변(Append-Only) 트리거 + `source_app` 9대 Writer 서버 주입 + `service_role` 전용 INSERT
  - `order_item_allocations`/`system_settings` RLS 강화, `pallet_histories` 불변 트리거, `warehouse_operators` bcrypt `pin_hash` + 5회 실패 15분 잠금 검증 RPC (`verify_warehouse_operator_pin`)
  - `integrity_findings` 테이블 및 `service_role` 전용 `admin_get_db_telemetry`, `admin_get_active_locks`, `admin_run_security_lint`, `admin_diagnose/preview/apply_repair_allocations` RPC 구축
- [x] 93.4 [DB 즉시 적용] `supabase/migrations/20261211000100_phase0_dispatch_shared_supabase_schema.sql` 작성:
  - `dispatch_vehicles`, `dispatch_drivers`, `dispatch_loads` (`order_id` FK 포함), `dispatch_master_reviews`, `dispatch_audit_logs` (불변), `dispatch_tlj_sync_runs` 생성 및 `TO authenticated` 테넌트 격리 RLS 적용
  - `check_dispatch_conflicts`, `approve_dispatch_master_review` (`FOR UPDATE NOWAIT` 원자적 승인 + 감사 로그 통합) RPC 구현
- [x] 93.5 [DB 전환 대기] `supabase/migrations_pending_cutover/20261211000200_phase0_strict_rls_anon_lockdown.sql` 스테이징:
  - `CJ-Inv`의 `createAdminClient()` 전환 직후 적용할 `get_current_tenant_id()` Fail-Closed, 15개 Core/Store-Inv + 3개 WMS-G 테이블 `TO authenticated`, `v_warehouse_summary`/`items_with_pricing` `security_invoker = true` 전환 마이그레이션 준비
- [x] 93.6 [web-app 하드닝]
  - `guard.ts` / `lib/supabase/middleware.ts`: `user_metadata` 역할 fallback 제거, `requirePlatformAdminWithMfa()`(AAL2 + 15분 Step-up MFA) 신설, `/admin/db/*`·`/api/admin/db/*` 엣지 보호, `verifyInternalSecret()` `timingSafeEqual` 및 `service_role` 제거
  - `lib/supabase/admin.ts`: `import 'server-only'` + Fail-Closed 단일 팩토리 (`ANON_KEY` 무음 폴백 제거), `developer.service.ts`·`audit-log.service.ts`·`warehouse-studio.service.ts`·`api-auth.ts`·`webhook-dispatcher.ts` 통합
  - `developer.service.ts` & `settings/developer/actions.ts`: `getTenantWebhooks()`에서 `secret_key` 평문 반환 완전 제거 + 5개 Server Action 전체에 `requireAdmin()` 가드 적용
  - `lib/tenant/resolver.ts`: 호스트명 정규식 화이트리스트 및 `.vercel.app` 엄격 매칭 적용
  - `app/api/health/route.ts` 최소 Liveness 축소 + `services/db-control/health.service.ts` & `app/api/admin/db/health/route.ts` (`requirePlatformAdminWithMfa`) 분리
  - `package.json`: `server-only` 선언 및 `db:types` 스크립트 추가
- [x] 93.7 [DB 1차 적용 및 타입 동기화] 원격 Shared Supabase(`wms-app`)에 `20261125180000`/`20261208190000` 히스토리 정합화 후 `20261211000000`·`20261211000100` 프로덕션 푸시 완료, `web-app/src/types/supabase.ts` 54개 전체 테이블 최신화 완료
- [x] 93.8 [WMS-G (CJ-Inv) 코드 컷오버 준비] `CJ-Inv/src/lib/supabase/server.ts`(`service_role` 우선 전환) 및 `CJ-Inv/src/services/auth.service.ts`(`verify_warehouse_operator_pin` bcrypt + 잠금 RPC 전환) 적용 완료, `WMS/web-app/src/services/operator.service.ts`에서 `pin_code` 조회 제거
- [x] 93.9 [최종 컷오버 완료] `CJ-Inv (WMS-G)` Vercel 프로덕션 배포(`a62d2e2`, `SUPABASE_SERVICE_ROLE_KEY` 확인) 직후 `supabase/migrations/20261211000500_phase0_strict_rls_anon_lockdown.sql` (`sandy_springs_*` + `v_store_item_targets` 포함) 원격 프로덕션 적용 완료 → 보안 린터 5대 지표 전체 0건 및 평문 `pin_code` 0건 검증 완료

---

## 🖥️ Phase 94: DB Control Plane Phase 1 읽기 전용 관제 UI (`/admin/db/*`)
- [x] 94.1 [설계] `docs/web-app/03_TRD.md` Section 10 업데이트 (Phase 1 Read-Only MVP 라우트, 2중 `SUPER_ADMIN + AAL2` 접근 제어, `services/db-control/` 서비스 명세)
- [x] 94.2 [서비스] `web-app/src/services/db-control/` Server-Only 서비스 구축 (`types.ts`, `overview.service.ts`, `telemetry.service.ts`, `security.service.ts`, `health.service.ts`)
- [x] 94.3 [레이아웃/사이드바] `(dashboard)/layout.tsx` & `AppSidebar.tsx`에 `SUPER_ADMIN` 전용 `DB Control` 메뉴 그룹 연동, `/admin/db/layout.tsx`에서 `requirePlatformAdminWithMfa()` 강제
- [x] 94.4 [화면]
  - `/admin/db` (`DbOverviewClient.tsx`): Shared Supabase 상태, 6+1 동시 Writer 활동 매트릭스, 정합성/보안 린터 요약, `GLIFE-DISPATCH` 이관 상태, 최신 크로스앱 감사 스트림
  - `/admin/db/telemetry` (`DbTelemetryClient.tsx`): 커넥션 풀, 락 경합/장기 쿼리(PII 마스킹), 상위 40개 테이블 용량·Dead Tuple·Autovacuum, 적용 마이그레이션·컷오버 대기 상태, Mobile/WMS-G 계정 잠금 모니터링
  - `/admin/db/security` (`DbSecurityClient.tsx`): 내장 Splinter 보안 린터(`admin_run_security_lint`), `source_app` 필터링 크로스앱 감사 원장(JSON Diff 뷰어), Open API 키(90일 미사용 경고)·웹훅 실패율 관제(`secret_key` 배제)
- [x] 94.5 [검증] `tsc --noEmit`, `validate-arch.ps1`, `next build` 통과 확인

---

## 🔧 Phase 95: DB Control Plane Phase 2 크로스앱 정합성 엔진 & Safe-Write 3단계 복구 (`/admin/db/integrity`)
- [x] 95.1 [설계] `docs/web-app/03_TRD.md` Section 11 업데이트 (11종 크로스앱 정합성 룰 레지스트리, Safe-Write 3단계 계약, Step-up MFA & Kill Switch 명세)
- [x] 95.2 [DB 배포] `supabase/migrations/20261211000300_phase2_cross_app_integrity_engine.sql` 작성 및 원격 Shared Supabase 프로덕션 적용 완료:
  - `admin_run_integrity_scan(p_tenant_id, p_persist_findings)`: `ORDERAPP`/`G-MANAGER`/`WMS-G`/`STORE-INV`/`GLIFE-DISPATCH` 11종 룰 스캔 및 `integrity_findings` 스냅샷 기록/자동 `RESOLVED` 전환
  - `admin_preview/apply_release_orphan_allocations`, `admin_preview/apply_release_cancelled_cat_allocations`: 순수 SELECT `snapshot_hash` 미리보기 + `FOR UPDATE NOWAIT` ABA 검증 + `audit_logs` 동시 기록 (`service_role` 전용)
- [x] 95.3 [서비스/액션] `services/db-control/integrity.service.ts` (`import 'server-only'`) 및 `admin/db/integrity/actions.ts` (`requirePlatformAdminWithMfa({ requireRecentStepUp: true, maxStepUpAgeSeconds: 900 })` + `DB_CONTROL_WRITE_ENABLED` Kill Switch)
- [x] 95.4 [UI] `/admin/db/integrity` (`DbIntegrityClient.tsx`), 인라인 `StepUpMfaDialog.tsx`, `DbControlNav.tsx` & `AppSidebar.tsx` 탭/메뉴 연동
- [x] 95.5 [검증] `tsc --noEmit`, 아키텍처 규칙 검사(`any` 0건, 직접 DB 접근 0건), Next.js 16 프로덕션 빌드 통과 확인

---

## 🗂️ Phase 96: DB Control Plane Phase 3 테이블 거버넌스 (`/admin/db/explorer`) & `GLIFE-DISPATCH` 관제 (`/admin/db/dispatch`)
- [x] 96.1 [설계] `docs/web-app/03_TRD.md` Section 12 업데이트 (도메인 화이트리스트 테이블 브라우저, PII/시크릿 자동 마스킹 감사 Export, `GLIFE-DISPATCH` 배차·TLJ 마스터 승인 UI)
- [x] 96.2 [서비스] `services/db-control/explorer.service.ts` (38개 승인 테이블 화이트리스트, 시크릿 `[REDACTED]` 및 PII 부분 마스킹, 수식 인젝션 방어 Safe CSV Export + `DATA_EXPORT` 감사 기록) & `dispatch-control.service.ts` (`dispatch_*` 6개 테이블 조회 + `approve_dispatch_master_review` RPC 호출)
- [x] 96.3 [UI/액션]
  - `/admin/db/explorer` (`DbExplorerClient.tsx`, `explorer/actions.ts`): 도메인 필터, 페이지네이션 Read-Only 데이터 그리드, 마스킹 컬럼 배지, 감사 기록 Safe CSV Export
  - `/admin/db/dispatch` (`DbDispatchClient.tsx`, `dispatch/actions.ts`): TLJ Read-Only 경계 배너, `dispatch_master_reviews` 승인/반려(Kill Switch + 15분 Step-up MFA), 배차 원장(`order_no` 연계), 차량·기사 마스터, 동기화/감사 이력 뷰
  - `DbControlNav.tsx` & `AppSidebar.tsx`: 6개 통합 관제 탭/사이드바 완성
- [x] 96.4 [검증] `tsc --noEmit`, 아키텍처 규칙 검사(`any` 0건, 직접 DB 접근 0건), Next.js 16 프로덕션 빌드 통과 확인

---

## 🔔 Phase 97: DB Control Plane Phase 4 정기 자동 점검 스케줄러 & 중복 억제 경보 (`/admin/db/alerts`)
- [x] 97.1 [설계/SDK] `docs/web-app/03_TRD.md` Section 13 작성 및 `@vercel/schedules` 설치 완료
- [x] 97.2 [DB 배포] `supabase/migrations/20261211000400_phase4_db_monitor_and_alerts.sql` 작성 및 원격 Shared Supabase 프로덕션 푸시 완료:
  - `public.db_monitor_runs` (`execution_id UNIQUE` 멱등성 키, 지연/커넥션/락/린트/정합성/발송·억제 지표)
  - `public.db_alert_deliveries` (`(alert_key, finding_fingerprint, sent_at)` 디바운스 복합 인덱스, `SENT`/`SUPPRESSED_DEBOUNCE`/`SKIPPED_NO_CHANNEL`/`FAILED`)
  - 두 테이블 모두 `FORCE ROW LEVEL SECURITY`, `anon` 차단, `SUPER_ADMIN` 전용 읽기 정책 적용
- [x] 97.3 [스케줄러/서비스]
  - `web-app/src/services/db-control/monitor.service.ts` (`import 'server-only'`): 멱등성 선점 → 텔레메트리/락/보안린트/전 테넌트 11종 정합성 스캔 → `finding_fingerprint` 디바운스(`DB_ALERT_DEBOUNCE_MINUTES`, 기본 360분) → HTTPS Webhook 발송(Slack/Discord/JSON 호환 + 선택적 HMAC-SHA256 `X-GLIFE-Alert-Signature`) → 불변 `audit_logs` 기록
  - `web-app/src/app/api/schedules/db-monitor/route.ts`: `@vercel/schedules` `handleSchedule` 프라이빗 타깃 핸들러
  - `web-app/vercel.json`: `schedule/v1beta` 프라이빗 트리거 + `db-control-monitor` (`0 */6 * * *`, `America/New_York`) 선언
  - `web-app/src/proxy.ts` & `src/lib/supabase/middleware.ts`: `api/schedules` 프라이빗 스케줄러 호출 우회 허용
- [x] 97.4 [UI/거버넌스]
  - `/admin/db/alerts` (`page.tsx`, `actions.ts`, `DbAlertsClient.tsx`): 스케줄·웹훅·디바운스 상태, 수동 즉시 점검 실행(`requirePlatformAdminWithMfa()`), 실행 이력(`db_monitor_runs`) 및 상태 필터형 경보 이력(`db_alert_deliveries`)
  - `DbControlNav.tsx` (`Phase 4 · Full Control Plane` · 7개 탭) & `AppSidebar.tsx` 연동, `explorer.service.ts`에 `db_monitor_runs`·`db_alert_deliveries` 화이트리스트 추가 (총 40개 승인 테이블)
- [x] 97.5 [검증] `tsc --noEmit`, 아키텍처 규칙 검사(`any` 0건, `console.log` 0건, 직접 DB 접근 0건), Next.js 16 프로덕션 빌드 통과 확인











