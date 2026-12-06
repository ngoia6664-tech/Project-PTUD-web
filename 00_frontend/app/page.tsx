import HomePage from "@/components/home/HomePage";
import HomeHeader from "@/components/home/HomeHeader";
import HomeGate from "@/components/home/HomeGate";
import HomeTape from "@/components/home/HomeTape";
import HomeGpaDemo from "@/components/home/HomeGpaDemo";
import HomeRoom from "@/components/home/HomeRoom";
import HomeSchedule from "@/components/home/HomeSchedule";
import HomeCtf from "@/components/home/HomeCtf";
import HomeFaqCta from "@/components/home/HomeFaqCta";
import HomeOverlays from "@/components/home/HomeOverlays";

export default function Home() {
  return (
    <HomePage>
      <HomeHeader />
      <HomeGate />
      <HomeTape />
      <HomeGpaDemo />
      <HomeRoom />
      <HomeSchedule />
      <HomeCtf />
      <HomeFaqCta />
      <HomeOverlays />
    </HomePage>
  );
}
