import BtnSections from "./BtnSections";
import type { SectionProps } from "./type";

/**
 * Section 1 (Hero):
 * - Nền chính là không gian Vũ trụ Mật mã tối (CosmicCanvas phía sau).
 * - Ảnh cổng KMA làm hậu cảnh điện ảnh lệch phải + vignette/mask tối mềm
 *   (tách biệt hoàn toàn với vùng chữ bên trái và thanh Navbar trên cùng).
 */
export function Introduction({
  title,
  description,
  goToSection,
}: SectionProps) {
  const lines = title
    .split(".")
    .map((s) => s.trim())
    .filter(Boolean);
  const firstLine = lines[0] ? `${lines[0]}.` : title;
  const secondLine = lines[1] ? `${lines[1]}.` : "";

  return (
    <section className="home-introduction" aria-labelledby="homeHeroTitle">
      {/* Hậu cảnh điện ảnh lệch phải: cổng KMA hòa tan vào nền vũ trụ tối */}
      <div className="home-hero-layers" aria-hidden="true">
        <div className="home-hero-gate-stage">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            className="home-hero-gate"
            src="/assets/kma-gate-hero.webp"
            width={1280}
            height={720}
            alt="Cổng Học viện Kỹ thuật Mật mã trong không gian số KMA Overall"
          />
          <div className="home-hero-gate-rim" />
        </div>
        <div className="home-hero-veil" />
      </div>

      {/* Nội dung chữ sắc nét bên trái trên nền vũ trụ tối */}
      <div className="home-hero-copy">
        <div className="home-hero-eyebrow">
          <span className="home-hero-eyebrow-dot" aria-hidden="true" />
          <span>Học viện Kỹ thuật Mật mã • KMA Overall</span>
        </div>

        <h1 className="home-hero-title" id="homeHeroTitle">
          <span className="home-line">
            <span>{firstLine}</span>
          </span>
          {secondLine && (
            <span className="home-line">
              <span>{secondLine}</span>
            </span>
          )}
        </h1>

        <p className="home-hero-lead">
          <span className="home-desktop-description">{description}</span>
          <span className="hidden home-mobile-description">Học tập, chia sẻ và kết nối tại KMA.</span>
        </p>

        <div className="home-hero-actions">
          <BtnSections
            name="Bắt đầu khám phá"
            variant="primary"
            effect="shimmer"
            onClick={() => goToSection(1)}
          />
          <BtnSections
            name="Vào cổng sinh viên"
            variant="quiet"
            href="/dashboard"
          />
        </div>
      </div>

      <button
        type="button"
        className="home-hero-cue"
        aria-label="Cuộn xuống phần Học tập"
        onClick={() => goToSection(1)}
      >
        <span aria-hidden="true" />
        Cuộn để bước qua cổng
      </button>
    </section>
  );
}
