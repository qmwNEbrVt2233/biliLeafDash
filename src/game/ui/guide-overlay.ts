import { UI_ASSETS } from "../assets";
import { CANVAS_HEIGHT, CANVAS_WIDTH } from "../config";

export function showGuideOverlay(
  root: ShadowRoot,
  scale: number,
  onComplete: () => void,
  fromEndPage = false,
): void {
  const steps = UI_ASSETS.guideSteps;
  let currentStep = 0;

  const wrapper = document.createElement("div");
  wrapper.classList.add("full");
  Object.assign(wrapper.style, {
    overflow: "hidden",
    zIndex: "1",
  });
  root.appendChild(wrapper);

  const container = document.createElement("div");
  container.classList.add("guide-container");
  Object.assign(container.style, {
    position: "absolute",
    width: `${CANVAS_WIDTH}px`,
    height: `${CANVAS_HEIGHT}px`,
    top: "0",
    left: "0",
    background: "rgba(0,0,0,0.1)",
    transformOrigin: "top left",
    transform: `scale(${scale || 1})`,
  });

  const styleEl = document.createElement("style");
  styleEl.textContent = `
    .guide-close {
      position: absolute;
      width: 58px;
      height: 58px;
      top: 28px;
      left: 1132px;
      cursor: pointer;
      background: url(${UI_ASSETS.icons.close});
    }
    .guide-arrow {
      position: absolute;
      width: 40px;
      height: 30px;
      top: 24px;
      left: 160px;
      background: url(${UI_ASSETS.icons.arrow});
    }
    @keyframes arrow_floating {
      from { transform: translateX(0px); }
      to   { transform: translateX(5px); }
    }
    @keyframes arrow_floating_r {
      from { transform: scaleX(-1) translateX(0px); }
      to   { transform: scaleX(-1) translateX(-5px); }
    }
  `;
  container.appendChild(styleEl);

  const bubble = document.createElement("div");
  bubble.classList.add("content-bubble");
  container.appendChild(bubble);

  const closeBtn = document.createElement("div");
  closeBtn.classList.add("guide-close");
  container.appendChild(closeBtn);

  const slideHolder = document.createElement("div");
  Object.assign(slideHolder.style, {
    position: "absolute",
    width: "460px",
    height: "200px",
    top: "86px",
    left: "712px",
    display: "flex",
    alignItems: "center",
  });

  const slideImg = document.createElement("img");
  slideImg.src = steps[0];
  slideHolder.appendChild(slideImg);
  container.appendChild(slideHolder);

  const nextBtn = document.createElement("div");
  nextBtn.classList.add("option-bubble");
  Object.assign(nextBtn.style, {
    position: "absolute",
    top: "158px",
    left: "1185px",
  });
  const nextArrow = document.createElement("div");
  nextArrow.classList.add("guide-arrow");
  nextArrow.style.animation = "0.5s linear infinite alternate arrow_floating";
  const nextLabel = document.createTextNode("怎么办");
  nextBtn.appendChild(nextLabel);
  nextBtn.appendChild(nextArrow);

  const prevBtn = document.createElement("div");
  prevBtn.classList.add("option-bubble");
  Object.assign(prevBtn.style, {
    position: "absolute",
    top: "245px",
    left: "1186px",
    display: "none",
  });
  const prevArrow = document.createElement("div");
  prevArrow.classList.add("guide-arrow");
  Object.assign(prevArrow.style, {
    transform: "scaleX(-1)",
    animation: "0.5s linear infinite alternate arrow_floating_r",
  });
  const prevLabel = document.createTextNode("没听清...");
  prevBtn.appendChild(prevLabel);
  prevBtn.appendChild(prevArrow);

  container.appendChild(nextBtn);
  container.appendChild(prevBtn);

  const goToStep = (stepIndex: number) => {
    if (stepIndex < 0 || stepIndex > steps.length) return;
    if (stepIndex === steps.length) {
      wrapper.parentNode?.removeChild(wrapper);
      onComplete();
      return;
    }

    if (stepIndex === 0) {
      nextLabel.textContent = "怎么办";
      prevBtn.style.display = "none";
    }
    if (stepIndex === 1) {
      prevBtn.style.display = "block";
      nextLabel.textContent = "嗯嗯";
    }
    if (stepIndex === steps.length - 2) {
      nextLabel.textContent = "嗯嗯";
    }
    if (stepIndex === steps.length - 1) {
      nextLabel.textContent = "OK，来吧";
    }

    currentStep = stepIndex;
    slideImg.src = steps[currentStep];
  };

  nextBtn.addEventListener("click", () => goToStep(currentStep + 1));
  prevBtn.addEventListener("click", () => goToStep(currentStep - 1));
  closeBtn.addEventListener("click", () => {
    wrapper.parentNode?.removeChild(wrapper);
    if (!fromEndPage) {
      onComplete();
    }
  });

  wrapper.appendChild(container);
}
