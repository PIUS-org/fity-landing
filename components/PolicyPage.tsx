import type { ReactNode } from "react";
import { getPolicy, type PolicySlug } from "@/lib/policy";
import Footer from "./Footer";
import Toast from "./Toast";

/** 공개 문서 페이지 : 서비스 이용약관 · 개인정보 처리방침 (/policy/terms, /policy/privacy), 계정 삭제 안내 (/account-deletion) */
export default function PolicyPage({ slug, before }: { slug: PolicySlug; before?: ReactNode }) {
  const p = getPolicy(slug);
  const other = slug === "privacy" ? { href: "/policy/terms/", label: "서비스 이용약관" } : { href: "/policy/privacy/", label: "개인정보 처리방침" };
  return (
    <>
      <header className="hdr is-scrolled">
        <div className="wrap">
          <a className="logo" href="/" aria-label="FITY 홈으로">
            <img src="/img/logo/logo-wordmark-ink.svg" alt="FITY 핏티" width={53} height={36} />
          </a>
          <div className="hdr-right">
            <a className="link-expert" href={other.href}>{other.label}</a>
          </div>
        </div>
      </header>
      <main className="policy">
        <div className="wrap">
          <p className="eyebrow">Policy</p>
          <h1>{p.title}</h1>
          {(p.version || p.effectiveDate) && (
            <p className="policy-meta">
              {p.version && <span>버전 {p.version}</span>}
              {p.effectiveDate && !p.effectiveDate.includes("{{") && <span>시행일 {p.effectiveDate}</span>}
            </p>
          )}
          {before}
          <article className="policy-body" dangerouslySetInnerHTML={{ __html: p.html }} />
        </div>
      </main>
      <Footer />
      <Toast />
    </>
  );
}
