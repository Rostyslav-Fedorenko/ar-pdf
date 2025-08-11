const ConfigLoader = require("./ConfigLoader");
const DamageMapper = require("./DamageMapper");
const SVGRenderer = require("./SVGRenderer");
const FallbackRenderer = require("./FallbackRenderer");
const path = require("path");

class CarDamageVisualizer {
  constructor(configPath = null) {
    this.configLoader = new ConfigLoader(configPath);
    this.damageMapper = new DamageMapper(this.configLoader);
    this.svgRenderer = new SVGRenderer();
    this.fallbackRenderer = new FallbackRenderer(this.configLoader);

    this.isInitialized = false;
    this.lastError = null;
  }

  initialize() {
    try {
      const config = this.configLoader.loadConfig();

      if (!config) {
        throw new Error("Failed to load configuration");
      }

      this.isInitialized = true;
      this.lastError = null;

      return true;
    } catch (error) {
      this.lastError = error;
      console.error("Failed to initialize CarDamageVisualizer:", error.message);
      return false;
    }
  }

  render(damageData, carView, baseImagePath) {
    try {
      if (!this.isInitialized && !this.initialize()) {
        console.error(
          `[CarDamageVisualizer] Failed to initialize for ${carView}`
        );
        return this.renderError("Visualizer not initialized");
      }

      if (!Array.isArray(damageData)) {
        console.warn("Invalid damage data provided, using empty array");
        damageData = [];
      }

      if (!carView || typeof carView !== "string") {
        console.error(`[CarDamageVisualizer] Invalid car view: ${carView}`);
        return this.renderError("Invalid car view provided");
      }

      const augmentedDamageData = this.buildCompleteDamageList(
        damageData,
        carView
      );

      const visualElements = this.damageMapper.mapDamageArrayToVisuals(
        augmentedDamageData,
        carView
      );

      const svgElements = visualElements.filter((el) => el.type === "svg");
      const circleElements = visualElements.filter(
        (el) => el.type === "circle"
      );

      const svgHTML = this.svgRenderer.renderSVGElements(svgElements);

      const circleHTML =
        this.fallbackRenderer.renderCircleElements(circleElements);

      const unmappedDamages = this.findUnmappedDamages(
        augmentedDamageData,
        visualElements
      );
      const fallbackHTML = this.renderFallbackElements(
        unmappedDamages,
        carView
      );

      const overlayContent = [svgHTML, circleHTML, fallbackHTML]
        .filter((html) => html.length > 0)
        .join("\n");

      return this.generateCompleteHTML(baseImagePath, overlayContent, carView);
    } catch (error) {
      this.lastError = error;
      console.error(
        `Error rendering car damage visualization for ${carView}:`,
        error.message
      );
      return this.renderError(`Rendering failed: ${error.message}`);
    }
  }

  buildCompleteDamageList(damageData, carView) {
    try {
      const safeDamageData = Array.isArray(damageData) ? damageData : [];
      const viewConfig = this.configLoader.getConfigForView(carView) || {};
      const allNumbers = Object.keys(viewConfig)
        .filter((k) => !isNaN(parseInt(k, 10)))
        .map((k) => parseInt(k, 10))
        .sort((a, b) => a - b);

      const byNumber = new Map(
        safeDamageData
          .filter((d) => d && typeof d.number === "number")
          .map((d) => [d.number, d])
      );

      const augmented = [];

      for (const num of allNumbers) {
        if (byNumber.has(num)) {
          augmented.push(byNumber.get(num));
        } else {
          const mapping = viewConfig[num.toString()];
          augmented.push({
            number: num,
            label: mapping?.label || `Part ${num}`,
            badgeLabel: "",
            badgeState: "success",
          });
        }
      }

      for (const item of safeDamageData) {
        if (!byNumber.has(item.number) && typeof item.number === "number") {
          augmented.push(item);
        }
      }

      return augmented;
    } catch (error) {
      console.error("Error building complete damage list:", error.message);
      return Array.isArray(damageData) ? damageData : [];
    }
  }

  findUnmappedDamages(damageData, visualElements) {
    try {
      const mappedNumbers = new Set(
        visualElements
          .filter(
            (el) =>
              el && el.damageData && typeof el.damageData.number === "number"
          )
          .map((el) => el.damageData.number)
      );

      return damageData.filter(
        (damage) =>
          damage &&
          typeof damage === "object" &&
          typeof damage.number === "number" &&
          !mappedNumbers.has(damage.number)
      );
    } catch (error) {
      console.error(`Error finding unmapped damages: ${error.message}`);
      return [];
    }
  }

  renderFallbackElements(unmappedDamages, carView) {
    if (!unmappedDamages.length) {
      return "";
    }

    try {
      const validUnmappedDamages = unmappedDamages.filter(
        (damage) =>
          damage &&
          typeof damage === "object" &&
          typeof damage.number === "number" &&
          damage.badgeState
      );

      if (!validUnmappedDamages.length) {
        return "";
      }

      const colors = this.configLoader.getColors();
      return this.fallbackRenderer.createFallbackCirclesForDamages(
        validUnmappedDamages,
        carView,
        colors
      );
    } catch (error) {
      console.error(`Error rendering fallback elements: ${error.message}`);
      return "";
    }
  }

  generateCompleteHTML(baseImagePath, overlayContent, carView) {
    const containerId = `car-damage-${carView}-${Date.now()}`;

    return `
      <div id="${containerId}" class="car-damage-container" data-car-view="${carView}">
        <img src="${baseImagePath}" alt="Car ${carView} view" class="car-damage-base-image">
        ${
          overlayContent
            ? `<div class="car-damage-overlay">${overlayContent}</div>`
            : ""
        }
      </div>
    `.trim();
  }

  renderError(message) {
    return `
      <div class="car-damage-error" style="
        padding: 20px; 
        background-color: #f8d7da; 
        color: #721c24; 
        border: 1px solid #f5c6cb; 
        border-radius: 4px;
        text-align: center;
      ">
        <strong>Car Damage Visualization Error:</strong><br>
        ${message}
      </div>
    `.trim();
  }

  determineRenderingType(damageItem, carView) {
    return this.damageMapper.determineDisplayType(damageItem, carView);
  }

  getVisualizationStats(damageData, carView) {
    try {
      if (!Array.isArray(damageData)) {
        return { error: "Invalid damage data" };
      }

      const visualElements = this.damageMapper.mapDamageArrayToVisuals(
        damageData,
        carView
      );
      const mappingStats = this.damageMapper.getMappingStats(carView);

      const svgCount = visualElements.filter((el) => el.type === "svg").length;
      const circleCount = visualElements.filter(
        (el) => el.type === "circle"
      ).length;
      const unmappedCount = damageData.length - visualElements.length;

      return {
        totalDamages: damageData.length,
        mappedDamages: visualElements.length,
        unmappedDamages: unmappedCount,
        svgElements: svgCount,
        circleElements: circleCount,
        availableMappings: mappingStats.total,
        existingSVGs: mappingStats.existingSVGs,
        missingSVGs: mappingStats.missingSVGs,
      };
    } catch (error) {
      return { error: error.message };
    }
  }

  createTestVisualization(carView) {
    const testDamages = [
      {
        number: 1,
        label: "Test Damage 1",
        badgeState: "success",
        badgeLabel: "1 damage",
      },
      {
        number: 2,
        label: "Test Damage 2",
        badgeState: "error",
        badgeLabel: "2 damages",
      },
      {
        number: 999,
        label: "Unmapped Damage",
        badgeState: "error",
        badgeLabel: "1 damage",
      },
    ];

    const baseImagePath = `assets/images/car-views/${carView}.png`;

    return this.render(testDamages, carView, baseImagePath);
  }

  validateDamageData(damageData) {
    const result = {
      isValid: true,
      errors: [],
      warnings: [],
    };

    if (!Array.isArray(damageData)) {
      result.isValid = false;
      result.errors.push("Damage data must be an array");
      return result;
    }

    damageData.forEach((damage, index) => {
      if (!damage) {
        result.warnings.push(`Damage at index ${index} is null or undefined`);
        return;
      }

      if (typeof damage.number !== "number") {
        result.errors.push(
          `Damage at index ${index} missing or invalid number`
        );
        result.isValid = false;
      }

      if (
        !damage.badgeState ||
        !["success", "error"].includes(damage.badgeState)
      ) {
        result.warnings.push(`Damage at index ${index} has invalid badgeState`);
      }

      if (!damage.label || typeof damage.label !== "string") {
        result.warnings.push(
          `Damage at index ${index} missing or invalid label`
        );
      }
    });

    return result;
  }

  clearCaches() {
    this.svgRenderer.clearCache();
    this.configLoader.reloadConfig();
    console.log("All caches cleared");
  }

  getLastError() {
    return this.lastError;
  }

  isReady() {
    return this.isInitialized;
  }

  getInfo() {
    return {
      name: "CarDamageVisualizer",
      version: "1.0.0",
      initialized: this.isInitialized,
      components: {
        configLoader: !!this.configLoader,
        damageMapper: !!this.damageMapper,
        svgRenderer: !!this.svgRenderer,
        fallbackRenderer: !!this.fallbackRenderer,
      },
      lastError: this.lastError ? this.lastError.message : null,
    };
  }
}

module.exports = CarDamageVisualizer;
