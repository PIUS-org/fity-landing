/**
 * 웹 계정 삭제 요청 — 화면(components/DeletionRequest.tsx)과 API 사이의 연결 지점.
 *
 * 화면은 아래 AccountDeletionApi 인터페이스만 사용한다.
 * - 본인확인 · 계정 조회 · 삭제 요청의 실제 처리(KCP 연동, 세션, 보안)는 API 쪽에서 구현한다 → httpApi.
 * - 토큰 · 개인정보(DI, 전화번호 등)는 화면에 저장하지 않는다. 본인확인 세션은 API가 발급하는 httpOnly 쿠키를 전제로 한다.
 * - NEXT_PUBLIC_ACCOUNT_API_BASE가 비어 있으면 화면은 요청 카드 대신 고객센터 안내를 보여 준다(isApiConfigured).
 * - 개발 모드(next dev)에서는 ?mock=found|pending|none|requested|fail 로 각 화면 상태를 볼 수 있다(mockApi).
 */

export type Provider = "kakao" | "google" | "apple";

export type Account = {
  provider: Provider;
  /** 마스킹된 닉네임 (예: "핏**") — 원본은 받지 않는다 */
  nicknameMasked: string;
  /** 가입일 YYYY-MM-DD */
  joinedAt: string;
  /** 진행 중 거래(컨설팅 · 환불 · 분쟁) 건수 */
  pendingTransactions: number;
};

export type VerifyResult = { ok: true } | { ok: false; reason: "canceled" | "failed" };
export type LookupResult = { status: "found"; account: Account } | { status: "none" } | { status: "already_requested" };
/** completed : 바로 탈퇴 처리됨 / scheduled : 진행 중 거래가 끝난 뒤 탈퇴 처리 */
export type SubmitResult = { status: "completed" } | { status: "scheduled"; pendingTransactions: number };

export interface AccountDeletionApi {
  /** KCP 휴대폰 본인확인 팝업을 열고 결과를 기다린다. 사용자가 닫으면 canceled */
  verify(): Promise<VerifyResult>;
  /** 본인확인 결과(DI)로 가입된 고객 계정을 찾는다. 마스킹된 정보만 돌려준다 */
  lookup(): Promise<LookupResult>;
  /** 계정 삭제(회원 탈퇴)를 요청한다 */
  submit(): Promise<SubmitResult>;
}

export const PROVIDER_LABEL: Record<Provider, string> = { kakao: "카카오", google: "구글", apple: "애플" };

export const API_BASE = process.env.NEXT_PUBLIC_ACCOUNT_API_BASE ?? "";
export const isApiConfigured = API_BASE !== "";

/* ---------- 실제 API (API 세션에서 구현) ---------- */
export const httpApi: AccountDeletionApi = {
  async verify() {
    // TODO(API): KCP 본인확인 시작 → 팝업 → 콜백 결과 수신(postMessage origin 검증) → { ok } 반환
    throw new Error("httpApi.verify not implemented");
  },
  async lookup() {
    // TODO(API): 본인확인 세션(httpOnly 쿠키, credentials: "include")으로 계정 조회
    throw new Error("httpApi.lookup not implemented");
  },
  async submit() {
    // TODO(API): 본인확인 세션으로 삭제 요청. 서버에서 세션 · 계정 상태를 다시 검증
    throw new Error("httpApi.submit not implemented");
  },
};

/* ---------- 개발용 mock (next dev 에서만) ---------- */
export type MockScenario = "found" | "pending" | "none" | "requested" | "fail";
const MOCK_SCENARIOS: MockScenario[] = ["found", "pending", "none", "requested", "fail"];

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function createMockApi(scenario: MockScenario): AccountDeletionApi {
  const account: Account = {
    provider: "kakao",
    nicknameMasked: "핏**",
    joinedAt: "2026-11-20",
    pendingTransactions: scenario === "pending" ? 2 : 0,
  };
  return {
    async verify() {
      await wait(1000);
      return scenario === "fail" ? { ok: false, reason: "failed" } : { ok: true };
    },
    async lookup() {
      await wait(600);
      if (scenario === "none") return { status: "none" };
      if (scenario === "requested") return { status: "already_requested" };
      return { status: "found", account };
    },
    async submit() {
      await wait(1000);
      return account.pendingTransactions > 0
        ? { status: "scheduled", pendingTransactions: account.pendingTransactions }
        : { status: "completed" };
    },
  };
}

/** 개발 모드에서 ?mock= 값이 있으면 mock 시나리오를 돌려준다. 운영 빌드에서는 항상 null */
export function getMockScenario(): MockScenario | null {
  if (process.env.NODE_ENV !== "development" || typeof window === "undefined") return null;
  const v = new URLSearchParams(window.location.search).get("mock");
  return MOCK_SCENARIOS.includes(v as MockScenario) ? (v as MockScenario) : null;
}
