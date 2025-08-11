class FallbackRenderer {
  constructor(configLoader = null) {
    this.configLoader = configLoader;
  }

  renderCircleIndicator(
    position,
    damageNumber,
    color,
    elementId,
    fallbackSettings = null
  ) {
    if (
      !position ||
      typeof position.x === "undefined" ||
      typeof position.y === "undefined"
    ) {
      console.warn("Invalid position provided for circle indicator");
      return "";
    }

    const number =
      typeof damageNumber === "number" && damageNumber < 10
        ? `0${damageNumber}`
        : `${damageNumber}`;

    const settings = fallbackSettings || this.getDefaultFallbackSettings();

    const stateClass = /^#?007bff$/i.test(color) ? "success" : "error";

    const ring1 =
      stateClass === "success"
        ? "rgba(1, 101, 255, 0.14)"
        : "rgba(242, 55, 55, 0.14)";
    const ring2 =
      stateClass === "success"
        ? "rgba(1, 101, 255, 0.08)"
        : "rgba(242, 55, 55, 0.08)";
    return `
      <div class="damage-number-badge-ring ring2" style="position:absolute; top:${position.y}%; left:${position.x}%; transform: translate(-50%, -50%); width: 60px; height: 60px; border-radius:50%; background:${ring2}; z-index: 5;"></div>
      <div class="damage-number-badge-ring ring1" style="position:absolute; top:${position.y}%; left:${position.x}%; transform: translate(-50%, -50%); width: 45px; height: 45px; border-radius:50%; background:${ring1}; z-index: 7;"></div>
      <div 
        id="${elementId}"
        class="damage-circle-indicator ${stateClass}"
        style="
          position: absolute; 
          top: ${position.y}%; 
          left: ${position.x}%; 
          transform: translate(-50%, -50%);
          width: ${settings.circleSize}px; 
          height: ${settings.circleSize}px; 
          border-radius: 50%; 
          background-color: ${color};
          display: flex; 
          align-items: center; 
          justify-content: center; 
          font-size: ${settings.fontSize}; 
          font-weight: ${settings.fontWeight}; 
          color: ${settings.textColor};
          z-index: 25;
        "
      >
        ${number}
      </div>
    `.trim();
  }

  renderCircleElement(visualElement) {
    if (!visualElement || visualElement.type !== "circle") {
      return "";
    }

    try {
      const fallbackSettings = this.getFallbackSettings();

      return this.renderCircleIndicator(
        visualElement.position,
        visualElement.damageData.number,
        visualElement.color,
        visualElement.id,
        fallbackSettings
      );
    } catch (error) {
      console.error(
        `Error rendering circle element ${visualElement.id}:`,
        error.message
      );
      return "";
    }
  }

  renderCircleElements(visualElements) {
    if (!Array.isArray(visualElements)) {
      return "";
    }

    const circleElements = visualElements
      .filter((element) => element && element.type === "circle")
      .map((element) => this.renderCircleElement(element))
      .filter((html) => html.length > 0);

    return circleElements.join("\n");
  }

  createFallbackCircle(damageItem, carView, position, color) {
    if (!damageItem || !position) {
      return "";
    }

    const fallbackSettings = this.getFallbackSettings();
    const elementId = `damage-fallback-${carView}-${damageItem.number}`;

    return this.renderCircleIndicator(
      position,
      damageItem.number,
      color,
      elementId,
      fallbackSettings
    );
  }

  createTestCircle(position, color, label, elementId = "test-circle") {
    if (!position) {
      return "";
    }

    const fallbackSettings = this.getFallbackSettings();

    return `
      <div 
        id="${elementId}"
        class="damage-circle-indicator test-circle"
        style="
          position: absolute; 
          top: ${position.y}%; 
          left: ${position.x}%; 
          transform: translate(-50%, -50%);
          width: ${fallbackSettings.circleSize}px; 
          height: ${fallbackSettings.circleSize}px; 
          border-radius: 50%; 
          background-color: ${color};
          display: flex; 
          align-items: center; 
          justify-content: center; 
          font-size: ${fallbackSettings.fontSize}; 
          font-weight: ${fallbackSettings.fontWeight}; 
          color: ${fallbackSettings.textColor};
          z-index: 10;
          box-shadow: 0 2px 4px rgba(0, 0, 0, 0.3);
          border: 2px solid rgba(255, 255, 255, 0.3);
        "
        title="Test circle: ${label}"
      >
        ${label}
      </div>
    `.trim();
  }

  createCircleOverlay(circleElementsHTML) {
    if (!circleElementsHTML || circleElementsHTML.trim().length === 0) {
      return "";
    }

    return `
      <div class="car-damage-overlay">
        ${circleElementsHTML}
      </div>
    `;
  }

  generateAutoPosition(damageNumber, carView, totalDamages = 1) {
    const margin = 15;
    const spacing = 20;

    switch (carView) {
      case "front":
        return {
          x: margin + ((damageNumber * spacing) % (100 - 2 * margin)),
          y: margin,
        };

      case "back":
        return {
          x: margin + ((damageNumber * spacing) % (100 - 2 * margin)),
          y: 100 - margin,
        };

      case "left":
        return {
          x: margin,
          y: margin + ((damageNumber * spacing) % (100 - 2 * margin)),
        };

      case "right":
        return {
          x: 100 - margin,
          y: margin + ((damageNumber * spacing) % (100 - 2 * margin)),
        };

      case "top":
        return {
          x: 50 + (damageNumber % 2 === 0 ? 1 : -1) * (damageNumber * 10),
          y: 50 + (damageNumber % 3) * 15,
        };

      default:
        return {
          x: 10 + ((damageNumber * 15) % 80),
          y: 10 + ((damageNumber * 10) % 80),
        };
    }
  }

  getFallbackSettings() {
    if (this.configLoader) {
      return this.configLoader.getFallbackSettings();
    }

    return this.getDefaultFallbackSettings();
  }

  getDefaultFallbackSettings() {
    return {
      circleSize: 30,
      fontSize: "14px",
      fontWeight: "bold",
      textColor: "white",
    };
  }

  createFallbackCirclesForDamages(damageItems, carView, colors) {
    if (!Array.isArray(damageItems)) {
      return "";
    }

    const fallbackCircles = damageItems
      .map((damageItem, index) => {
        const color =
          damageItem.badgeState === "success" ? colors.success : colors.error;
        const position = this.generateAutoPosition(
          damageItem.number,
          carView,
          damageItems.length
        );

        return this.createFallbackCircle(damageItem, carView, position, color);
      })
      .filter((html) => html.length > 0);

    return fallbackCircles.join("\n");
  }

  validateCircleParams(position, damageNumber, color) {
    if (
      !position ||
      typeof position.x !== "number" ||
      typeof position.y !== "number"
    ) {
      return false;
    }

    if (typeof damageNumber !== "number" || damageNumber < 0) {
      return false;
    }

    if (!color || typeof color !== "string") {
      return false;
    }

    return true;
  }
}

module.exports = FallbackRenderer;
