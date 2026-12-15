import StoreButtons from "./StoreButtons";
import QrBlock from "./QrBlock";

export default function Download() {
  return (
      <section className="sec" id="download" aria-labelledby="dl-title">
        <div className="wrap grid dl-grid">
          <div className="dl-copy">
            <p className="eyebrow">Download FITY</p>
            <h2 className="h2" id="dl-title">나에게 어울리는 스타일,<br />지금 찾아보세요.</h2>
            <p className="body">전문가와 함께 알아가는 나만의 컬러와 스타일. FITY에서 시작해 보세요.</p>
            <StoreButtons loc="download" />
            <QrBlock />
          </div>
          <div className="dl-pics">
            <div className="slot" data-slot="download-1"><img src="/img/v7/download-1.jpg" alt="휴대폰으로 FITY 앱을 보는 장면" loading="lazy" width="600" height="860" style={{ objectPosition: "50% 30%" }} /></div>
            <div className="slot" data-slot="download-2"><img src="/img/v7/download-2.jpg" alt="컨설팅 결과대로 스타일링하고 외출하는 장면" loading="lazy" width="600" height="860" style={{ objectPosition: "50% 30%" }} /></div>
          </div>
        </div>
      </section>
  );
}
