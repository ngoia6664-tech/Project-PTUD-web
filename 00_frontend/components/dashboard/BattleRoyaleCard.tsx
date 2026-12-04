import Link from "next/link";
import { Swords } from "lucide-react";
import "./overview-pixel.css";

/** Thẻ Đấu trường KMA dẫn tới /battleground. */
export default function BattleRoyaleCard() {
  return (
    <section className="ov-arena" aria-labelledby="ov-arena-title">
      <h2 id="ov-arena-title">
        <Swords size={22} color="#FFD979" aria-hidden="true" />
        Đấu trường KMA
      </h2>
      <p>Sân chơi học thuật • Rèn luyện • Thi đua</p>
      <Link href="/battleground" className="ov-arena-cta">Chơi KMA Battle Royale ›</Link>
      <span className="ov-arena-bricks" aria-hidden="true" />
    </section>
  );
}
