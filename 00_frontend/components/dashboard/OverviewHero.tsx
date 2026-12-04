import HeroScene from "@/components/dashboard/HeroScene";
import HeroNewsNote from "@/components/dashboard/HeroNewsNote";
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
    <section className="ov-box ov-hero ov-hero--room" aria-label="Chào mừng">
      <HeroScene />
      <div className="ov-hero-body">
        <p className="ov-eyebrow">Học viện Kỹ thuật Mật mã</p>
        <h1 className="ov-title">Chào, <span>{name}</span>!</h1>
        <p className="ov-sub">{subtitle}</p>
        <NextClassCard nextClass={nextClass} />
      </div>
      <HeroNewsNote />
    </section>
  );
}
