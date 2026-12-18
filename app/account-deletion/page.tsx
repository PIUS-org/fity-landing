import type { Metadata } from "next";
import PolicyPage from "@/components/PolicyPage";
import DeletionRequest from "@/components/DeletionRequest";

const TITLE = "계정 삭제 안내 | FITY 핏티";
const DESCRIPTION = "FITY(핏티) 고객 계정 삭제 방법 : 앱 설치 없이 웹에서 휴대폰 본인확인으로 계정 삭제 요청, 앱에서 회원 탈퇴, 삭제 · 보관되는 정보";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/account-deletion/" },
  openGraph: { type: "website", siteName: "FITY", locale: "ko_KR", url: "/account-deletion/", title: TITLE, description: DESCRIPTION, images: [{ url: "/img/v6/og.jpg", width: 1200, height: 630 }] },
};

export default function Page() {
  return <PolicyPage slug="account-deletion" before={<DeletionRequest />} />;
}
