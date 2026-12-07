import { BannerGameSpring2022 } from "./game/game";

window.BannerGameSpring2022 = BannerGameSpring2022;

const container = document.getElementById("i_cecream");
if (container) {
  const game = new BannerGameSpring2022(container);
  void game.init().then(() => game.start());
}

export { BannerGameSpring2022 };
