import Link from "next/link";
import { Swords } from "lucide-react";
import "./overview-pixel.css";

/** Thẻ Đấu trường KMA dẫn tới /battleground theo phong cách Neo-brutalism. */
export default function BattleRoyaleCard() {
  return (
    <section className="ov-arena" aria-labelledby="ov-arena-title">
      <div className="ov-arena-copy">
        <h2 id="ov-arena-title">
          <Swords size={22} strokeWidth={2.5} color="#ffd979" aria-hidden="true" />
          Đấu trường KMA
        </h2>
        <p>Sân chơi học thuật • Rèn luyện • Thi đua</p>
      </div>
      <Link href="/battleground" className="ov-arena-cta">
        Chơi KMA Battle Royale ›
      </Link>
    </section>
  );
}
