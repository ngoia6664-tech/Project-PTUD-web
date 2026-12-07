import HomePage from "@/components/home/HomePage";
import HomeHeader from "@/components/home/HomeHeader";
import HomeGate from "@/components/home/HomeGate";
import HomeTape from "@/components/home/HomeTape";
import HomeNews from "@/components/home/HomeNews";
import HomeGpaDemo from "@/components/home/HomeGpaDemo";
import HomeSchedule from "@/components/home/HomeSchedule";
import HomeArena from "@/components/home/HomeArena";
import HomeRoom from "@/components/home/HomeRoom";
import HomeFaqCta from "@/components/home/HomeFaqCta";
import HomeOverlays from "@/components/home/HomeOverlays";

export default function Home() {
  return (
    <HomePage>
      <HomeHeader />
      <HomeGate />
      <HomeTape />
      <HomeNews />
      <HomeGpaDemo />
      <HomeSchedule />
      <HomeArena />
      <HomeRoom />
      <HomeFaqCta />
      <HomeOverlays />
    </HomePage>
  );
}
