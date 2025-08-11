const fs = require("fs");
const path = require("path");
const ConfigLoader = require("./ConfigLoader");

class DamageMapper {
  constructor(configLoader = null) {
    this.configLoader = configLoader || new ConfigLoader();
    this.svgBasePath = path.join(__dirname, "../../assets/svg/damage-areas");
    this.mappingErrors = [];
    this.fallbackCount = 0;
  }

  mapDamageToVisual(damageItem, carView) {
    try {
      if (!this.validateDamageItem(damageItem)) {
        const error = new Error(
          `Invalid damage item: ${JSON.stringify(damageItem)}`
        );
        this.mappingErrors.push(error);
        return null;
      }

      if (!this.validateCarView(carView)) {
        const error = new Error(`Invalid car view: ${carView}`);
        this.mappingErrors.push(error);
        return null;
      }

      const viewConfig = this.configLoader.getConfigForView(carView);
      const colors = this.configLoader.getColors();

      const mappingConfig = viewConfig[damageItem.number.toString()];

      if (!mappingConfig) {
        console.warn(
          `No mapping found for damage number ${damageItem.number} in ${carView} view, creating fallback`
        );

        this.fallbackCount++;
        return this.createFallbackVisualElement(damageItem, carView);
      }

      const color =
        damageItem.badgeState === "success" ? colors.success : colors.error;

      const visualElement = {
        id: `damage-${carView}-${damageItem.number}`,
        type: mappingConfig.type,
        position: mappingConfig.position,
        color: color,
        damageData: damageItem,
        label: mappingConfig.label,
        widthPercent:
          typeof mappingConfig.widthPercent === "number"
            ? mappingConfig.widthPercent
            : mappingConfig.size &&
              typeof mappingConfig.size.widthPercent === "number"
            ? mappingConfig.size.widthPercent
            : undefined,
        positionPx:
          mappingConfig.positionPx &&
          typeof mappingConfig.positionPx.x === "number" &&
          typeof mappingConfig.positionPx.y === "number"
            ? { x: mappingConfig.positionPx.x, y: mappingConfig.positionPx.y }
            : undefined,
        widthPx:
          mappingConfig.widthPx && typeof mappingConfig.widthPx === "number"
            ? mappingConfig.widthPx
            : undefined,
        heightPx:
          mappingConfig.heightPx && typeof mappingConfig.heightPx === "number"
            ? mappingConfig.heightPx
            : undefined,
        preserveAspectRatio:
          typeof mappingConfig.preserveAspectRatio === "string"
            ? mappingConfig.preserveAspectRatio
            : undefined,
      };

      if (mappingConfig.type === "svg") {
        visualElement.svgPath = this.getSVGPath(mappingConfig.svgFile, carView);
        const fileBase = (mappingConfig.svgFile || "").replace(/\.svg$/i, "");
        if (fileBase) {
          visualElement.id = `${visualElement.id}-${fileBase}`;
        }
        visualElement.svgExists = this.hasSVGForDamage(
          damageItem.number,
          carView
        );

        if (!visualElement.svgExists) {
          console.warn(
            `SVG file not found for damage ${damageItem.number}, switching to circle`
          );
          visualElement.type = "circle";
          delete visualElement.svgPath;
        }
      }

      return visualElement;
    } catch (error) {
      console.error(
        `Error mapping damage ${damageItem.number} for ${carView}:`,
        error.message
      );
      this.mappingErrors.push(error);

      return this.createFallbackVisualElement(damageItem, carView);
    }
  }

  hasSVGForDamage(damageNumber, carView) {
    try {
      const viewConfig = this.configLoader.getConfigForView(carView);
      const mappingConfig = viewConfig[damageNumber.toString()];

      if (!mappingConfig || mappingConfig.type !== "svg") {
        return false;
      }

      const svgPath = this.getSVGPath(mappingConfig.svgFile, carView);
      return fs.existsSync(svgPath);
    } catch (error) {
      console.error(
        `Error checking SVG for damage ${damageNumber}:`,
        error.message
      );
      return false;
    }
  }

  getSVGPath(svgFileName, carView) {
    return path.join(this.svgBasePath, carView, svgFileName);
  }

  mapDamageArrayToVisuals(damageItems, carView) {
    if (!Array.isArray(damageItems)) {
      console.warn("damageItems is not an array");
      return [];
    }

    const visualElements = [];

    for (const damageItem of damageItems) {
      const visualElement = this.mapDamageToVisual(damageItem, carView);
      if (visualElement) {
        visualElements.push(visualElement);
      }
    }

    return visualElements;
  }

  determineDisplayType(damageItem, carView) {
    const viewConfig = this.configLoader.getConfigForView(carView);
    const mappingConfig = viewConfig[damageItem.number.toString()];

    if (!mappingConfig) {
      return "circle";
    }

    if (
      mappingConfig.type === "svg" &&
      this.hasSVGForDamage(damageItem.number, carView)
    ) {
      return "svg";
    }

    return "circle";
  }

  getAvailableMappings(carView) {
    return this.configLoader.getConfigForView(carView);
  }

  hasMappingForDamage(damageNumber, carView) {
    const viewConfig = this.configLoader.getConfigForView(carView);
    return !!viewConfig[damageNumber.toString()];
  }

  getMappingStats(carView) {
    const viewConfig = this.configLoader.getConfigForView(carView);
    const mappings = Object.values(viewConfig);

    const svgMappings = mappings.filter((m) => m.type === "svg");
    const circleMappings = mappings.filter((m) => m.type === "circle");

    let existingSVGs = 0;
    for (const mapping of svgMappings) {
      const svgPath = this.getSVGPath(mapping.svgFile, carView);
      if (fs.existsSync(svgPath)) {
        existingSVGs++;
      }
    }

    return {
      total: mappings.length,
      svgMappings: svgMappings.length,
      circleMappings: circleMappings.length,
      existingSVGs: existingSVGs,
      missingSVGs: svgMappings.length - existingSVGs,
    };
  }

  createFallbackVisualElement(damageItem, carView) {
    const colors = this.configLoader.getColors();
    const fallbackSettings = this.configLoader.getFallbackSettings();

    const color =
      damageItem.badgeState === "success" ? colors.success : colors.error;

    return {
      id: `damage-fallback-${carView}-${damageItem.number}`,
      type: "circle",
      position: {
        x: 10 + ((damageItem.number * 15) % 80),
        y: 10 + ((damageItem.number * 10) % 80),
      },
      color: color,
      damageData: damageItem,
      label: damageItem.label || `Damage ${damageItem.number}`,
      fallbackSettings: fallbackSettings,
      isFallback: true,
    };
  }

  validateDamageItem(damageItem) {
    if (!damageItem || typeof damageItem !== "object") {
      return false;
    }

    if (typeof damageItem.number !== "number" || damageItem.number < 0) {
      return false;
    }

    if (
      !damageItem.badgeState ||
      !["success", "error"].includes(damageItem.badgeState)
    ) {
      return false;
    }

    return true;
  }

  validateCarView(carView) {
    const validViews = ["front", "right", "left", "back", "top"];
    return typeof carView === "string" && validViews.includes(carView);
  }

  getMappingErrorStats() {
    return {
      errorCount: this.mappingErrors.length,
      fallbackCount: this.fallbackCount,
      errors: this.mappingErrors.map((error) => ({
        message: error.message,
        timestamp: error.timestamp || new Date(),
      })),
    };
  }

  clearErrorStats() {
    this.mappingErrors = [];
    this.fallbackCount = 0;
  }

  checkHealth() {
    const health = {
      status: "healthy",
      issues: [],
      warnings: [],
    };

    if (this.configLoader.isInFallbackMode()) {
      health.warnings.push("ConfigLoader is in fallback mode");
    }

    if (this.mappingErrors.length > 10) {
      health.status = "degraded";
      health.issues.push(`High error count: ${this.mappingErrors.length}`);
    }

    if (this.fallbackCount > 5) {
      health.warnings.push(`High fallback count: ${this.fallbackCount}`);
    }

    if (!fs.existsSync(this.svgBasePath)) {
      health.status = "unhealthy";
      health.issues.push(`SVG base path not found: ${this.svgBasePath}`);
    }

    return health;
  }
}

module.exports = DamageMapper;
