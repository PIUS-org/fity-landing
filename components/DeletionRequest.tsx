"use client";
import { useEffect, useState } from "react";
import {
  createMockApi,
  getMockScenario,
  httpApi,
  isApiConfigured,
  PROVIDER_LABEL,
  type Account,
  type AccountDeletionApi,
  type SubmitResult,
} from "@/lib/accountDeletion";
import { LINKS } from "@/lib/links";

type State =
  | { step: "start" }
  | { step: "verifying" }
  | { step: "verify_failed"; reason: "canceled" | "failed" }
  | { step: "error" }
  | { step: "none" }
  | { step: "already_requested" }
  | { step: "confirm"; account: Account; submitting: boolean }
  | { step: "done"; result: SubmitResult };

const STEPS = ["휴대폰 본인확인", "계정 확인", "삭제 요청"];

function formatDate(ymd: string) {
  const [y, m, d] = ymd.split("-");
  return y && m && d ? `${y}년 ${Number(m)}월 ${Number(d)}일` : ymd;
}

function CsLink() {
  return (
    <a href={LINKS.cs} target="_blank" rel="noopener noreferrer">
      FITY 카카오톡 채널
    </a>
  );
}

/** /account-deletion/ 의 웹 계정 삭제 요청 카드. API 연결은 lib/accountDeletion.ts */
export default function DeletionRequest() {
  const [api, setApi] = useState<AccountDeletionApi | null>(isApiConfigured ? httpApi : null);
  const [mock, setMock] = useState<string | null>(null);
  const [state, setState] = useState<State>({ step: "start" });
  const [agreeInfo, setAgreeInfo] = useState(false);
  const [agreeFinal, setAgreeFinal] = useState(false);

  useEffect(() => {
    const s = getMockScenario();
    if (s) {
      setApi(createMockApi(s));
      setMock(s);
    }
  }, []);

  const stepIndex =
    state.step === "done" ? 3 : state.step === "confirm" ? 2 : state.step === "none" || state.step === "already_requested" ? 1 : 0;

  async function startVerify() {
    if (!api) return;
    setState({ step: "verifying" });
    try {
      const v = await api.verify();
      if (!v.ok) return setState({ step: "verify_failed", reason: v.reason });
      const r = await api.lookup();
      if (r.status === "none") return setState({ step: "none" });
      if (r.status === "already_requested") return setState({ step: "already_requested" });
      setAgreeInfo(false);
      setAgreeFinal(false);
      setState({ step: "confirm", account: r.account, submitting: false });
    } catch {
      setState({ step: "error" });
    }
  }

  async function submit(account: Account) {
    if (!api) return;
    setState({ step: "confirm", account, submitting: true });
    try {
      const result = await api.submit();
      setState({ step: "done", result });
    } catch {
      setState({ step: "error" });
    }
  }

  function reset() {
    setState({ step: "start" });
  }

  /* API 연결 전 : 고객센터 안내 */
  if (!api) {
    return (
      <section className="del-card" aria-labelledby="del-title">
        <h2 id="del-title" className="del-title">웹에서 계정 삭제 요청하기</h2>
        <p className="del-text">
          앱을 설치하지 않아도 계정 삭제를 요청할 수 있어요. <CsLink />(평일 10~18시)로 &ldquo;계정 삭제 요청&rdquo;과 가입한 SNS 종류를 보내 주시면, 본인 확인 뒤 처리해 드려요.
        </p>
        <div className="del-actions">
          <a className="btn btn-ink" href={LINKS.cs} target="_blank" rel="noopener noreferrer">카카오톡 채널로 요청하기</a>
        </div>
      </section>
    );
  }

  return (
    <section className="del-card" aria-labelledby="del-title" aria-live="polite">
      {mock && <p className="del-mock">개발 미리보기 · mock={mock}</p>}
      <h2 id="del-title" className="del-title">웹에서 계정 삭제 요청하기</h2>

      <ol className="del-steps">
        {STEPS.map((label, i) => (
          <li key={label} className={i < stepIndex ? "is-done" : i === stepIndex ? "is-on" : ""}>
            <span className="del-step-no">{i + 1}</span>
            {label}
          </li>
        ))}
      </ol>

      {(state.step === "start" || state.step === "verifying") && (
        <>
          <p className="del-text">
            앱을 설치하지 않아도 이곳에서 FITY 고객 계정 삭제(회원 탈퇴)를 요청할 수 있어요. 가입할 때와 같은 명의의 휴대폰으로 본인확인을 하면 가입된 계정을 찾아 드려요.
          </p>
          {state.step === "verifying" && <p className="del-hint">본인확인 창에서 인증을 마쳐 주세요. 창이 보이지 않으면 팝업 차단을 해제해 주세요.</p>}
          <div className="del-actions">
            <button type="button" className="btn btn-ink" onClick={startVerify} disabled={state.step === "verifying"}>
              {state.step === "verifying" ? "본인확인 진행 중…" : "휴대폰 본인확인"}
            </button>
          </div>
          <p className="del-note">이 화면은 고객 계정용이에요. 전문가 계정 탈퇴는 <CsLink />로 문의해 주세요.</p>
        </>
      )}

      {state.step === "verify_failed" && (
        <>
          <p className="del-alert">
            {state.reason === "canceled" ? "본인확인이 취소됐어요." : "본인확인을 완료하지 못했어요."} 다시 시도해 주세요.
          </p>
          <div className="del-actions">
            <button type="button" className="btn btn-ink" onClick={startVerify}>다시 본인확인하기</button>
          </div>
        </>
      )}

      {state.step === "error" && (
        <>
          <p className="del-alert">일시적인 오류로 요청을 처리하지 못했어요. 잠시 후 다시 시도해 주세요.</p>
          <p className="del-text">문제가 계속되면 <CsLink />(평일 10~18시)로 알려 주세요.</p>
          <div className="del-actions">
            <button type="button" className="btn btn-line" onClick={reset}>처음으로</button>
          </div>
        </>
      )}

      {state.step === "none" && (
        <>
          <p className="del-result">본인확인 정보로 가입된 FITY 계정이 없어요.</p>
          <p className="del-text">
            다른 명의의 휴대폰으로 가입했다면 그 휴대폰으로 다시 본인확인해 주세요. 계정을 찾기 어려우면 <CsLink />(평일 10~18시)로 문의해 주세요.
          </p>
          <div className="del-actions">
            <button type="button" className="btn btn-line" onClick={reset}>처음으로</button>
          </div>
        </>
      )}

      {state.step === "already_requested" && (
        <>
          <p className="del-result">이미 계정 삭제가 요청된 계정이에요.</p>
          <p className="del-text">
            진행 중인 거래가 끝나면 탈퇴 처리가 완료되고, 완료되면 본인확인한 휴대폰 번호로 알려 드려요. 궁금한 점은 <CsLink />로 문의해 주세요.
          </p>
        </>
      )}

      {state.step === "confirm" && (
        <>
          <dl className="del-account">
            <div><dt>가입 SNS</dt><dd>{PROVIDER_LABEL[state.account.provider]}</dd></div>
            <div><dt>닉네임</dt><dd>{state.account.nicknameMasked}</dd></div>
            <div><dt>가입일</dt><dd>{formatDate(state.account.joinedAt)}</dd></div>
          </dl>

          {state.account.pendingTransactions > 0 && (
            <div className="del-warn">
              <strong>진행 중인 거래 {state.account.pendingTransactions}건이 있어요.</strong>
              <p>
                지금 삭제를 요청해도 진행 중인 컨설팅 · 환불 · 분쟁 절차가 끝난 뒤 탈퇴가 완료돼요. 요청한 뒤에는 새 컨설팅 구매와 핏 요청 등록이 제한돼요.
              </p>
            </div>
          )}

          <div className="del-checks">
            <label>
              <input type="checkbox" checked={agreeInfo} onChange={(e) => setAgreeInfo(e.target.checked)} disabled={state.submitting} />
              <span>아래 안내의 삭제되는 정보와 법에 따라 보관되는 정보를 확인했어요.</span>
            </label>
            <label>
              <input type="checkbox" checked={agreeFinal} onChange={(e) => setAgreeFinal(e.target.checked)} disabled={state.submitting} />
              <span>탈퇴가 완료되면 계정과 핏노트 · 찜 · 컨설팅 이용 내역을 되돌릴 수 없어요.</span>
            </label>
          </div>

          <div className="del-actions">
            <button
              type="button"
              className="btn btn-ink"
              onClick={() => submit(state.account)}
              disabled={!agreeInfo || !agreeFinal || state.submitting}
            >
              {state.submitting ? "요청 중…" : "계정 삭제 요청"}
            </button>
            <button type="button" className="btn btn-line" onClick={reset} disabled={state.submitting}>취소</button>
          </div>
        </>
      )}

      {state.step === "done" && (
        <>
          {state.result.status === "completed" ? (
            <>
              <p className="del-result">계정 삭제가 완료됐어요.</p>
              <p className="del-text">
                계정과 개인정보는 아래 안내에 따라 삭제됐어요. 법에 따라 보관해야 하는 정보는 정해진 기간 동안 분리 보관한 뒤 삭제해요. 그동안 FITY를 이용해 주셔서 감사합니다.
              </p>
            </>
          ) : (
            <>
              <p className="del-result">계정 삭제 요청이 접수됐어요.</p>
              <p className="del-text">
                진행 중인 거래 {state.result.pendingTransactions}건이 끝나면 탈퇴 처리가 완료되고, 완료되면 본인확인한 휴대폰 번호로 알려 드려요. 그때까지 새 컨설팅 구매와 핏 요청 등록은 제한돼요.
              </p>
            </>
          )}
          <p className="del-note">문의 : <CsLink /> (평일 10~18시)</p>
        </>
      )}
    </section>
  );
}
