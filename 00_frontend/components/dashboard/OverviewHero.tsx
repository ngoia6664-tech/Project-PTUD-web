import Link from "next/link";
import HeroScene from "@/components/dashboard/HeroScene";
import NextClassCard from "@/components/dashboard/NextClassCard";
import type { ScheduleEvent } from "@/lib/mock/dashboard";
import "./overview-pixel.css";
import "./hero-scene.css";

interface OverviewHeroProps {
  name: string;
  subtitle: string;
  nextClass: ScheduleEvent | null;
}

export default function OverviewHero({ name, subtitle, nextClass }: OverviewHeroProps) {
  return (
    <section className="ov-box ov-hero ov-hero--neo" aria-label="Chào mừng">
      <div className="ov-hero-body">
        <p className="ov-eyebrow">Học viện Kỹ thuật Mật mã</p>
        <h1 className="ov-title">
          Chào, <span>{name}</span>!
        </h1>
        <p className="ov-sub">{subtitle}</p>
        <NextClassCard nextClass={nextClass} />
        <div className="ov-cta">
          <Link href="/dashboard/schedule" className="ov-btn ov-btn--primary">
            Xem lịch tuần
          </Link>
          <Link href="/dashboard/study" className="ov-btn ov-btn--ghost">
            Góc học tập
          </Link>
        </div>
      </div>

      <div className="ov-hero-art">
        <HeroScene />
      </div>
    </section>
  );
}
