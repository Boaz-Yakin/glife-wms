# TRD: web-app 기술 요구사항 (Technical Requirements Document)
<!-- 작성일: 2026-09-14 | 프로젝트: web-app (사무실 관리자용 백오피스 대시보드) -->

## 1. System Architecture (시스템 아키텍처)
`web-app`은 Next.js 15 App Router 환경에서 동작하며, 모든 데이터베이스 트랜잭션은 Supabase PostgreSQL(공통 인프라)을 사용합니다.
보안 및 성능 확보를 위해 외부 API 호출이나 무거운 데이터 쿼리는 Server Component 및 Route Handlers (`/app/api/...`)에서 수행합니다.

### 1.1 Directory Structure
```
src/
├── app/               # 대시보드, 마스터 관리, 설정 등의 페이지 라우트
├── components/        # UI 컴포넌트
│   ├── ui/            # shadcn/ui 기반 원자 단위 컴포넌트 (Button, Table 등)
│   └── features/      # 특정 도메인 로직이 결합된 복합 컴포넌트 (대시보드 차트, 재고 그리드)
├── lib/               # utils, supabase client 연동
├── services/          # Supabase DB 접근 및 비즈니스 로직 캡슐화 레이어
└── types/             # TypeScript 인터페이스 (Supabase 생성 타입 확장)
```

## 2. State Management (상태 관리 로직)
백오피스의 특성 상 검색 조건(날짜, 키워드, 카테고리) 및 페이징 상태가 빈번하게 변동합니다.
- **URL Search Params**: 공유 가능한 상태(현재 페이지, 필터 값 등)는 `next/navigation`의 `useSearchParams`를 활용하여 URL 쿼리 파라미터와 동기화합니다.
- **Client Global State**: UI 단의 일시적인 상태(모달 열림/닫힘, 다중 선택된 행 리스트)는 `Zustand`로 관리합니다.

## 3. API & Data Fetching (데이터 통신)
- **Supabase SDK 연동**: `supabase-js` 클라이언트를 사용하여 데이터베이스에 직결. Role-Level Security(RLS) 정책에 의해 `ADMIN`, `SUPERVISOR` 권한만 통과합니다.
- **Realtime Subscription**: `/dashboard` 진입 시 `orders` 및 `inventory_adjustments` 테이블의 INSERT/UPDATE 이벤트를 구독하여 실시간 배너 갱신 및 차트 리렌더링을 유도합니다.

## 4. Security & Role-Based Access (보안 및 권한 제어)
모바일 앱과 동일한 Auth 스키마를 사용하되, 프록시 미들웨어(`proxy.ts` / `middleware.ts`)에서 강력한 차단 정책을 적용합니다.
- `role === 'PICKER'` 또는 `role === 'INSPECTOR'`: `web-app`의 모든 경로(`/`) 접근 불가 (403 Forbidden).
- `role === 'SUPERVISOR'`: 마스터 데이터 생성/수정 라우트 접근 차단 (조회만 허용), 사용자 관리(`settings/users`) 접근 차단.
- API Route에서도 `auth.getUser()` 검증을 통해 관리자 권한 확인 후 DB 트랜잭션 수행.

### 4.1 무과금 2단계 인증: Google OTP (TOTP)
- **비용 0원 MFA**: 통신사 SMS 과금 없이 스마트폰 Google Authenticator / MS Authenticator 앱을 이용한 시간 기반 일회용 비밀번호(TOTP) 사용.
- **인증 보증 레벨 (AAL - Authenticator Assurance Level)**:
  - 1단계: 전화번호(가상 이메일 `${cleanPhone}@glife.com`) + 비밀번호 로그인 (`AAL1`).
  - 2단계: TOTP Factor가 등록된 계정은 Supabase Auth의 `aal2` 챌린지 수행. 미들웨어에서 `currentLevel === 'aal1' && nextLevel === 'aal2'`인 경우 대시보드 진입을 차단하고 OTP 검증 완료 유도.
- **Factor 관리 UI (`/settings/security`)**:
  - `supabase.auth.mfa.enroll({ factorType: 'totp' })`로 SVG QR 코드 및 Base32 Secret Key 발급.
  - 6자리 인증코드 검증 완료 시 Factor를 활성화(`verified`). 언제든지 해제(`unenroll`) 가능.

### 4.2 Server Action & Internal API Guards (심층 방어 인가 가드)
- **배경**: Next.js Server Action 및 API 라우트는 브라우저에서 직접 HTTP 호출이 가능하므로 미들웨어 보호 외에도 엔드포인트 자체 인가 검증이 필수적임.
- **가드 구현 (`src/lib/auth/guard.ts`)**:
  - `requireAuth()`: 현재 세션의 `user`를 검증하고 비인가 요청 시 에러 발생.
  - `requireRole(allowedRoles: string[])`: `ADMIN`, `SUPERVISOR` 등 허용된 권한만 통과.
  - `requireAdmin()`: `ADMIN` 전용 작업(사용자 계정 생성/삭제, 화주사 등록 등) 강제.
  - `requireManager()`: `ADMIN` 및 `SUPERVISOR` 허용 작업(주문 상태 변경, 마스터 데이터 수정 등) 통제.
- **API 엔드포인트 보안**:
  - `/api/notifications/kakao/order`: `x-internal-secret` 또는 `Authorization: Bearer <INTERNAL_API_SECRET>` 헤더 검증. 불일치 시 `401 Unauthorized` 반환.

## 5. Master Data - Stores Management (매장 마스터 관리)
### 5.1 데이터 모델 및 스키마 확장 (`public.stores`)
- `client_id` (UUID, FK to `public.clients.id`, ON DELETE CASCADE): 화주사 1:N 관계
- `is_active` (BOOLEAN, 기본값 `true`): 소프트 딜리트 및 발주 가능 상태 제어
- `store_no` (VARCHAR(50)): 클라이언트별 매장 고유 코드 (`UNIQUE(client_id, store_no)`)
- `contact_person` (VARCHAR(100)): 매장 담당자명
- `phone` (VARCHAR(50)): 매장 연락처
- `note` (TEXT): 배송 시 주의사항 및 비고

### 5.2 CRUD & 데이터 무결성 정책
- **열람**: 상단 글로벌 `ClientSwitcher`와 자동 연동되어 선택된 화주사 매장만 필터링하거나, 'All Clients' 상태에서는 전체 매장 및 소속 화주사 뱃지 노출.
- **등록/수정**: Server Action (`createStoreAction`, `updateStoreAction`)을 통해 처리되며 `(client_id, store_no)` 중복 에러 핸들링.
- **삭제/비활성화**: `orders` 테이블과의 무결성 제약으로 인해 이미 주문 이력이 존재하는 매장은 삭제 차단 후 비활성화(`is_active = false`) 유도. 미사용 매장은 영구 삭제 지원.

## 6. Order Management - Order Details Editing (주문 상세 편집 및 품목 관리)
### 6.1 요구사항 및 기능 범위
- **Order Header**: `order_date` (주문 일시) 수정 기능 제공.
- **Order Items (품목 라인)**:
  - `UOM` (단위: EA, BOX, PACK 등) 변경 시 해당 마스터 단가 자동 제안 및 수동 오버라이드 지원.
  - `unit_price` (단가) 및 `qty` (발주 수량) 실시간 수정.
  - 실시간 행별 `Subtotal` 및 상위 `Total Amount`, `Total Units` 자동 재계산.
  - 기존 품목 행 삭제(Trash) 기능.
  - 신규 품목 추가(Add Item) 기능: 상품 마스터 검색 드롭다운 연동하여 `item_id`, `uom`, `price`, `qty` 등록.
### 6.2 데이터 정합성 및 트랜잭션 정책
- Server Action (`updateOrderAction`) 및 `orders.service.ts`를 통해 서버 단에서 원자적 갱신:
  - 삭제 대상 `order_items` DELETE
  - 수정 대상 `order_items` UPDATE (`qty`, `uom`, `price`, `invoice_amount`)
  - 신규 추가 `order_items` INSERT (`order_id`, `item_id`, `qty`, `uom`, `price`, `is_taxable`)
  - `orders` 테이블의 `order_date`, `invoice_date`, `updated_at` 갱신
  - `revalidatePath('/orders')` 및 `revalidatePath('/dashboard')` 수행

### 6.3 Invoice Date (인보이스 발행일) 분리 관리
<!-- 결정일: 2026-10-14 (/grill-me 세션) -->
- **데이터 모델**: `orders.invoice_date DATE NULL` (마이그레이션 `20261013214500`). `order_date`(TIMESTAMPTZ, 주문 시각)와 독립된 값. G-manager와 web-app이 동일 컬럼을 공유.
- **편집 위치**: `OrderDetailsDialog`에서 Order Date 옆 카드로 표시 및 수정. 주문 목록(`OrdersTable`)에는 노출하지 않음.
- **NULL 표시**: `"Not set"`으로 표시. G-manager와 달리 `order_date`로 폴백하지 않음 (발행 여부 오인 방지).
- **초기화**: ✕ 버튼으로 `NULL` 재설정 허용.
- **API 시그니처** (`UpdateOrderPayload.invoiceDate`):
  - `undefined` → 변경 없음 / `null` → NULL로 초기화 / `"YYYY-MM-DD"` → 설정
- **검증 규칙** (web-app 서버 `orders.service.ts#updateOrder`에서만 강제, DB 제약 없음, G-manager는 현행 유지):
  - 날짜 형식은 `YYYY-MM-DD`만 허용.
  - `invoice_date >= order_date의 America/New_York 기준 날짜` (시각 무시, 날짜 단위 비교).
  - 주문일 변경으로 기존 `invoice_date`가 주문일보다 빨라지는 경우도 동일하게 차단 → 사용자에게 인보이스 날짜를 함께 수정하도록 안내 (한 번의 저장으로 두 값 동시 갱신 가능).
  - 검증은 모든 DB 쓰기 이전에 수행하여 부분 반영을 방지.
- **발행 후 수정**: 차단하지 않음. 단, `invoice_number`가 존재하거나 `status ∈ {INVOICED, SHIPPED}`인 주문에서 인보이스 날짜를 변경하면 클라이언트에서 확인창(`confirm`) 표시.
- **Out of Scope**: 대시보드/리포트 집계 기준 변경, 목록 필터, 카테고리별 인보이스 날짜 분리(`category_invoices` 단위).

### 6.4 Order Deletion (특정 주문 삭제 기능)
- **목적**: 오등록되었거나 취소된 특정 주문을 관리자가 완전히 삭제할 수 있는 기능 제공.
- **보안 및 권한**: 관리자(`ADMIN`, `SUPERVISOR`) 권한을 가진 사용자에게만 삭제 권한 부여.
- **안전 정책 (Safety Policy)**:
  - 오작동 방지를 위해 삭제 실행 전 확인 팝업(Confirmation Modal)을 필수적으로 표시.
  - 삭제 시 연계된 `order_items` 데이터가 `ON DELETE CASCADE` 또는 서비스 레이어 명시적 삭제를 통해 함께 정리됨을 사용자에게 사전 고지.
- **서비스 및 액션 계층**:
  - `orders.service.ts#deleteOrder(orderId: string)`: `order_items` 및 `orders` 레코드의 원자적 삭제 처리.
  - `actions.ts#deleteOrderAction(orderId: string)`: Server Action을 통한 안전한 호출 및 `revalidatePath('/orders')`, `revalidatePath('/dashboard')` 수행.
- **UI 제공 위치**:
  1. `OrdersTable`: 테이블 행 액션 영역에 직관적인 삭제(Trash2) 버튼 및 전용 확인 다이얼로그 제공.
  2. `OrderDetailsDialog`: 주문 상세 모달 하단(Footer)에 삭제 버튼 배치로 상세 검토 후 즉시 삭제 지원.

### 6.7 Order Soft Delete, Trash & Restore (주문 논리 삭제, 휴지통 및 복원 기능)
<!-- 작성일: 2026-11-13 -->
- **배경 및 목적**:
  - 기존의 물리적 삭제(Hard Delete)는 관리자의 실수나 오조작으로 주문 데이터 및 품목 내역이 영구 유실될 위험이 존재함.
  - 실수로 삭제된 주문을 손쉽게 복원(Restore)하고, 의도적인 완전 삭제(Permanent Delete)만 별도의 권한과 절차를 통해 수행하도록 안전장치를 마련함.
- **데이터 모델**:
  - `orders.deleted_at TIMESTAMPTZ NULL`: 논리 삭제 일시 저장 (NULL이면 정상 주문, 타임스탬프가 있으면 휴지통 상태).
  - 인덱스: `CREATE INDEX idx_orders_deleted_at ON public.orders(deleted_at);`
- **시스템 간 무결성 보장**:
  - `web-app`: 기본 조회 시 `deleted_at IS NULL`인 활성 주문만 표시하며, `view=trash` 상태에서만 휴지통 목록 조회.
  - `G-manager`: `getSupabaseOrders` 쿼리에 `.is("deleted_at", null)` 필터를 적용하여, 휴지통에 있는 주문이 현장 피킹 티켓 및 인보이스에 오출력되는 것을 원천 차단.
- **서비스 및 API 계층 (`orders.service.ts` & `actions.ts`)**:
  - `softDeleteOrder(orderId: string)`: `orders.deleted_at = NOW()`로 갱신하여 휴지통으로 이동.
  - `restoreOrder(orderId: string)`: `orders.deleted_at = NULL`로 원복하여 활성 주문 목록으로 복원.
  - `permanentlyDeleteOrder(orderId: string)`: `ADMIN` 권한 전용. `order_items` 및 `orders` 테이블에서 실제 Hard Delete 수행.
  - `getOrders({ view?: 'active' | 'trash', ... })`: 뷰 모드에 따라 `deleted_at` 필터링 분기.
- **UI/UX 디자인 및 정책 (`OrdersTable.tsx`)**:
  - 상단 탭: `[Active Orders (활성 주문)]` / `[Trash (휴지통)]` 전환 지원 (URL Search Params `view`와 동기화).
  - 활성 모드: 기존 삭제 버튼 클릭 시 "주문을 휴지통으로 이동하시겠습니까? 언제든지 복원할 수 있습니다." 다이얼로그 노출.
  - 휴지통 모드:
    - 휴지통 전용 배너 표시.
    - 각 행에 **`복원 (Restore, RotateCcw)`** 버튼과 **`영구 삭제 (Permanent Delete, Trash2)`** 버튼 제공.
    - 복원 클릭 시 즉시 복원 토스트 안내 및 목록 갱신.
    - 영구 삭제 클릭 시 "해당 주문과 품목 내역이 영구적으로 제거되며 복구할 수 없습니다." 2차 경고 다이얼로그 강제.

### 6.8 Order Category Partial Cancel & Void Retention (카테고리별 부분 취소 및 인보이스 결번 보존 기능)
<!-- 작성일: 2026-11-14 -->
- **배경 및 비즈니스 요구사항**:
  - 한 매장의 1회 주문 내에 최대 3개 부문(`GROCERY`, `GENERAL`, `FROZEN`)의 품목이 혼합되어 인보이스 및 피킹이 분리 처리됨.
  - 매장의 요청이나 결품 상황으로 인해 특정 카테고리(예: Frozen만 취소)만 부분 취소해야 하는 업무 시나리오 발생.
  - 기존의 전체 주문 취소(`status = CANCELED`)나 개별 품목 수동 삭제 대신, 카테고리 단위의 일괄 취소 및 복원 기능을 제공함.
  - **인보이스 결번(Void) 보존 정책**: 이미 채번된 카테고리 인보이스 번호는 회계/감사상 결번(VOID)으로 영구 보존하며, 번호를 삭제하거나 다른 주문에 재할당하지 않음.
- **데이터 모델**:
  - `orders.cancelled_categories JSONB DEFAULT '[]'::jsonb`: 취소된 카테고리 코드 배열 (예: `["FROZEN"]`).
  - 마이그레이션: `supabase/migrations/20261114080000_add_cancelled_categories_to_orders.sql`
  - 회복 탄력성(Resilience Fallback): DB 마이그레이션 적용 전후 호환을 위해 `order.note`의 `[Cancelled: ...]` 태그와 양방향 동기화 지원.
- **비즈니스 계산 및 상태 전이 규칙**:
  - **금액 재계산**: 활성 Subtotal 및 Net Total 계산 시 `cancelled_categories`에 속한 품목은 즉시 차감/제외.
  - **전체 취소 연동**: 주문에 포함된 모든 카테고리가 취소되면, 주문의 전체 `status`를 자동으로 `CANCELED`로 전환.
  - **복원(Uncancel) 지원**: 취소된 카테고리를 복원하면 즉시 활성 품목 및 청구 금액에 재산입되며, 전체 CANCELED 상태였던 경우 `PENDING`으로 복구.
- **서비스 및 API 계층 (`orders.service.ts` & `actions.ts`)**:
  - `cancelOrderCategory(orderId: string, category: string)`: 카테고리 부분 취소 실행
  - `uncancelOrderCategory(orderId: string, category: string)`: 카테고리 취소 복원 실행
  - `getOrders`, `getOrderDetails`: `item:items(...)` 조인 시 `category` 필드를 필수로 조회하여 클라이언트에 카테고리 정보 제공.
- **UI/UX 디자인 및 정책 (`OrderDetailsDialog.tsx`, `OrdersTable.tsx`)**:
  - **Panel 2 (Invoices)**: 취소된 카테고리의 인보이스 번호 옆에 `[VOID]` 결번 뱃지 표시.
  - **Ordered Items Section**:
    - 카테고리 탭/뱃지 영역에 각 카테고리별 SKU 수량과 함께 `[Cancel Category]` / `[Restore Category]` 버튼 제공.
    - 취소 실행 시 확인 다이얼로그 노출: "해당 카테고리의 품목이 청구 및 피킹에서 제외되며, 인보이스 번호는 결번(VOID)으로 보존됩니다."
    - 취소된 품목은 시각적 취소선(strikethrough) 및 `[CANCELLED]` 뱃지로 명확히 구분 표기.
- **G-Manager 연동 정책**:
  - G-Manager `ordersService.ts`에서 `cancelled_categories`를 조회하여 인보이스 모달 및 피킹 티켓에서 결번(VOID) 표시 및 피킹 제외 자동 연동.

### 6.5 Order Client Reassignment (특정 주문 화주사/클라이언트 변경 기능)
- **목적**: 오배정되었거나 화주사가 변경된 특정 주문의 `client_id`를 관리자가 UI 상에서 직접 안전하게 수정/재배정할 수 있도록 지원.
- **서비스 및 액션 계층**:
  - `orders.service.ts`: `OrderData` 인터페이스에 `client?: { id: string; name: string; code: string } | null` 조인 지원 및 `UpdateOrderPayload.clientId?: string | null` 추가.
  - `orders.service.ts#updateOrder`: `clientId !== undefined` 감지 시 `orders.client_id` 갱신 및 `updated_at` 업데이트.
  - `orders/actions.ts#updateOrderAction`: 기존 Server Action 인터페이스를 통해 원자적 처리 및 캐시 무효화(`revalidatePath`).
- **UI 제공 위치**:
  1. `OrdersTable`: `Client` 컬럼을 추가하여 각 주문의 소속 화주사명(`name`) 및 코드(`code`)를 직관적으로 확인.
  2. `OrderDetailsDialog`: 상단 요약 정보 카드 영역에 `Client` 카드를 배치하고, 시스템에 등록된 화주사 목록(`Select` 드롭다운)을 통해 손쉽게 변경 후 하단 `Save Changes` 클릭 시 주문 일자/품목과 함께 일괄 저장.

### 6.6 Order Status Update (주문 상태 변경 기능)
- **목적**: 관리자가 데스크탑 환경에서 주문의 진행 단계(`PENDING`, `PICKING`, `PACKED`, `INVOICED`, `SHIPPED`, `CANCELED`)를 손쉽게 변경하고 제어할 수 있도록 지원.
- **허용 상태 목록**:
  - `PENDING` (대기)
  - `PICKING` (피킹 중)
  - `PACKED` (패킹 완료)
  - `INVOICED` (인보이스 발행 완료)
  - `SHIPPED` (출고/배송 완료)
  - `CANCELED` (주문 취소)
- **서비스 및 액션 계층**:
  - `orders.service.ts#updateOrderStatus(orderId: string, status: string)`: `orders.status` 갱신 및 `updated_at` 타임스탬프 업데이트.
  - `orders.service.ts#updateOrder`: `UpdateOrderPayload.status` 지원으로 `OrderDetailsDialog`에서 다른 필드와 일괄 저장 가능.
  - `orders/actions.ts#updateOrderStatusAction(orderId: string, status: string)`: 전용 Server Action 제공 및 `revalidatePath('/orders')`, `revalidatePath('/dashboard')` 수행.
- **UI 제공 위치 및 정책**:
  1. `OrdersTable`: 테이블 행의 Status 컬럼은 고정된 뱃지(Read-Only)로 표시하여 실수로 인한 오작동을 방지하고 명확한 가독성을 유지.
  2. `OrderDetailsDialog`: 주문 상세 다이얼로그(DETAILS)의 상단 헤더에 Status 선택 드롭다운을 제공하여 주문 상태를 안전하게 확인하고 수정할 수 있도록 지원 (`isDirty` 감지 및 `Save Changes` 통합 반영).

### 6.7 Order Search by Item (주문 품목/아이템 기반 검색 기능)
- **목적**: 주문 번호 및 송장 번호뿐만 아니라, 특정 아이템(상품명, SKU, 설명, 수기 품목명)을 검색하여 해당 아이템이 포함된 주문들만 정확하게 리스트업할 수 있도록 지원.
- **요구사항 및 기능 범위**:
  - **검색 항목 선택 (Search By)**:
    - `Order / Invoice`: 기존 주문번호, 송장번호, 배송지 주소 기반 검색.
    - `Item (SKU, Name)`: 상품명(`name_en`), 품번(`sku`), 설명(`desc_en`), 수기 등록 품목(`custom_item_name`)이 포함된 주문 검색.
    - `All Fields`: 주문/송장 정보 및 포함 품목 정보를 모두 포괄하여 검색.
  - **데이터 무결성 및 금액 왜곡 방지**:
    - PostgREST의 `order_items!inner` 직접 필터링 시 자식 행이 누락되어 `invoice_amount` 및 총 품목 수가 왜곡되는 현상을 방지하기 위해, 2단계 쿼리(아이템 검색 → 매칭된 `order_id` 추출 → `orders` 원본 및 전체 `order_items` 보존 조회) 방식으로 처리.
    - URL 길이 제한(PostgREST HTTP 414 방지)을 고려하여 최신 주문 순 상위 ID 슬라이싱 및 0건 즉시 반환 최적화 적용.
- **서비스 계층**:
  - `orders.service.ts#getOrders`: `searchType` ('order' | 'item' | 'all') 및 `itemSearch` 파라미터 지원, `activeClientId` 멀티 테넌시 격리 적용.
- **UI 계층**:
  - `OrdersTable.tsx`: 검색 바 좌측에 검색 항목(`Select`)을 배치하고, 선택된 항목에 따라 Input의 placeholder를 직관적으로 변경.
  - 아이템 검색 시 테이블 행에 매칭된 아이템 명을 시각적 배지(Badge)로 표시하여 검색 결과의 직관성 극대화.

### 6.8 Multi-to-Single Item Bundle De-kitting System (멀티팩 라면 낱개 자동/수동 해체 및 가용재고 연동)
- **배경 및 목적**: Buldak 라면 등은 공급사 입고 시 Multi 5pk 단위로만 입고되나, 발주처에서는 Single(낱개)로 주문하는 경우가 많아 창고에서 Multi를 개봉하여 Single로 납품함. 실물과 전산 재고의 불일치를 해결하기 위해 수동(방법 1) 및 주문할당 시점 자동(방법 2) 해체 체계를 동시 구축.
- **데이터 모델 (`public.item_conversions`)**:
  - `parent_item_id` (Multi 5pk), `child_item_id` (Single), `conversion_ratio` (5), `target_location_id` (`LOC-S0105A01`), `auto_dekit_on_order` (BOOLEAN).
  - 매칭 정책: SKU 순서가 아닌 `desc_en`(Flavour: Original, Carbonara, Cream Carbonara, 2x Spicy, Cheese, Rose, Quatro, Habanero) 일치 기준으로 1:1 바인딩.
- **가용재고 산출 공식**:
  - Single 가용재고 = `(Single On-Hand - Single Allocated) + (Multi On-Hand - Multi Allocated) * 5`
  - WMS 재고 목록 및 대시보드에서 물리적 낱개 재고와 Multi 기반 가상 추가 가용수량을 함께 시각화.
- **방법 1 (수동 1클릭 해체 - `dekit_multi_to_single`)**:
  - 작업자가 원하는 시점에 Multi N팩을 Single(N*5개)로 변환 실행.
  - Multi 가용재고 차감, `LOC-S0105A01`에 Single 재고 증가, `inventory_adjustments` 사유 `DE-KITTING: Manual Breakdown` 자동 기록.
- **방법 2 (주문할당 시점 자동 해체 - `allocate_single_order_item` 확장)**:
  - Single 주문 인입 시 Single 물리 가용재고가 부족하면, 연결된 Multi 재고에서 부족분만큼 자동으로 Multi를 해체(`LOC-S0105A01`에 Single 생성) 후 주문에 즉시 할당.

---

## 7. [REMOVED] Notification System - KakaoTalk Developers REST API (완전 제거됨)

### 7.1 요구사항 및 기능 범위
- **목적**: 매장에서 새로운 주문(`orders`)이 접수되면, 관리자의 카카오톡(나에게 보내기)으로 주문 번호, 발주 매장, 품목 요약, 총 수량, 총 금액 등의 핵심 정보를 실시간 자동 보고.
- **ON/OFF 스위치**: 관리자가 시스템 설정 화면에서 카카오톡 알림 기능을 자유롭게 켜고(ON) 끌(OFF) 수 있는 토글 제어 제공.
- **무과금/공식 REST API**: 별도의 유료 알림톡 중계사 계약 없이 카카오 개발자 센터(Kakao Developers)의 무료 "나에게 기본 템플릿 보내기" REST API(`kapi.kakao.com`) 활용.
- **원클릭 테스트**: 설정 화면에서 실시간 "테스트 메시지 발송" 버튼을 통해 설정된 토큰과 연동 상태를 즉시 검증 가능.

### 7.2 데이터 모델 (`public.system_settings`)
- 테이블 정의:
  ```sql
  CREATE TABLE IF NOT EXISTS public.system_settings (
      key VARCHAR(100) PRIMARY KEY,
      value JSONB NOT NULL DEFAULT '{}'::jsonb,
      description TEXT,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
      updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
  );
  ```
- `key = 'kakao_notification'` 설정 JSONB 스키마:
  ```json
  {
    "enabled": false,
    "rest_api_key": "YOUR_KAKAO_REST_API_KEY",
    "access_token": "YOUR_KAKAO_ACCESS_TOKEN",
    "refresh_token": "YOUR_KAKAO_REFRESH_TOKEN",
    "token_expires_at": null,
    "notify_on_new_order": true,
    "last_status": "NOT_CONFIGURED",
    "last_sent_at": null,
    "last_error": null
  }
  ```

### 7.3 카카오 REST API 발송 및 템플릿 명세
- **Endpoint**: `POST https://kapi.kakao.com/v2/api/talk/memo/default/send`
- **Headers**:
  - `Authorization: Bearer ${access_token}`
  - `Content-Type: application/x-www-form-urlencoded`
- **Body**: `template_object`:
  ```json
  {
    "object_type": "text",
    "text": "[GLIFE WMS - 신규 주문 접수 알림] 🔔\n\n• 주문번호: ORD-20261027-0001\n• 발주매장: 강남 1호점\n• 주문일시: 2026-10-27 20:45\n• 품목요약: 냉동 삼겹살 외 3건\n• 총 주문수량: 45 EA\n• 총 주문금액: 348,000원\n• 배송요청일: 2026-10-28",
    "link": {
      "web_url": "https://wms.glife.com/orders",
      "mobile_web_url": "https://wms.glife.com/orders"
    },
    "button_title": "WMS 주문 확인하기"
  }
  ```

### 7.4 토큰 갱신 및 장애 대응 (Failover Policy)
- 카카오 Access Token 만료(HTTP 401) 감지 시, `refresh_token` 및 `rest_api_key`가 존재하면 `https://kauth.kakao.com/oauth/token` (`grant_type=refresh_token`)을 호출하여 새 Access Token을 자동 발급받아 `system_settings`에 저장 후 재전송.
- 발송 실패 시 주문 생성 트랜잭션이 중단되지 않도록 비동기 안전 격리(`try-catch`) 처리 및 `last_error` 상태 기록.

### 7.5 아키텍처 및 계층 분리
- **서비스 계층 (`src/services/kakao.service.ts`)**:
  - `getKakaoNotificationConfig()`: `system_settings`에서 설정 조회
  - `updateKakaoNotificationConfig(config)`: ON/OFF 및 키/토큰 저장
  - `sendKakaoOrderNotification(orderId)`: 주문 상세 데이터 조회 후 카카오톡 발송
  - `sendKakaoTestMessage()`: 연결 확인용 테스트 메시지 전송
- **API 라우트 (`src/app/api/notifications/kakao/order/route.ts`)**:
  - `POST`: OrderAPP 또는 외부 시스템에서 주문 ID를 수신하여 카카오 알림 비동기 트리거
- **UI 화면 (`src/app/(dashboard)/settings/notifications/page.tsx`)**:
  - ON/OFF 마스터 스위치 (Switch)
  - 카카오 REST API Key, Access Token, Refresh Token 입력 및 토큰 발급 가이드 안내
  - 연결 상태 인디케이터 (활성화됨 / 비활성화됨 / 토큰 필요)
  - "테스트 메시지 발송" 버튼 및 최근 발송 이력(시간, 상태) 표시

## 8. Box Barcode & Dual Barcode Architecture (단품 & 박스 듀얼 바코드 체계)
### 8.1 데이터 모델 및 스키마 확장 (`public.items`)
- `box_barcode` (VARCHAR(50), NULL, 마이그레이션 `20261101201500_add_box_barcode_to_items.sql`):
  - 외포장 골판지 박스 표면 인쇄용 표준 바코드 (ITF-14 / GTIN-14 / Code 128).
  - 인덱스: `idx_items_box_barcode`를 생성하여 현장 링 스캐너 스캔 시 0.05초 이내 즉각 조회 지원.

### 8.2 WMS Web-App 기능 반영
- **품목 등록/수정 ([`ItemFormDialog`](file:///c:/Users/boazn/Projects/WMS/web-app/src/components/features/master/ItemFormDialog.tsx))**:
  - `Basic Info` 탭에서 `Unit UPC (낱개)` 및 `Box Barcode (박스)`를 분리 입력 지원.
- **품목 목록 ([`ItemsTable`](file:///c:/Users/boazn/Projects/WMS/web-app/src/components/features/master/ItemsTable.tsx))**:
  - SKU 컬럼 하단에 `UPC: {upc}` 및 `BOX: {box_barcode}`를 배지와 함께 명확히 표기.
- **엑셀 일괄 등록 ([`BulkImportDialog`](file:///c:/Users/boazn/Projects/WMS/web-app/src/components/features/master/BulkImportDialog.tsx))**:
  - `items_import_template.csv`에 `box_barcode` 컬럼 추가 및 벌크 등록 지원.
- **바코드 라벨 출력 ([`ItemBarcodePrintClient`](file:///c:/Users/boazn/Projects/WMS/web-app/src/app/(dashboard)/master/labels/ItemBarcodePrintClient.tsx))**:
  - 상품 검색 시 `box_barcode` 필터링 및 박스 라벨 시각화 지원.

### 8.3 WMS Mobile-App 기능 반영
- **스캔 조회 엔진 ([`inventory.service.ts`](file:///c:/Users/boazn/Projects/WMS/mobile-app/src/services/inventory.service.ts))**:
  - `findItemRecord`: 1) UPC 일치 ➔ 2) **Box Barcode 일치** ➔ 3) SKU 일치 순서로 자동 판별.
- **재고 조회 ([`/inventory/lookup`](file:///c:/Users/boazn/Projects/WMS/mobile-app/src/app/inventory/lookup/page.tsx))**:
  - 박스 겉면 바코드 스캔 시에도 해당 품목 카드 및 로케이션 적치 현황을 즉각 표시.
- **입고 적치 ([`/inventory/put-away`](file:///c:/Users/boazn/Projects/WMS/mobile-app/src/app/inventory/put-away/page.tsx))**:
  - 박스를 뜯지 않고 외포장 바코드 스캔 시 `📦 Box Barcode Verified` 뱃지를 표시하고 박스 단위 입고를 지원.

---

## 9. Phase 0: Shared Supabase 보안 하드닝 · 정합성 트리거 교정 · GLIFE-DISPATCH 이관 (DB Control Plane 기반)
<!-- 작성일: 2026-12-10 | 결정 사항: 단일 Shared Supabase 통합, GLIFE-DISPATCH 테이블 즉시 이관, 관제 UI 전 Phase 0 선행 완료 -->

### 9.1 배경 및 아키텍처 결정
`GLIFE-WEB-APP`을 `ORDERAPP`, `G-MANAGER`, `WMS-G (CJ-Inv)`, `GLIFE-DISPATCH`, `MOBILE-APP`, `STORE-INV`, `OPEN-API`가 공유하는 **단일 Shared Supabase 프로젝트**의 통합 DB 관제 허브(Control Plane)로 승격하기 전에, 최고 권한 시스템이 공격면이 되지 않도록 **Phase 0 보안·정합성 하드닝**을 최우선으로 완료합니다.

### 9.2 Phase 0-Pre 호환성 감사 결과 및 2단 무중단 적용 전략
- **안전 즉시 적용 대상 (`OrderAPP`, `G-MANAGER`, `GLIFE-WEB-APP`, `MOBILE-APP`)**: 서버 `service_role` 또는 Supabase Auth(`authenticated` JWT) 사용.
- **전환 필요 대상 (`WMS-G / CJ-Inv`)**: `PalletService`가 `createClient()`(`anon`)로 `tenants`, `clients`, `locations`, `pallets`, `pallet_histories`, `v_warehouse_summary`, `warehouse_operators`에 접근 중.
- **무중단 2단 마이그레이션 분리**:
  1. **즉시 푸시 가능 (`supabase/migrations/20261211000000_*`, `20261211000100_*`)**: `is_platform_super_admin()` 백도어 제거, 29개 `SECURITY DEFINER` 함수 `search_path` 고정 및 `PUBLIC/anon` `REVOKE`, 재고 할당 트리거 버그 2종 교정, `audit_logs` 불변화 + `source_app`, `pallet_histories` 불변화, `warehouse_operators.pin_hash` + 잠금 검증 RPC, `admin_*` 텔레메트리/보안린트/정합성 RPC, `GLIFE-DISPATCH` Shared Supabase 테이블 6종 신설.
  2. **CJ-Inv 전환 직후 푸시 (`supabase/migrations_pending_cutover/20261211000200_*`)**: `CJ-Inv` 서버 서비스를 `createAdminClient()` + `verify_warehouse_operator_pin()` RPC로 전환한 직후 적용하여 `get_current_tenant_id()` Fail-Closed 전환(`anon` → `NULL`), 15개 Core/Store-Inv + 3개 WMS-G 테이블 `TO authenticated` 강제, `v_warehouse_summary`/`items_with_pricing`의 `WITH (security_invoker = true)` 전환을 무중단 완료.

### 9.3 데이터베이스 하드닝 명세 (P0-1 ~ P0-8)
1. **역할 단일화 & `is_platform_super_admin()` 교정**:
   - `guard.ts` 및 `lib/supabase/middleware.ts`에서 `user_metadata` role fallback 전면 제거 → `app_metadata.role` 단일 소스 사용.
   - `is_platform_super_admin()`에서 `OR tenant_id IS NULL` 제거, `auth.jwt() -> 'app_metadata' ->> 'role'` 및 `public.users (role = 'SUPER_ADMIN' AND status = 'ACTIVE')` 확인으로 통일.
   - `requirePlatformAdminWithMfa({ requireRecentStepUp?: boolean })` 신설: `SUPER_ADMIN` + `aal2` 필수(미등록 시 `/settings/security?enforce_mfa=1` 유도), 쓰기(Apply) 액션은 JWT `amr` (`totp` 타임스탬프) 기준 15분(900초) 이내 재인증 검증.
2. **함수/뷰 권한 하드닝**:
   - 29개 `SECURITY DEFINER` 함수에 `SET search_path = public, pg_temp` 일괄 고정.
   - 쓰기/배치/할당/정산/온보딩 RPC에서 `PUBLIC`, `anon` `EXECUTE` 회수 (`service_role` 또는 `authenticated` 최소 권한 부여).
3. **재고 할당 트리거 근본 버그 교정**:
   - `allocate_single_order_item()` CASE 2(수량 축소)에서 `DELETE FROM order_item_allocations` 직전의 중복 `UPDATE inventory` 제거(`trg_allocations_cleanup` 단일 차감 보장).
   - `trg_orders_inventory_sync`를 `UPDATE OF status, deleted_at, cancelled_categories`로 확장하여 `DISPATCHED` 출고, 소프트 삭제(`deleted_at`) 할당 해제/복원, `cancelled_categories` 부분 취소 품목의 할당 해제/복원 자동 처리.
4. **불변 감사 로그(`audit_logs`) & `source_app`**:
   - `source_app VARCHAR(30)` (`ORDERAPP`, `G-MANAGER`, `WMS-G`, `GLIFE-WEB-APP`, `MOBILE-APP`, `STORE-INV`, `OPEN-API`, `GLIFE-DISPATCH`, `SYSTEM`) 추가, `tenant_id` Nullable 허용(플랫폼 이벤트), `BEFORE UPDATE OR DELETE` 차단 트리거 적용, `INSERT`는 `service_role` 전용.
5. **Safe-Write 3단계 계약 & Splinter 내장 보안 린터**:
   - Management API PAT(`sbp_...`)을 웹 앱에 주입하지 않고, PostgreSQL 시스템 카탈로그 기반 읽기 전용 `admin_run_security_lint()`, `admin_get_db_telemetry()`, `admin_get_active_locks()` RPC(`service_role` 전용)로 관제.
   - 정합성 복구 RPC는 `admin_diagnose_*` → `admin_preview_*`(순수 `SELECT` + `snapshot_hash`) → `admin_apply_*`(`p_tenant_id`, `p_target_ids`, `p_snapshot_hash`, `p_reason`, `FOR UPDATE NOWAIT`, 동일 트랜잭션 `audit_logs` 기록) 3단계 계약 준수.
6. **`web-app` 코드 하드닝**:
   - `server-only` 패키지 도입 및 `src/lib/supabase/admin.ts` 단일 Fail-Closed 팩토리(`SUPABASE_SERVICE_ROLE_KEY` 미설정 시 `ANON_KEY` 폴백 금지, 즉시 예외 발생).
   - `developer.service.ts#getTenantWebhooks()`에서 `secret_key` 평문 반환 제거(`secret_preview` 마스킹만 노출, 원문은 등록 시 1회 반환) + `developer/actions.ts` 전 Server Action에 `requireAdmin()` 가드 적용.
   - `guard.ts#verifyInternalSecret()`에서 `SUPABASE_SERVICE_ROLE_KEY` 허용 제거 및 `crypto.timingSafeEqual` 적용.
   - `GET /api/health`는 무인증 최소 Liveness(`{ status, timestamp }`)로 축소, 상세 진단 엔드포인트는 `GET /api/admin/db/health`(`requirePlatformAdminWithMfa`)로 분리.
   - `lib/tenant/resolver.ts` 호스트명 화이트리스트 정규식(`^[a-z0-9.-]+$`) 검증 및 `.vercel.app` 접미사 엄격 비교.

### 9.4 `GLIFE-DISPATCH` Shared Supabase 이관 스키마 명세
기존 Google Apps Script([`docs/glifedispatch/code.gs`](file:///c:/Users/boazn/Projects/WMS/docs/glifedispatch/code.gs))의 5개 시트 탭을 Shared Supabase 관계형 테이블로 이관하며, 외부 `TLJ Source` 시트는 **읽기 전용 동기화(Read-Only Sync) 불변 원칙**을 유지합니다.
- `public.dispatch_vehicles`: 트럭 마스터 (`truck_code`, `display_name`, `source_origin`: `'INTERNAL' | 'TLJ_SYNC'`, `is_active`, `UNIQUE(tenant_id, truck_code)`)
- `public.dispatch_drivers`: 기사 마스터 (`driver_code`, `display_name`, `source_origin`, `is_active`, `UNIQUE(tenant_id, driver_code)`)
- `public.dispatch_loads`: 배차 원장 (`load_code` `GL-YYYYMMDD-NNN`, `dispatch_date`, `vehicle_id`, `driver_id`, `route`, `details`, `recipient_to`, `recipient_cc`, `status` ENUM, `order_id` Nullable FK → `public.orders(id)`, `gmail_thread_id`, `sent_message_id`, `last_reply_at`, `response_summary`, `conflict_overridden`, `conflict_reason`)
- `public.dispatch_master_reviews`: `TLJ Source` 신규 차량/기사 승인 큐 (`entity_type`: `'TRUCK' | 'DRIVER'`, `candidate_name`, `normalized_name`, `status`: `'PENDING' | 'APPROVED' | 'REJECTED'`, `reviewed_by`, `reviewed_at`)
- `public.dispatch_audit_logs`: 불변(Append-Only) 배차 감사 로그 (`BEFORE UPDATE OR DELETE` 차단 트리거)
- `public.dispatch_tlj_sync_runs`: TLJ 읽기 전용 동기화 실행 이력 (`status`, `rows_scanned`, `new_candidates_added`, `error_message`)
- **동시성 제어 RPC**: `check_dispatch_conflicts(p_tenant_id, p_dispatch_date, p_vehicle_id, p_driver_id, p_exclude_load_id)` 및 `approve_dispatch_master_review(...)` (`FOR UPDATE` 락으로 기존 `LockService` 대체).

---

## 10. Phase 1: 읽기 전용 DB Control Plane 관제 UI (`/admin/db/*`)
<!-- 작성일: 2026-12-10 | 원칙: Zero-Write Read-Only MVP, Platform SUPER_ADMIN + AAL2 MFA 필수 -->

### 10.1 라우트 및 접근 통제
모든 관제 화면은 `src/proxy.ts` (`updateSession`)의 1차 엣지 가드와 각 서버 페이지의 `requirePlatformAdminWithMfa()` 2차 가드로 이중 보호되며, Phase 1에서는 **DB 쓰기 경로 0개(100% Read-Only)** 를 엄격히 준수합니다.
- 사이드바 (`AppSidebar.tsx`): 서버 레이아웃(`(dashboard)/layout.tsx`)이 `public.users` 기반으로 확인한 `isPlatformSuperAdmin`이 `true`인 경우에만 **`DB Control`** 메뉴 그룹을 노출.
- 라우트 구조:
  - `/admin/db`: 통합 관제 Overview (Shared Supabase 상태, 6+1 동시 Writer 활동 보드, 보안 린트/정합성 요약 KPI, 최근 크로스앱 감사 이벤트 스트림)
  - `/admin/db/telemetry`: PostgreSQL 텔레메트리 (테이블별 용량·Dead Tuple·Autovacuum, 커넥션 풀/장기 쿼리/락 블로킹, 적용 마이그레이션 이력 및 컷오버 대기 현황, `auth_login_attempts`/`operator_login_attempts` 계정 잠금 모니터링)
  - `/admin/db/security`: 내장 Splinter 보안 린터(`admin_run_security_lint`), `source_app` 필터링 크로스앱 감사 로그 탐색기(JSON Diff 뷰어 포함), `tenant_api_keys` 미사용 키 및 `tenant_webhooks` 실패율 관제(`secret_key` 완전 배제)

### 10.2 Server-Only 서비스 계층 (`src/services/db-control/`)
모든 모듈 첫 줄에 `import 'server-only'`를 선언하고 `createUntypedAdminClient()`를 통해 서버에서만 실행합니다.
- `health.service.ts`: Liveness(`checkPublicLiveness`) 및 상세 진단(`getPlatformDbHealth`)
- `overview.service.ts`: `getDbControlOverview()` — 데이터소스 헬스, 6+1 앱(`ORDERAPP`, `G-MANAGER`, `WMS-G`, `GLIFE-WEB-APP`, `MOBILE-APP`, `STORE-INV`, `OPEN-API`, `GLIFE-DISPATCH`) 최근 활동 시각·24시간 트랜잭션 집계, 보안 린트 및 재고 할당 정합성 요약, 최신 `audit_logs` 15건
- `telemetry.service.ts`: `getDbTelemetryDashboard()` — `admin_get_db_telemetry`, `admin_get_active_locks`, `auth_login_attempts`, `operator_login_attempts` 통합 조회
- `security.service.ts`: `getDbSecurityDashboard(params)` — `admin_run_security_lint`, 플랫폼 전체 `audit_logs`(`source_app`/`action_type`/`entity_type`/검색 필터), `tenant_api_keys`, `tenant_webhooks`(시크릿 제외) 조회

---

## 11. Phase 2: 크로스앱 데이터 정합성 엔진 & Safe-Write 3단계 복구 (`/admin/db/integrity`)
<!-- 작성일: 2026-12-10 | 원칙: Pure SELECT Preview + snapshot_hash ABA 방지 + Step-up MFA + Kill Switch -->

### 11.1 11종 크로스앱 진단 룰 레지스트리 (`admin_run_integrity_scan`)
- **ORDERAPP ↔ WMS**:
  1. `ALLOC_DRIFT` (`CRITICAL`, 복구 가능): `inventory.allocated_qty ≠ SUM(활성 order_item_allocations)`
  2. `ORPHAN_ALLOCATIONS` (`CRITICAL`, 복구 가능): `deleted_at IS NOT NULL` 또는 `status ∈ {SHIPPED, DISPATCHED, CANCELED}` 주문에 잔존하는 `order_item_allocations`
- **G-MANAGER ↔ WMS**:
  3. `CANCELLED_CATEGORY_ALLOCATIONS` (`HIGH`, 복구 가능): `orders.cancelled_categories`에 포함된 카테고리 품목에 잔존하는 `order_item_allocations`
  4. `INVOICE_METADATA_MISSING` (`HIGH`, 리포트 전용): `INVOICED`/`SHIPPED` 활성 주문 중 `invoice_number`·`category_invoices` 모두 공백이거나 `invoice_date IS NULL`
  5. `INVOICE_NUMBER_DUPLICATE` (`CRITICAL`, 리포트 전용 — 자동 수정 금지): `orders.invoice_number` 및 `orders.category_invoices` JSONB 값 전체 기준 중복 인보이스 번호 감지
- **WMS-G ↔ WMS**:
  6. `RESERVED_SLOT_OCCUPIED` (`HIGH`, 리포트 전용): 전용 예약 24슬롯(`1-R-01/02`, `2-L/R-01/02` F/A/B/C) 내 `STORED` 팔렛 침범
  7. `DOUBLE_STACK_UPPER_LEVEL` (`HIGH`, 리포트 전용): 2단 적재 불가 상단 랙(`B`/`C`단)에 `stack_count >= 2` 팔렛 적치
  8. `PALLET_TENANT_LOCATION_MISMATCH` (`HIGH`, 리포트 전용): `pallets.tenant_id ≠ locations.tenant_id`
- **STORE-INV ↔ WMS**:
  9. `STORE_INV_AUDIT_ORDER_ORPHAN` (`HIGH`, 리포트 전용): `inventory_audits.status = 'submitted'`인데 연결 `order_id` 누락 또는 삭제된 주문 참조
- **GLIFE-DISPATCH**:
  10. `DISPATCH_CONFLICTS` (`HIGH`, 리포트 전용): 미승인 동일 일자 트럭/기사 중복 배정 또는 비활성(`is_active = false`) 차량/기사 참조 배차
  11. `DISPATCH_PENDING_REVIEWS` (`MEDIUM`, 리포트 전용): `dispatch_master_reviews` `PENDING` 대기 건 또는 `AWAITING_REPLY` 24시간 초과 / `REVIEW_REQUIRED` 적체

### 11.2 Safe-Write 3단계 계약 & Step-up MFA / Kill Switch
- **스냅샷 영속화**: `admin_run_integrity_scan(p_tenant_id, p_persist_findings)`가 `integrity_findings`에 `finding_fingerprint` 단위로 추이를 기록하고 0건 해소된 기존 `OPEN` 건은 자동 `RESOLVED` 전환.
- **Preview (순수 `SELECT`)**: `admin_preview_repair_allocations`, `admin_preview_release_orphan_allocations`, `admin_preview_release_cancelled_cat_allocations` — 쓰기·롤백 없이 `(count, target_ids, snapshot_hash, diff)` 반환.
- **Apply (원자적 커밋)**: `admin_apply_*` RPC는 `FOR UPDATE NOWAIT` 락 → `snapshot_hash` 재검증(ABA 충돌 시 `CONFLICT_STALE_PREVIEW` 롤백) → `p_target_ids`만 반영 → 동일 트랜잭션 내 `audit_logs` 불변 기록.
- **애플리케이션 가드**: `applyIntegrityRepairAction`은 ① `DB_CONTROL_WRITE_ENABLED === 'true'` Kill Switch 확인, ② `requirePlatformAdminWithMfa({ requireRecentStepUp: true, maxStepUpAgeSeconds: 900 })` (최근 15분 이내 TOTP 재검증) 통과 후에만 실행. 재검증 만료 시 `StepUpMfaDialog`로 인라인 OTP 재인증을 유도.

---

## 12. Phase 3: 통합 테이블 거버넌스 (`/admin/db/explorer`) & `GLIFE-DISPATCH` 관제 (`/admin/db/dispatch`)
<!-- 작성일: 2026-12-10 | 원칙: 화이트리스트 기반 Read-Only 브라우저, PII/시크릿 자동 마스킹 Export, TLJ Read-Only 경계 보장 -->

### 12.1 통합 테이블 브라우저 & Safe Export (`/admin/db/explorer`)
- **도메인 화이트리스트 레지스트리 (`explorer.service.ts`)**: `ORDERAPP`, `G-MANAGER`, `WMS-G`, `STORE-INV`, `GLIFE-DISPATCH`, `CORE` 6대 도메인에 속한 승인 테이블만 조회 허용(임의 테이블/시스템 카탈로그 직접 조회 차단).
- **읽기 전용 원칙**: 테이블 스키마·Row 수·용량 및 페이지네이션 샘플(페이지당 50건) 조회만 제공하며, 개별 행 직접 수정/삭제는 제공하지 않음(Supabase Studio에 위임).
- **PII / 시크릿 자동 마스킹 (서버 계층 강제)**:
  - **완전 삭제(`[REDACTED]`)**: `pin_code`, `pin_hash`, `secret_key`, `hashed_secret`, `password_hash`, `access_token`, `refresh_token`, `rest_api_key`.
  - **부분 마스킹**: `email`, `contact_email`, `phone`, `contact_phone`, `business_number`, `ip_address`, `recipient_to`, `recipient_cc`, `created_by_email`.
- **감사 기록 강제 CSV Export (`exportExplorerTableCsvAction`)**: `requirePlatformAdminWithMfa()` 검증 후 최대 1,000건까지 마스킹된 CSV를 생성하고, 반환 전 `audit_logs`에 `action_type = 'DATA_EXPORT'`, `source_app = 'GLIFE-WEB-APP'`으로 불변 기록.

### 12.2 `GLIFE-DISPATCH` 배차 관제 & TLJ 마스터 승인 (`/admin/db/dispatch`)
- **TLJ Source Read-Only 불변 경계**: 외부 TLJ 시트에 쓰는 코드 경로는 전혀 존재하지 않으며, 오직 Shared Supabase의 `dispatch_*` 6개 테이블만 관제.
- **TLJ 마스터 승인 큐 (`dispatch_master_reviews`)**:
  - `PENDING` / `APPROVED` / `REJECTED` 상태별 후보 차량(`TRUCK`)·기사(`DRIVER`) 목록 조회.
  - `reviewDispatchMasterAction(reviewId, decision, notes)`: `requirePlatformAdminWithMfa({ requireRecentStepUp: true, maxStepUpAgeSeconds: 900 })` + `DB_CONTROL_WRITE_ENABLED === 'true'` Kill Switch 검증 후 `approve_dispatch_master_review()` RPC(`FOR UPDATE NOWAIT` 원자적 잠금 + `dispatch_vehicles`/`dispatch_drivers` 업서트 + `dispatch_audit_logs` & `audit_logs` 동시 기록) 호출.
- **배차 원장 · 차량/기사 마스터 · 동기화/감사 이력 뷰**: `dispatch_loads`(연결 `orders.order_no` 포함), `dispatch_vehicles`, `dispatch_drivers`, `dispatch_tlj_sync_runs`, `dispatch_audit_logs` 통합 조회.

---

## 13. Phase 4: 정기 자동 점검 스케줄러 & 중복 억제 경보 (`/admin/db/alerts`)
<!-- 작성일: 2026-12-10 | 인프라: Vercel Schedules (schedule/v1beta private function), finding_fingerprint 디바운스 -->

### 13.1 Vercel Schedules 프라이빗 스케줄 아키텍처
- 레거시 공개 `crons` + `CRON_SECRET` 대신 **Vercel Schedules 프라이빗 `function` 타깃**(`@vercel/schedules` `handleSchedule` + `experimentalTriggers: [{ type: 'schedule/v1beta' }]`)을 채택해 외부 URL 노출을 제거.
- 스케줄 정의 (`web-app/vercel.json`): `db-control-monitor` (`0 */6 * * *`, `America/New_York`, 매 6시간 정기 실행 — Hobby/Pro Jitter 한도 모두 안전).
- **멱등성 보장**: `metadata.executionId`를 `public.db_monitor_runs.execution_id` (`UNIQUE`)에 기록해 중복 전달 시 즉시 스킵.
- `src/proxy.ts` 매처에서 `api/schedules` 경로를 제외하여 프라이빗 스케줄러 호출이 로그인 리다이렉트에 차단되지 않도록 보장.

### 13.2 `finding_fingerprint` 기반 알림 디바운스 & 경보 채널
- **데이터 모델 (`20261211000400_phase4_db_monitor_and_alerts.sql`)**:
  - `public.db_monitor_runs`: 실행 이력, 지연시간, 커넥션 점유율, 락 건수, 린터/정합성 이상 건수, 발송·억제 알림 수 저장.
  - `public.db_alert_deliveries`: `(alert_key, finding_fingerprint, sent_at)` 기반 발송/억제 이력 (`SENT`, `SUPPRESSED_DEBOUNCE`, `SKIPPED_NO_CHANNEL`, `FAILED`).
- **디바운스 규칙**: 동일 `(alert_key, finding_fingerprint)`로 최근 `DB_ALERT_DEBOUNCE_MINUTES`(기본 360분 = 6시간) 이내 `SENT` 이력이 있으면 `SUPPRESSED_DEBOUNCE`로 억제. 신규 이상이거나 대상 행 집합(`finding_fingerprint`)이 변경되면 즉시 경보 발송.
- **외부 알림 웹훅**: `DB_CONTROL_ALERT_WEBHOOK_URL`(Slack/Discord/일반 JSON Webhook 호환) 및 선택적 `DB_CONTROL_ALERT_WEBHOOK_SECRET`(HMAC-SHA256 `X-GLIFE-Alert-Signature` 서명). 미설정 시 `SKIPPED_NO_CHANNEL`로 기록되며 `/admin/db/alerts` 인앱 콘솔에서 즉시 확인 가능.
- **수동 즉시 점검**: `/admin/db/alerts`에서 `requirePlatformAdminWithMfa()` 검증 후 `triggerManualDbMonitorAction()`으로 온디맨드 실행 지원.
