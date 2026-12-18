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

/* ---------- 실제 API ---------- */
/*
 * 서버 : {API_BASE}/public/account-deletion (FITY API, AccountDeletionController)
 * - verify : 팝업으로 /verify/start 를 연다. 서버가 본인확인 세션 쿠키(httpOnly · Secure · SameSite=Lax)를 발급하고 KCP 인증창을 띄운 뒤,
 *            결과 페이지가 opener.postMessage({ type: "fity-del", ok, reason }) 를 보낸다 (개인정보 없음).
 *            API 주소의 origin + 우리가 연 팝업에서 온 메시지만 받는다. 메시지 없이 창이 닫히면 /status 로 한 번 확인한다
 *            (인증창 쪽 보안 헤더로 opener 연결이 끊긴 경우 대비).
 * - lookup · submit : 쿠키로만 인증 (credentials: "include"). 토큰은 이 코드가 보거나 저장하지 않는다.
 *   CSRF 대책으로 X-Fity-Csrf 헤더를 붙인다 (서버가 헤더 + Origin 을 확인).
 */
const DEL_PATH = "/public/account-deletion";
const VERIFY_TIMEOUT_MS = 10 * 60 * 1000;
const MESSAGE_TYPE = "fity-del";

function apiOrigin(): string | null {
  try {
    return new URL(API_BASE).origin;
  } catch {
    return null;
  }
}

/** 화면이 알아야 하는 실패만 오류로 던진다 (화면은 오류면 다시 시도 안내) */
async function postJson<T>(path: string): Promise<T> {
  const res = await fetch(`${API_BASE}${DEL_PATH}${path}`, {
    method: "POST",
    credentials: "include",
    cache: "no-store",
    headers: { "X-Fity-Csrf": "1" },
  });
  if (!res.ok) throw new Error(`account-deletion ${path} ${res.status}`);
  return (await res.json()) as T;
}

export const httpApi: AccountDeletionApi = {
  verify() {
    const origin = apiOrigin();
    if (!origin) return Promise.resolve({ ok: false, reason: "failed" } as VerifyResult);
    // 클릭 이벤트 안에서 바로 연다 (await 전에 열어야 팝업 차단을 피함)
    const url = `${API_BASE}${DEL_PATH}/verify/start?o=${encodeURIComponent(window.location.origin)}`;
    const w = 480;
    const h = 720;
    const left = Math.max(0, Math.round(window.screenX + (window.outerWidth - w) / 2));
    const top = Math.max(0, Math.round(window.screenY + (window.outerHeight - h) / 2));
    const popup = window.open(url, "fity-account-deletion", `popup=yes,width=${w},height=${h},left=${left},top=${top}`);
    if (!popup) return Promise.resolve({ ok: false, reason: "failed" } as VerifyResult);

    return new Promise<VerifyResult>((resolve) => {
      let finished = false;
      const finish = (r: VerifyResult) => {
        if (finished) return;
        finished = true;
        window.removeEventListener("message", onMessage);
        window.clearInterval(watch);
        window.clearTimeout(timeout);
        resolve(r);
      };
      const onMessage = (e: MessageEvent) => {
        if (e.origin !== origin || e.source !== popup) return;
        const d = e.data as { type?: unknown; ok?: unknown; reason?: unknown } | null;
        if (!d || d.type !== MESSAGE_TYPE || typeof d.ok !== "boolean") return;
        if (d.ok) finish({ ok: true });
        else finish({ ok: false, reason: d.reason === "canceled" ? "canceled" : "failed" });
      };
      window.addEventListener("message", onMessage);
      // 결과 메시지 없이 창이 닫히면 : 서버 세션이 본인확인됐는지 한 번 확인 (아니면 사용자가 닫은 것)
      const watch = window.setInterval(() => {
        if (!popup.closed || finished) return;
        window.clearInterval(watch);
        window.setTimeout(() => {
          if (finished) return;
          postJson<{ verified: boolean }>("/status")
            .then((s) => finish(s.verified ? { ok: true } : { ok: false, reason: "canceled" }))
            .catch(() => finish({ ok: false, reason: "canceled" }));
        }, 400);
      }, 500);
      const timeout = window.setTimeout(() => {
        try {
          popup.close();
        } catch {
          /* 이미 닫힘 */
        }
        finish({ ok: false, reason: "failed" });
      }, VERIFY_TIMEOUT_MS);
    });
  },
  async lookup() {
    return postJson<LookupResult>("/lookup");
  },
  async submit() {
    return postJson<SubmitResult>("/submit");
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
