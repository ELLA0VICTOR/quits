import { Nav } from "./components/Nav";
import { Hero } from "./components/Hero";
import { Split } from "./components/Split";
import { Ranking } from "./components/Ranking";
import { Settle } from "./components/Settle";
import { Seeker } from "./components/Seeker";
import { TryIt } from "./components/TryIt";
import { End } from "./components/End";
import { Footer } from "./components/Footer";

export default function App() {
  return (
    <>
      <Nav />
      <Hero />
      <Split />
      <Ranking />
      <Settle />
      <Seeker />
      <TryIt />
      <End />
      <Footer />
    </>
  );
}
